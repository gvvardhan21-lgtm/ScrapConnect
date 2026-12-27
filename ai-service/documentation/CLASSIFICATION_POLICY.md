# ScrapConnect classification policy

## Exact output categories

The classifier and its metadata must use these exact labels:

1. Cardboard
2. Glass
3. Metal
4. Paper
5. Plastic
6. Electronic waste

Do not emit source-specific variants as model output labels.

## Dataset mapping

| ScrapConnect category | Source and selected original labels |
|---|---|
| Cardboard | RealWaste: Cardboard |
| Glass | RealWaste: Glass |
| Metal | RealWaste: Metal |
| Paper | RealWaste: Paper |
| Plastic | RealWaste: Plastic |
| Electronic waste | Mendeley: Keyboard, Mobile, Mouse, PCB |

Mendeley classes Battery Waste, Light Bulb, Medical Waste, and Organic Waste are excluded. Mendeley Glass Waste, Metal Waste, Paper Waste, and Plastic Waste are not included from that source in this initial mapping; broad material examples come from RealWaste. Do not infer that excluded subclasses are accepted by ScrapConnect.

## Human confirmation

An AI prediction is a suggestion, not a final listing decision. The customer must be able to confirm or correct the category. A low-confidence prediction must be presented as uncertain and require explicit customer confirmation. No confidence threshold or model behavior is asserted until training and validation determine appropriate values.

## Dataset limitations and preparation rules

RealWaste was collected at landfill reception; Mendeley e-waste images use handheld/smartphone capture under varied settings. The resulting background, lighting, object condition, geography, and capture-device differences may teach the model source/background cues instead of material identity. The e-waste label is narrower than all possible electronic waste, because only Keyboard, Mobile, Mouse, and PCB are selected. Source counts are unequal.

Before training:

1. Inspect dataset images before processing.
2. Remove corrupted and unusable images and record removals.
3. Check for exact and near-duplicate images, including across sources.
4. Keep duplicate/related images within one partition; they must not cross train, validation, and test.
5. Split data before applying augmentation.
6. Apply augmentation only to training images.
7. Preserve each source's attribution and license information.
8. Record image counts per class and per split.

## Phase 9 Step 4 result

The manifest-driven model-ready dataset has 1,580 original copies: train 1,086, validation 250, test 244. Two deterministic augmentations were generated per training original (2,172 augmented files). Training contains 3,258 files total; validation remains 250 and test remains 244. Augmentation used horizontal flips, rotations from -14.972 to 14.995 degrees, and mild brightness/contrast factors (0.92, 0.95, 1.05, 1.08 when applied). Each augmented image received one to three operations, not all transformations. No validation/test images were augmented. Split leakage, file counts, output paths, and SHA-256 preservation checks passed with zero discrepancies. No source or processed image was modified; no model was trained.

## Phase 9 Step 3 result

The processed classification copy currently uses only Mendeley E-Waste V1. Counts are Cardboard 0, Glass 127, Metal 293, Paper 200, Plastic 398, and Electronic waste 562. RealWaste remains on licensing hold, so Cardboard is intentionally empty. Four empty-label images and 573 images from excluded Mendeley classes were excluded; zero images were ambiguous. Original split membership is recorded in the manifest, and source files remain unchanged. No resize, crop, normalization, augmentation, or model training occurred. Perceptual near-duplicate inspection remains pending because ImageHash is not installed.
