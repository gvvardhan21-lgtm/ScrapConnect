#!/usr/bin/env python3
"""Inspect image quality, dimensions, formats, hashes, and exact duplicates."""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import platform
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff", ".gif"}
EXPECTED_FORMATS = {
    ".jpg": {"JPEG"}, ".jpeg": {"JPEG"}, ".png": {"PNG"}, ".webp": {"WEBP"},
    ".bmp": {"BMP"}, ".tif": {"TIFF"}, ".tiff": {"TIFF"}, ".gif": {"GIF"},
}


def write_csv(path: Path, fields: list[str], rows: list[dict]) -> None:
    with path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset_dir", type=Path, help="Root folder to inspect recursively")
    parser.add_argument("--report-dir", type=Path, help="Report output directory")
    parser.add_argument("--near-distance", type=int, default=6)
    args = parser.parse_args()

    root = args.dataset_dir.expanduser().resolve()
    if not root.is_dir():
        parser.error(f"not a dataset directory: {root}")
    output = args.report_dir.expanduser().resolve() if args.report_dir else root.parent.parent / "reports"
    output.mkdir(parents=True, exist_ok=True)

    try:
        from PIL import Image, __version__ as pillow_version
    except ImportError as exc:
        parser.error(f"Pillow is required for image-quality inspection: {exc}")

    try:
        import imagehash
        imagehash_available = True
    except ImportError:
        imagehash, imagehash_available = None, False

    files = sorted(
        path for path in root.rglob("*")
        if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS
    )
    inventory: list[dict] = []
    quality_rows: list[dict] = []
    issue_rows: list[dict] = []
    hashes: dict[str, list[str]] = defaultdict(list)
    hash_errors: list[dict] = []
    folder_counts: Counter[str] = Counter()
    format_counts: Counter[str] = Counter()
    color_mode_counts: Counter[str] = Counter()
    dimensions: Counter[tuple[int, int]] = Counter()
    widths: list[int] = []
    heights: list[int] = []
    readable_count = 0
    invalid_dimension_count = 0
    unexpected_format_count = 0
    phashes: list[tuple[str, object]] = []

    for path in files:
        relative = path.relative_to(root).as_posix()
        extension = path.suffix.lower()
        folder_counts[path.parent.name] += 1
        file_error = ""
        digest = ""
        try:
            digest = sha256_file(path)
            hashes[digest].append(relative)
        except OSError as exc:
            file_error = f"SHA-256 read failed: {type(exc).__name__}: {exc}"
            hash_errors.append({"path": relative, "error": file_error})

        width = height = 0
        image_format = color_mode = ""
        fully_decoded = False
        unexpected_format = False
        try:
            with Image.open(path) as image:
                image_format = (image.format or "").upper()
                width, height = image.size
                color_mode = image.mode or ""
                image.load()
                fully_decoded = True
            readable_count += 1
            format_counts[image_format or "unknown"] += 1
            color_mode_counts[color_mode or "unknown"] += 1
            if width <= 0 or height <= 0:
                invalid_dimension_count += 1
                issue_rows.append({
                    "path": relative, "extension": extension,
                    "issue": "invalid_dimensions", "error": f"width={width}, height={height}",
                })
            else:
                dimensions[(width, height)] += 1
                widths.append(width)
                heights.append(height)
            expected = EXPECTED_FORMATS.get(extension, set())
            if image_format not in expected:
                unexpected_format = True
                unexpected_format_count += 1
                issue_rows.append({
                    "path": relative, "extension": extension,
                    "issue": "unexpected_image_format",
                    "error": f"extension expects {sorted(expected)}; Pillow reports {image_format!r}",
                })
            if imagehash_available:
                try:
                    with Image.open(path) as image:
                        phashes.append((relative, imagehash.phash(image)))
                except Exception:
                    pass
        except Exception as exc:
            file_error = f"{type(exc).__name__}: {exc}"
            issue_rows.append({
                "path": relative, "extension": extension,
                "issue": "unreadable_or_corrupted", "error": file_error,
            })

        try:
            size_bytes = path.stat().st_size
        except OSError as exc:
            size_bytes = ""
            if not file_error:
                file_error = f"file stat failed: {type(exc).__name__}: {exc}"
            hash_errors.append({"path": relative, "error": file_error})

        row = {
            "relative_path": relative,
            "folder_label": path.parent.name,
            "size_bytes": size_bytes,
            "extension": extension,
            "sha256": digest,
            "image_format": image_format,
            "width": width if fully_decoded else "",
            "height": height if fully_decoded else "",
            "color_mode": color_mode,
            "fully_decoded": fully_decoded,
            "unexpected_format": unexpected_format,
            "decode_status": "ok" if fully_decoded else "unreadable",
            "error": file_error,
        }
        inventory.append(row)
        quality_rows.append({
            "relative_path": relative,
            "width": row["width"],
            "height": row["height"],
            "image_format": image_format,
            "color_mode": color_mode,
            "fully_decoded": fully_decoded,
            "sha256": digest,
            "extension": extension,
            "unexpected_format": unexpected_format,
            "error": file_error,
        })

    exact_rows: list[dict] = []
    duplicate_group_count = 0
    for digest, paths in sorted(hashes.items()):
        if len(paths) > 1:
            duplicate_group_count += 1
            for relative in paths:
                exact_rows.append({
                    "duplicate_group": digest[:12],
                    "sha256": digest,
                    "relative_path": relative,
                    "copies_in_group": len(paths),
                })

    near_rows: list[dict] = []
    if imagehash_available:
        for index, (path_a, hash_a) in enumerate(phashes):
            for path_b, hash_b in phashes[index + 1:]:
                distance = hash_a - hash_b
                if distance <= args.near_distance:
                    near_rows.append({
                        "path_a": path_a,
                        "path_b": path_b,
                        "phash_hamming_distance": distance,
                        "threshold": args.near_distance,
                    })

    dimension_rows = [
        {"width": width, "height": height, "image_count": count}
        for (width, height), count in sorted(dimensions.items())
    ]
    class_rows = [
        {"folder_label": label, "image_count": count}
        for label, count in sorted(folder_counts.items())
    ]
    unexpected_files = sorted(
        path.relative_to(root).as_posix()
        for path in root.rglob("*")
        if path.is_file() and path.suffix.lower() not in IMAGE_EXTENSIONS
    )

    write_csv(
        output / "ewaste_image_quality.csv",
        ["relative_path", "width", "height", "image_format", "color_mode",
         "fully_decoded", "sha256", "extension", "unexpected_format", "error"],
        quality_rows,
    )
    write_csv(
        output / "ewaste_inventory.csv",
        ["relative_path", "folder_label", "size_bytes", "extension", "sha256",
         "image_format", "width", "height", "color_mode", "fully_decoded",
         "unexpected_format", "decode_status", "error"],
        inventory,
    )
    write_csv(output / "ewaste_class_counts.csv", ["folder_label", "image_count"], class_rows)
    write_csv(
        output / "ewaste_corrupted_files.csv",
        ["path", "extension", "issue", "error"],
        issue_rows,
    )
    write_csv(
        output / "ewaste_dimensions_summary.csv",
        ["width", "height", "image_count"],
        dimension_rows,
    )
    write_csv(
        output / "ewaste_exact_duplicates.csv",
        ["duplicate_group", "sha256", "relative_path", "copies_in_group"],
        exact_rows,
    )
    write_csv(
        output / "ewaste_near_duplicates.csv",
        ["path_a", "path_b", "phash_hamming_distance", "threshold"],
        near_rows,
    )

    summary = {
        "inspected_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset_directory": str(root),
        "report_directory": str(output),
        "python_version": platform.python_version(),
        "pillow_version": pillow_version,
        "image_extensions_scanned": sorted(IMAGE_EXTENSIONS),
        "image_count": len(files),
        "readable_image_count": readable_count,
        "corrupted_image_count": sum(
            1 for row in issue_rows if row["issue"] == "unreadable_or_corrupted"
        ),
        "invalid_dimension_count": invalid_dimension_count,
        "unexpected_format_count": unexpected_format_count,
        "image_format_counts": dict(sorted(format_counts.items())),
        "color_mode_counts": dict(sorted(color_mode_counts.items())),
        "dimension_statistics": {
            "unique_dimensions": len(dimensions),
            "minimum_width": min(widths) if widths else None,
            "maximum_width": max(widths) if widths else None,
            "mean_width": round(sum(widths) / len(widths), 2) if widths else None,
            "minimum_height": min(heights) if heights else None,
            "maximum_height": max(heights) if heights else None,
            "mean_height": round(sum(heights) / len(heights), 2) if heights else None,
        },
        "dimension_distribution": [
            {"width": width, "height": height, "image_count": count}
            for (width, height), count in sorted(dimensions.items())
        ],
        "exact_duplicate_group_count": duplicate_group_count,
        "exact_duplicate_file_count": len(exact_rows),
        "near_duplicate_status": (
            "not_checked_per_user_request_imagehash_not_installed"
            if not imagehash_available else "checked"
        ),
        "near_duplicate_pair_count": len(near_rows),
        "imagehash_available": imagehash_available,
        "hash_error_count": len(hash_errors),
        "hash_errors": hash_errors,
        "unexpected_non_image_files": unexpected_files,
    }
    (output / "ewaste_inspection_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({
        "image_count": len(files),
        "readable_image_count": readable_count,
        "corrupted_image_count": summary["corrupted_image_count"],
        "invalid_dimension_count": invalid_dimension_count,
        "unexpected_format_count": unexpected_format_count,
        "exact_duplicate_group_count": duplicate_group_count,
        "near_duplicate_status": summary["near_duplicate_status"],
        "report_directory": str(output),
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
