#!/usr/bin/env python3
"""Create mapped classification copies without modifying source images or splits."""
from __future__ import annotations

import argparse
import ast
import csv
import hashlib
import json
import shutil
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

MAPPING = {
    "Keyboard": "electronic-waste",
    "Mobile": "electronic-waste",
    "Mouse": "electronic-waste",
    "PCB": "electronic-waste",
    "Glass_Waste": "glass",
    "Metal_Waste": "metal",
    "Paper_Waste": "paper",
    "Plastic_Waste": "plastic",
}
EXCLUDED = {"Battery_Waste", "Light_Bulb", "Medical_Waste", "Organic_Waste"}
CATEGORIES = ["cardboard", "glass", "metal", "paper", "plastic", "electronic-waste"]
CATEGORY_LABELS = {"cardboard": "Cardboard", "glass": "Glass", "metal": "Metal", "paper": "Paper", "plastic": "Plastic", "electronic-waste": "Electronic waste"}
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff", ".gif"}
SOURCE_DATASET = "Mendeley Data 77383kmdnw version 1"


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_csv(path: Path, fields: list[str], rows: list[dict]) -> None:
    with path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def source_relative(path: Path, service_root: Path) -> str:
    try:
        return path.resolve().relative_to(service_root.resolve()).as_posix()
    except ValueError:
        return path.resolve().as_posix()


def parse_class_ids(label_path: Path, class_names: list[str]) -> tuple[set[int], str | None]:
    ids: set[int] = set()
    for line_number, line in enumerate(label_path.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
        tokens = line.split()
        if not tokens:
            continue
        try:
            class_id = int(tokens[0])
        except ValueError:
            return set(), f"invalid class id at line {line_number}"
        if class_id < 0 or class_id >= len(class_names):
            return set(), f"class id {class_id} is outside data.yaml range at line {line_number}"
        ids.add(class_id)
    return ids, None


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset_dir", type=Path, help="Extracted dataset root containing data.yaml")
    parser.add_argument("--processed-dir", type=Path, help="Output root; default is datasets/processed")
    parser.add_argument("--report-dir", type=Path, help="Report output directory")
    args = parser.parse_args()

    dataset_root = args.dataset_dir.expanduser().resolve()
    if not dataset_root.is_dir():
        parser.error(f"dataset directory does not exist: {dataset_root}")
    yaml_path = dataset_root / "data.yaml"
    if not yaml_path.is_file():
        parser.error(f"data.yaml not found in dataset directory: {yaml_path}")

    service_root = Path(__file__).resolve().parents[1]
    processed_root = (
        args.processed_dir.expanduser().resolve()
        if args.processed_dir
        else service_root / "datasets" / "processed"
    )
    report_root = (
        args.report_dir.expanduser().resolve()
        if args.report_dir
        else service_root / "datasets" / "reports"
    )
    names_line = next(
        (line for line in yaml_path.read_text(encoding="utf-8").splitlines()
         if line.strip().startswith("names:")),
        None,
    )
    if names_line is None:
        parser.error("data.yaml does not contain a names list")
    try:
        class_names = ast.literal_eval(names_line.split(":", 1)[1].strip())
    except (SyntaxError, ValueError) as exc:
        parser.error(f"could not read class names from data.yaml: {exc}")
    if not isinstance(class_names, list) or not all(isinstance(name, str) for name in class_names):
        parser.error("data.yaml names must be a list of strings")

    for name in CATEGORIES:
        (processed_root / name).mkdir(parents=True, exist_ok=True)
    report_root.mkdir(parents=True, exist_ok=True)

    images = sorted(
        path for path in dataset_root.rglob("*")
        if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS
    )
    source_hashes: dict[str, str] = {}
    selected: list[dict] = []
    exclusions: list[dict] = []
    ambiguous: list[dict] = []
    class_annotation_counts: Counter[str] = Counter()
    class_image_counts: Counter[str] = Counter()
    source_image_count = len(images)

    for image in images:
        image_rel = source_relative(image, service_root)
        split = image.parent.parent.name if image.parent.name == "images" else ""
        label_path = image.parent.parent / "labels" / f"{image.stem}.txt"
        source_hashes[image_rel] = sha256_file(image)
        if not label_path.is_file():
            exclusions.append({
                "image_path": image_rel, "original_split": split,
                "original_source_class": "", "reason": "missing_annotation_file",
            })
            continue
        ids, parse_error = parse_class_ids(label_path, class_names)
        if parse_error:
            item = {
                "image_path": image_rel, "original_split": split,
                "original_source_classes": "", "reason": parse_error,
            }
            ambiguous.append(item)
            exclusions.append({
                "image_path": image_rel, "original_split": split,
                "original_source_class": "", "reason": "invalid_annotation_class_id",
            })
            continue
        if not ids:
            exclusions.append({
                "image_path": image_rel, "original_split": split,
                "original_source_class": "", "reason": "empty_annotation_file",
            })
            continue

        names = sorted(class_names[class_id] for class_id in ids)
        for source_name in names:
            class_image_counts[source_name] += 1
        for line in label_path.read_text(encoding="utf-8", errors="replace").splitlines():
            tokens = line.split()
            if tokens:
                try:
                    class_annotation_counts[class_names[int(tokens[0])]] += 1
                except (ValueError, IndexError):
                    pass

        mapped = {MAPPING[name] for name in names if name in MAPPING}
        excluded_names = [name for name in names if name in EXCLUDED]
        unmapped_names = [name for name in names if name not in MAPPING and name not in EXCLUDED]
        if len(ids) > 1 and (excluded_names or unmapped_names or len(mapped) != 1):
            reason = "multiple_source_classes_do_not_resolve_to_one_selected_category"
            ambiguous.append({
                "image_path": image_rel, "original_split": split,
                "original_source_classes": ";".join(names),
                "mapped_categories": ";".join(sorted(mapped)),
                "reason": reason,
            })
            exclusions.append({
                "image_path": image_rel, "original_split": split,
                "original_source_class": ";".join(names), "reason": reason,
            })
            continue
        if excluded_names:
            exclusions.append({
                "image_path": image_rel, "original_split": split,
                "original_source_class": ";".join(names), "reason": "excluded_source_class",
            })
            continue
        if unmapped_names or len(mapped) != 1:
            reason = "source_class_not_mapped"
            ambiguous.append({
                "image_path": image_rel, "original_split": split,
                "original_source_classes": ";".join(names),
                "mapped_categories": ";".join(sorted(mapped)), "reason": reason,
            })
            exclusions.append({
                "image_path": image_rel, "original_split": split,
                "original_source_class": ";".join(names), "reason": reason,
            })
            continue

        category = next(iter(mapped))
        selected.append({
            "source": image,
            "original_image_path": image_rel,
            "original_split": split,
            "original_source_class": ";".join(names),
            "category_dir": category,
            "scrapconnect_category": CATEGORY_LABELS[category],
            "source_dataset": SOURCE_DATASET,
            "source_sha256": source_hashes[image_rel],
        })

    # Keep original basenames unless two selected images would collide in one flat category.
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for item in selected:
        groups[(item["category_dir"], item["source"].name.casefold())].append(item)
    for (category, _), group in groups.items():
        group.sort(key=lambda item: item["original_image_path"])
        for index, item in enumerate(group):
            source = item["source"]
            name = source.name
            if len(group) > 1 and index > 0:
                split_part = item["original_split"] or "nosplit"
                suffix = hashlib.sha256(item["original_image_path"].encode("utf-8")).hexdigest()[:10]
                name = f"{source.stem}__{split_part}_{suffix}{source.suffix}"
            destination = processed_root / category / name
            item["destination"] = destination
            item["processed_image_path"] = destination.resolve().relative_to(service_root.resolve()).as_posix()

    for item in sorted(selected, key=lambda row: row["processed_image_path"]):
        source = item["source"]
        destination = item["destination"]
        if destination.exists():
            if not destination.is_file() or sha256_file(destination) != item["source_sha256"]:
                raise FileExistsError(f"refusing to overwrite existing processed file: {destination}")
        else:
            shutil.copy2(source, destination)
        item["processed_sha256"] = sha256_file(destination)

    # Verify every source file still matches its pre-copy digest.
    source_unchanged: list[dict] = []
    for image in images:
        rel = source_relative(image, service_root)
        current = sha256_file(image)
        if current != source_hashes[rel]:
            source_unchanged.append({"image_path": rel, "before": source_hashes[rel], "after": current})

    manifest_rows = []
    output_paths: set[str] = set()
    source_paths: set[str] = set()
    output_category_counts: Counter[str] = Counter()
    missing_outputs = []
    hash_mismatches = []
    bad_category_assignments = []
    excluded_class_copies = []
    empty_label_copies = []
    for item in selected:
        dest = item["destination"]
        if not dest.is_file():
            missing_outputs.append(item["processed_image_path"])
        elif sha256_file(dest) != item["source_sha256"]:
            hash_mismatches.append(item["processed_image_path"])
        label_path = item["source"].parent.parent / "labels" / f"{item['source'].stem}.txt"
        ids, parse_error = parse_class_ids(label_path, class_names)
        source_names = {class_names[class_id] for class_id in ids}
        mapped_names = {MAPPING[name] for name in source_names if name in MAPPING}
        if parse_error or not ids or len(mapped_names) != 1 or any(name not in MAPPING for name in source_names) or CATEGORY_LABELS[next(iter(mapped_names), "")] != item["scrapconnect_category"]:
            bad_category_assignments.append(item["original_image_path"])
        if any(name in EXCLUDED for name in source_names):
            excluded_class_copies.append(item["original_image_path"])
        if not ids:
            empty_label_copies.append(item["original_image_path"])
        if item["processed_image_path"] in output_paths:
            raise RuntimeError(f"duplicate processed path: {item['processed_image_path']}")
        if item["original_image_path"] in source_paths:
            raise RuntimeError(f"source image selected more than once: {item['original_image_path']}")
        output_paths.add(item["processed_image_path"])
        source_paths.add(item["original_image_path"])
        output_category_counts[item["scrapconnect_category"]] += 1
        manifest_rows.append({
            "original_image_path": item["original_image_path"],
            "original_split": item["original_split"],
            "original_source_class": item["original_source_class"],
            "scrapconnect_category": item["scrapconnect_category"],
            "processed_image_path": item["processed_image_path"],
            "source_dataset": item["source_dataset"],
            "source_sha256": item["source_sha256"],
            "processed_sha256": item["processed_sha256"],
        })

    actual_output_files = {
        path.resolve().relative_to(service_root.resolve()).as_posix()
        for category in CATEGORIES
        for path in (processed_root / category).iterdir()
        if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS
    }
    unexpected_outputs = sorted(actual_output_files - output_paths)
    missing_manifest_files = sorted(output_paths - actual_output_files)
    manifest_rows.sort(key=lambda row: row["processed_image_path"])
    write_csv(
        report_root / "ewaste_ambiguous_images.csv",
        ["image_path", "original_split", "original_source_classes", "mapped_categories", "reason"],
        ambiguous,
    )
    write_csv(
        report_root / "ewaste_excluded_images.csv",
        ["image_path", "original_split", "original_source_class", "reason"],
        exclusions,
    )
    write_csv(
        report_root / "processed_dataset_manifest.csv",
        ["original_image_path", "original_split", "original_source_class",
         "scrapconnect_category", "processed_image_path", "source_dataset",
         "source_sha256", "processed_sha256"],
        manifest_rows,
    )
    write_csv(
        report_root / "processed_class_counts.csv",
        ["scrapconnect_category", "image_count"],
        [{"category_dir": category,
            "scrapconnect_category": CATEGORY_LABELS[category], "image_count": output_category_counts[CATEGORY_LABELS[category]]}
         for category in CATEGORIES],
    )

    discrepancies = []
    if missing_outputs:
        discrepancies.append({"check": "all_copies_exist", "paths": missing_outputs})
    if hash_mismatches:
        discrepancies.append({"check": "copy_hash_matches_source", "paths": hash_mismatches})
    if source_unchanged:
        discrepancies.append({"check": "source_images_unchanged", "paths": source_unchanged})
    if unexpected_outputs:
        discrepancies.append({"check": "no_unmanifested_output_images", "paths": unexpected_outputs})
    if missing_manifest_files:
        discrepancies.append({"check": "every_manifest_path_exists", "paths": missing_manifest_files})
    if bad_category_assignments:
        discrepancies.append({"check": "every_copy_has_one_selected_category", "paths": bad_category_assignments})
    if excluded_class_copies:
        discrepancies.append({"check": "no_excluded_class_copied", "paths": excluded_class_copies})
    if empty_label_copies:
        discrepancies.append({"check": "no_empty_label_image_copied", "paths": empty_label_copies})
    if len(source_paths) != len(manifest_rows) or len(output_paths) != len(manifest_rows):
        discrepancies.append({"check": "no_image_copied_more_than_once", "manifest_rows": len(manifest_rows)})
    if sum(output_category_counts.values()) != len(manifest_rows):
        discrepancies.append({"check": "counts_match_manifest", "category_total": sum(output_category_counts.values()), "manifest_rows": len(manifest_rows)})

    summary = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "source_dataset": SOURCE_DATASET,
        "dataset_root": str(dataset_root),
        "processed_root": str(processed_root),
        "source_images_scanned": source_image_count,
        "processed_images": len(manifest_rows),
        "excluded_images": len(exclusions),
        "ambiguous_images": len(ambiguous),
        "empty_label_images_excluded": sum(row["reason"] == "empty_annotation_file" for row in exclusions),
        "processed_class_counts": {CATEGORY_LABELS[category]: output_category_counts[CATEGORY_LABELS[category]] for category in CATEGORIES},
        "source_class_annotation_counts": dict(sorted(class_annotation_counts.items())),
        "source_class_image_counts": dict(sorted(class_image_counts.items())),
        "source_splits_preserved_in_manifest": sorted({row["original_split"] for row in manifest_rows}),
        "no_resizing_cropping_normalization_or_augmentation": True,
        "model_trained": False,
        "validation": {
            "every_copy_exists": not missing_outputs,
            "copy_sha256_matches_source": not hash_mismatches,
            "original_images_unchanged": not source_unchanged,
            "no_unmanifested_output_images": not unexpected_outputs,
            "every_manifest_path_exists": not missing_manifest_files,
            "every_copy_has_one_selected_category": not bad_category_assignments,
            "no_excluded_class_copied": not excluded_class_copies,
            "no_empty_label_image_copied": not empty_label_copies,
            "no_image_copied_more_than_once": len(source_paths) == len(manifest_rows) == len(output_paths),
            "processed_category_counts_match_manifest": sum(output_category_counts.values()) == len(manifest_rows),
            "discrepancies": discrepancies,
        },
    }
    (report_root / "step3_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({
        "processed_images": len(manifest_rows),
        "processed_class_counts": summary["processed_class_counts"],
        "excluded_images": len(exclusions),
        "ambiguous_images": len(ambiguous),
        "validation": summary["validation"],
        "reports": str(report_root),
    }, indent=2))
    return 1 if discrepancies else 0


if __name__ == "__main__":
    raise SystemExit(main())
