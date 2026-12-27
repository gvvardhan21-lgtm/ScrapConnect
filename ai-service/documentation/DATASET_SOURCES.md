# Dataset sources

## RealWaste — DOWNLOAD ON HOLD – LICENSE CLARIFICATION REQUIRED

UCI record: [UCI dataset 908](https://archive.ics.uci.edu/dataset/908/realwaste). Original repository: [sam-single/realwaste](https://github.com/sam-single/realwaste). Citation: Single, S., Iranmanesh, S., & Raad, R. (2023), RealWaste [Dataset], DOI [10.24432/C5SS4G](https://doi.org/10.24432/C5SS4G).

UCI lists CC BY 4.0, while the original repository README states CC BY-NC-SA 4.0. These grants differ. Do not download/use before reliable clarification. Source-reported, not locally verified: 4,752 images; Cardboard 461, Food Organics 411, Glass 420, Metal 790, Miscellaneous Trash 495, Paper 500, Plastic 921, Textile Trash 318, Vegetation 436. Candidate selected categories after clearance: Cardboard, Glass, Metal, Paper, Plastic. Candidate excluded: Food Organics, Miscellaneous Trash, Textile Trash, Vegetation. Landfill-reception images differ from customer photos; labels may need refinement; no e-waste category. Cite original research/UCI record and follow the finally confirmed license if use is cleared.

## Custom Bangladeshi E-Waste Image Dataset for Object Detection and Recognition — Mendeley V1

Source: [Mendeley Data V1](https://data.mendeley.com/datasets/77383kmdnw/1). Citation: Afrin, T., & Azmi, A. A. (2025), DOI [10.17632/77383kmdnw.1](https://doi.org/10.17632/77383kmdnw.1). License: CC BY 4.0 according to record; attribute authors/source, link license, describe changes.

Record-reported (not locally verified): 2,157 images across Battery Waste, Glass Waste, Keyboard, Light Bulb, Medical Waste, Metal Waste, Mobile, Mouse, Organic Waste, Paper Waste, PCB, Plastic Waste. Selected for ScrapConnect Electronic waste: Keyboard, Mobile, Mouse, PCB. Excluded: Battery Waste, Light Bulb, Medical Waste, Organic Waste. Glass Waste, Metal Waste, Paper Waste, Plastic Waste are not mapped from this source.

Limitations: handheld-camera/smartphone photos with varied lighting/backgrounds; selected subclasses may be imbalanced and do not represent every electronic item; domain differs from RealWaste.

Local archive inspected 2026-12-26 UTC: `Custom Bangladeshi E-Waste Image Dataset for Objec.zip`, 70,567,883 bytes, SHA-256 `6668DA7CE8EEE3469BC07D759C1CEDA8C4BFFC252C7B54190FB8CD307A7ED153`. Python stdlib `ZipFile.testzip()` passed. The outer ZIP contains `Custom Bangladeshi E-Waste Image Dataset for Objec/E-Waste Dataset (2).zip`, 72,987,704 bytes, SHA-256 `F73B30286225C208E98B34F81EB5FFEF7BAF79E883039D2087E8DB53F6EE284E`; its CRC test also passed. Both archives remain preserved.

Both archive layers were extracted under `datasets/raw/e-waste/extracted/`, preserving the outer directory and inner ZIP name. The inner dataset is a YOLO-format export, not class-named image folders. Its existing structure is train/images (1,500 JPG), valid/images (330 JPG), and test/images (327 JPG), total 2,157 JPG images. Matching label text files are present in each existing split. Four of the 2,157 label files are empty; they are listed in `ewaste_empty_label_files.csv` for review and were not changed. These folders came from the archive; no splits were created or changed. The embedded data.yaml names 12 classes: Battery_Waste, Glass_Waste, Keyboard, Light_Bulb, Medical_Waste, Metal_Waste, Mobile, Mouse, Organic_Waste, Paper_Waste, PCB, Plastic_Waste. It also identifies Roboflow project version 5 and CC BY 4.0.

Annotation inspection parsed all 2,157 image/label pairs: 2,159 valid rows across 1,407 polygon annotations and 752 box annotations; 2,153 images have one distinct class, zero have multiple distinct classes, four labels are empty, and there are no missing/orphan labels, invalid rows, or out-of-bounds annotations. See ewaste_annotation_analysis.json and ewaste_multi_class_images.csv. Class mapping and image-level policy are in CLASS_MAPPING.md.

Image-quality inspection ran in the isolated ai-service/.venv with Python 3.14.0 and Pillow 13.0.0. All 2,157 JPG files opened and fully decoded; 0 were unreadable/corrupted, 0 had invalid dimensions, and 0 had an unexpected actual image format. All were JPEG, RGB, 640 x 640. Dimension distribution: 640 x 640 = 2,157 images (one unique dimension; minimum, maximum, and mean width/height are all 640). SHA-256 comparison found 0 exact duplicate groups and 0 duplicate files. The dimension distribution is in `ewaste_dimensions_summary.csv`; per-file results are in `ewaste_image_quality.csv`. Pillow was installed only into the isolated virtual environment from ai-service/requirements.txt. ImageHash was not installed, so perceptual near-duplicate checking remains pending. Existing archive-provided train/valid/test folders were not changed.

### Verified class-label counts from the extracted YOLO annotations

`annotation_count` counts label rows; `images_with_class` counts distinct image files with at least one label of that class. Counts come from the archive's existing text annotations, not image decoding.

| data.yaml label | Images with class | Annotations | ScrapConnect handling |
|---|---:|---:|---|
| Battery_Waste | 148 | 154 | Excluded |
| Glass_Waste | 127 | 127 | Not mapped from this source |
| Keyboard | 126 | 126 | Electronic waste |
| Light_Bulb | 43 | 43 | Excluded |
| Medical_Waste | 282 | 282 | Excluded |
| Metal_Waste | 293 | 293 | Not mapped from this source |
| Mobile | 151 | 151 | Electronic waste |
| Mouse | 80 | 80 | Electronic waste |
| Organic_Waste | 100 | 100 | Excluded |
| PCB | 205 | 205 | Electronic waste |
| Paper_Waste | 200 | 200 | Not mapped from this source |
| Plastic_Waste | 398 | 398 | Not mapped from this source |

Step 3 created 1,580 processed copies from Mendeley only: Cardboard 0, Glass 127, Metal 293, Paper 200, Plastic 398, Electronic waste 562. The original train/valid/test membership is in processed_dataset_manifest.csv (train 1,086; valid 250; test 244). The 573 images from excluded classes and four empty-label images were excluded; no ambiguous images were found. SHA-256 checks confirmed every copy matches its source and every source image remained unchanged. The six category directories contain no resized, cropped, normalized, or augmented images. No model was trained. RealWaste remains on licensing hold.

Step 4 used the Step 3 manifest to create model-ready copies with original split membership: train 1,086, validation 250, test 244. Exactly two deterministic augmented files were made per training original (2,172); validation/test were not augmented. Training now contains 3,258 files and the model-ready total is 3,752. Operations were horizontal flip, mild rotation within ±15 degrees, and mild brightness/contrast variation, using Pillow 13.0.0 already installed in ai-service/.venv. All split, copy, and checksum validations passed with zero discrepancies. No additional data source, split redistribution, or model training was used.

## TrashBox — not approved

[TrashBox repository](https://github.com/nikhilvenkatkumsetty/TrashBox) reports 17,785 images in Glass, Plastic, Metal, Electronic waste, Cardboard, Paper, and Medical waste. Image reuse permission is unclear. Do not download, process, train on, or redistribute until maintainers clarify permission.

Preserve original archives/structure. Record version/date, source URL, license, attribution, archive size, SHA-256, counts, formats, dimensions, and unexpected files. Identify corrupt files and exact/near duplicates without deleting them. Prevent related images crossing future splits; split before augmentation; augment training only.
