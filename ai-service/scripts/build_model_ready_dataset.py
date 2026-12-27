#!/usr/bin/env python3
"""Build manifest-driven split copies and deterministic train-only augmentation."""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import random
import shutil
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageEnhance, ImageStat, __version__ as pillow_version

CATEGORY_DIRS = ["cardboard", "glass", "metal", "paper", "plastic", "electronic-waste"]
CATEGORY_LABELS = {
    "Cardboard": "cardboard",
    "Glass": "glass",
    "Metal": "metal",
    "Paper": "paper",
    "Plastic": "plastic",
    "Electronic waste": "electronic-waste",
}
SPLIT_NAMES = {"train": "train", "valid": "validation", "validation": "validation", "test": "test"}
TRANSFORMS = ["horizontal_flip", "rotation", "brightness", "contrast"]
AUGMENTATIONS_PER_TRAIN_IMAGE = 2
SOURCE_DATASET = "Mendeley Data 77383kmdnw version 1"


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_csv(path: Path, columns: list[str], rows: list[dict]) -> None:
    with path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=columns, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def service_path(service_root: Path, relative: str) -> Path:
    path = (service_root / relative).resolve()
    try:
        path.relative_to(service_root.resolve())
    except ValueError as exc:
        raise ValueError(f"manifest path escapes ai-service: {relative}") from exc
    return path


def augmentation_plan(source_key: str, version: int) -> tuple[list[str], dict]:
    seed_text = f"scrapconnect-step4|{source_key}|{version}"
    seed = int.from_bytes(hashlib.sha256(seed_text.encode("utf-8")).digest()[:8], "big")
    rng = random.Random(seed)
    primary = TRANSFORMS[seed % len(TRANSFORMS)]
    operations = [primary]
    for name in TRANSFORMS:
        if name != primary and rng.random() < 0.28:
            operations.append(name)
    operations = operations[:3]
    params = {
        "horizontal_flip": "horizontal_flip" in operations,
        "rotation_degrees": 0.0,
        "brightness_factor": 1.0,
        "contrast_factor": 1.0,
    }
    if "rotation" in operations:
        angle = rng.uniform(-15.0, 15.0)
        if abs(angle) < 2:
            angle = -5.0 if angle < 0 else 5.0
        params["rotation_degrees"] = round(angle, 3)
    if "brightness" in operations:
        params["brightness_factor"] = rng.choice([0.92, 0.95, 1.05, 1.08])
    if "contrast" in operations:
        params["contrast_factor"] = rng.choice([0.92, 0.95, 1.05, 1.08])
    return operations, params


def corner_fill(image: Image.Image) -> tuple[int, int, int]:
    width, height = image.size
    edge = min(8, width, height)
    boxes = [
        (0, 0, edge, edge),
        (width - edge, 0, width, edge),
        (0, height - edge, edge, height),
        (width - edge, height - edge, width, height),
    ]
    means = [ImageStat.Stat(image.crop(box)).mean for box in boxes]
    return tuple(round(sum(mean[channel] for mean in means) / 4) for channel in range(3))


def save_augmented(source: Path, target: Path, operations: list[str], params: dict) -> None:
    with Image.open(source) as opened:
        image = opened.convert("RGB")
    if params["horizontal_flip"]:
        image = image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    if "rotation" in operations:
        image = image.rotate(
            params["rotation_degrees"],
            resample=Image.Resampling.BICUBIC,
            expand=False,
            fillcolor=corner_fill(image),
        )
    if "brightness" in operations:
        image = ImageEnhance.Brightness(image).enhance(params["brightness_factor"])
    if "contrast" in operations:
        image = ImageEnhance.Contrast(image).enhance(params["contrast_factor"])
    image.save(target, format="JPEG", quality=95, subsampling=0, optimize=False)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, help="Step 3 manifest CSV")
    parser.add_argument("--output-dir", type=Path, help="Model-ready output root")
    parser.add_argument("--report-dir", type=Path, help="Step 4 report directory")
    args = parser.parse_args()

    service_root = Path(__file__).resolve().parents[1]
    report_root = args.report_dir.expanduser().resolve() if args.report_dir else service_root / "datasets" / "reports"
    manifest_path = args.manifest.expanduser().resolve() if args.manifest else report_root / "processed_dataset_manifest.csv"
    output_root = args.output_dir.expanduser().resolve() if args.output_dir else service_root / "datasets" / "model-ready"
    if not manifest_path.is_file():
        parser.error(f"manifest not found: {manifest_path}")
    if output_root.exists() and any(path.is_file() for path in output_root.rglob("*")):
        parser.error(f"model-ready output contains files; refusing to overwrite: {output_root}")

    with manifest_path.open(newline="", encoding="utf-8-sig") as stream:
        manifest = list(csv.DictReader(stream))
    required = {
        "original_image_path", "original_split", "scrapconnect_category",
        "processed_image_path", "processed_sha256",
    }
    missing = required - set(manifest[0].keys() if manifest else [])
    if missing:
        parser.error(f"manifest missing columns: {sorted(missing)}")

    output_root.mkdir(parents=True, exist_ok=True)
    report_root.mkdir(parents=True, exist_ok=True)
    for split in ("train", "validation", "test"):
        for category in CATEGORY_DIRS:
            (output_root / split / category).mkdir(parents=True, exist_ok=True)

    rows = []
    seen_sources = set()
    split_hashes: dict[str, set[str]] = defaultdict(set)
    for item in manifest:
        source_key = item["original_image_path"]
        if source_key in seen_sources:
            parser.error(f"duplicate source path in manifest: {source_key}")
        seen_sources.add(source_key)
        split = SPLIT_NAMES.get(item["original_split"])
        category = CATEGORY_LABELS.get(item["scrapconnect_category"])
        if split is None or category is None:
            parser.error(f"unexpected split/category in manifest: {item}")
        source = service_path(service_root, item["processed_image_path"])
        if not source.is_file():
            parser.error(f"processed source image is missing: {source}")
        digest = sha256_file(source)
        if digest != item["processed_sha256"]:
            parser.error(f"source image hash differs from Step 3 manifest: {item['processed_image_path']}")
        split_hashes[split].add(digest)
        rows.append({
            "original_image_path": item["original_image_path"],
            "original_split": item["original_split"],
            "split": split,
            "category": category,
            "processed_source": source,
            "sha256": digest,
            "source_dataset": item.get("source_dataset", SOURCE_DATASET),
        })

    split_leaks = []
    split_keys = list(split_hashes)
    for index, first in enumerate(split_keys):
        for second in split_keys[index + 1:]:
            overlap = split_hashes[first] & split_hashes[second]
            if overlap:
                split_leaks.append({"split_a": first, "split_b": second, "shared_hashes": len(overlap)})
    if split_leaks:
        parser.error(f"identical source images cross splits; refusing to continue: {split_leaks}")

    name_groups: dict[tuple[str, str, str], list[dict]] = defaultdict(list)
    for row in rows:
        name_groups[(row["split"], row["category"], row["processed_source"].name.casefold())].append(row)
    for (split, category, _), group in name_groups.items():
        group.sort(key=lambda row: row["original_image_path"])
        for index, row in enumerate(group):
            source = row["processed_source"]
            filename = source.name
            if index:
                suffix = hashlib.sha256(row["original_image_path"].encode("utf-8")).hexdigest()[:10]
                filename = f"{source.stem}__{suffix}{source.suffix}"
            row["model_ready_path"] = output_root / split / category / filename

    planned = [row["model_ready_path"].resolve() for row in rows]
    if len(planned) != len(set(planned)):
        parser.error("deterministic output naming still has collisions")

    for row in sorted(rows, key=lambda value: str(value["model_ready_path"])):
        target = row["model_ready_path"]
        if target.exists():
            parser.error(f"refusing to overwrite output image: {target}")
        shutil.copy2(row["processed_source"], target)
        row["model_ready_relative"] = target.resolve().relative_to(service_root.resolve()).as_posix()
        row["copy_sha256"] = sha256_file(target)

    augmentation_rows = []
    training_rows = [row for row in rows if row["split"] == "train"]
    for row in sorted(training_rows, key=lambda value: value["original_image_path"]):
        for index in (1, 2):
            operations, params = augmentation_plan(row["original_image_path"], index)
            target = row["model_ready_path"].with_name(
                f"{row['model_ready_path'].stem}__aug{index:02d}{row['model_ready_path'].suffix}"
            )
            if target.exists():
                parser.error(f"refusing to overwrite augmented image: {target}")
            save_augmented(row["model_ready_path"], target, operations, params)
            augmentation_rows.append({
                "original_image_path": row["original_image_path"],
                "original_split": row["original_split"],
                "category": row["category"],
                "model_ready_original": row["model_ready_relative"],
                "augmented_image_path": target.resolve().relative_to(service_root.resolve()).as_posix(),
                "augmentation_index": index,
                "operations": ";".join(operations),
                "horizontal_flip": params["horizontal_flip"],
                "rotation_degrees": params["rotation_degrees"],
                "brightness_factor": params["brightness_factor"],
                "contrast_factor": params["contrast_factor"],
                "seed_basis": f"scrapconnect-step4|{row['original_image_path']}|{index}",
                "augmented_sha256": sha256_file(target),
            })

    original_counts = Counter((row["split"], row["category"]) for row in rows)
    augmented_counts = Counter(row["category"] for row in augmentation_rows)
    count_rows = []
    for split in ("train", "validation", "test"):
        for category in CATEGORY_DIRS:
            added = augmented_counts[category] if split == "train" else 0
            count_rows.append({
                "split": split,
                "category": category,
                "original_images": original_counts[(split, category)],
                "augmented_images": added,
                "total_images": original_counts[(split, category)] + added,
            })

    output_files = {
        path.resolve()
        for path in output_root.rglob("*")
        if path.is_file() and path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff", ".gif"}
    }
    expected_files = {row["model_ready_path"].resolve() for row in rows}
    expected_files.update(
        (row["model_ready_path"].with_name(
            f"{row['model_ready_path'].stem}__aug{index:02d}{row['model_ready_path'].suffix}"
        )).resolve()
        for row in training_rows for index in (1, 2)
    )
    missing_files = sorted(str(path) for path in expected_files - output_files)
    unmanifested_files = sorted(str(path) for path in output_files - expected_files)
    copied_hash_mismatches = [
        row["model_ready_relative"] for row in rows
        if sha256_file(row["model_ready_path"]) != row["sha256"]
    ]
    source_hash_mismatches = [
        row["original_image_path"] for row in rows
        if sha256_file(row["processed_source"]) != row["sha256"]
    ]
    validation_test_augments = [
        row["augmented_image_path"] for row in augmentation_rows
        if row["original_split"] != "train"
    ]
    manifest_sources = [row["original_image_path"] for row in rows]
    output_paths = [row["model_ready_relative"] for row in rows]
    split_copy_counts = Counter(row["split"] for row in rows)
    operation_counts = Counter(
        operation for row in augmentation_rows for operation in row["operations"].split(";")
    )

    checks = {
        "all_copies_and_augmentations_exist": not missing_files,
        "no_unmanifested_output_images": not unmanifested_files,
        "original_copies_match_manifest_sha256": not copied_hash_mismatches,
        "processed_sources_unchanged": not source_hash_mismatches,
        "split_directory_matches_manifest": all(row["model_ready_path"].parent.parent.name == row["split"] and row["model_ready_path"].parent.name == row["category"] for row in rows),
        "original_split_membership_preserved": dict(split_copy_counts) == {
            "train": sum(1 for row in rows if row["original_split"] == "train"),
            "validation": sum(1 for row in rows if row["original_split"] in {"valid", "validation"}),
            "test": sum(1 for row in rows if row["original_split"] == "test"),
        },
        "no_identical_source_images_cross_splits": not split_leaks,
        "exactly_two_augments_per_training_original": len(augmentation_rows) == len(training_rows) * AUGMENTATIONS_PER_TRAIN_IMAGE,
        "no_validation_or_test_augmentation": not validation_test_augments,
        "no_source_image_copied_more_than_once": len(manifest_sources) == len(set(manifest_sources)),
        "no_duplicate_model_ready_paths": len(planned) == len(set(planned)),
        "no_duplicate_model_ready_paths": len(output_paths) == len(set(output_paths)),
        "model_ready_file_count_matches_plan": len(output_files) == len(expected_files),
    }
    discrepancies = []
    if missing_files:
        discrepancies.append({"check": "missing_model_ready_files", "paths": missing_files})
    if unmanifested_files:
        discrepancies.append({"check": "unmanifested_model_ready_files", "paths": unmanifested_files})
    if copied_hash_mismatches:
        discrepancies.append({"check": "copy_hash_mismatches", "paths": copied_hash_mismatches})
    if source_hash_mismatches:
        discrepancies.append({"check": "processed_sources_changed", "paths": source_hash_mismatches})
    if split_leaks:
        discrepancies.append({"check": "split_leakage", "details": split_leaks})
    if validation_test_augments:
        discrepancies.append({"check": "validation_or_test_augmented", "paths": validation_test_augments})
    if len(augmentation_rows) != len(training_rows) * AUGMENTATIONS_PER_TRAIN_IMAGE:
        discrepancies.append({"check": "augmentation_factor", "train_originals": len(training_rows), "augmented": len(augmentation_rows)})

    write_csv(
        report_root / "augmentation_manifest.csv",
        ["original_image_path", "original_split", "category", "model_ready_original",
         "augmented_image_path", "augmentation_index", "operations", "horizontal_flip",
         "rotation_degrees", "brightness_factor", "contrast_factor", "seed_basis", "augmented_sha256"],
        augmentation_rows,
    )
    write_csv(
        report_root / "model_ready_split_counts.csv",
        ["split", "category", "original_images", "augmented_images", "total_images"],
        count_rows,
    )
    summary = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "source_manifest": str(manifest_path),
        "source_dataset": SOURCE_DATASET,
        "pillow_version": pillow_version,
        "output_root": str(output_root),
        "original_copies_by_split": dict(split_copy_counts),
        "original_copies": len(rows),
        "training_augmentation_factor": AUGMENTATIONS_PER_TRAIN_IMAGE,
        "training_augmentations": len(augmentation_rows),
        "validation_augmentations": 0,
        "test_augmentations": 0,
        "processed_category_counts": dict(Counter(row["category"] for row in rows)),
        "train_augmentation_counts_by_category": dict(augmented_counts),
        "augmentation_operation_counts": dict(operation_counts),
        "model_ready_file_count": len(output_files),
        "original_source_hash_mismatches": source_hash_mismatches,
        "original_copy_hash_mismatches": copied_hash_mismatches,
        "split_hash_leakage": split_leaks,
        "checks": checks,
        "discrepancies": discrepancies,
        "no_resize_crop_or_normalization": True,
        "no_model_training": True,
    }
    (report_root / "step4_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(json.dumps({
        "original_copies": len(rows),
        "training_augmentations": len(augmentation_rows),
        "validation_augmentations": 0,
        "test_augmentations": 0,
        "model_ready_files": len(output_files),
        "checks": checks,
        "discrepancies": discrepancies,
    }, indent=2))
    return 1 if discrepancies else 0


if __name__ == "__main__":
    raise SystemExit(main())
