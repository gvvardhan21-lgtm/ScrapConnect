# ScrapConnect class mapping

The Mendeley archive's data.yaml defines the source class IDs below. IDs are zero-based and match the label files. Annotation counts are bounding-box/polygon rows; image counts are distinct images with that source class.

| Class ID | Original class | Annotations | Images | ScrapConnect category |
|---:|---|---:|---:|---|
| 0 | Battery_Waste | 154 | 148 | Excluded |
| 1 | Glass_Waste | 127 | 127 | Glass |
| 2 | Keyboard | 126 | 126 | Electronic waste |
| 3 | Light_Bulb | 43 | 43 | Excluded |
| 4 | Medical_Waste | 282 | 282 | Excluded |
| 5 | Metal_Waste | 293 | 293 | Metal |
| 6 | Mobile | 151 | 151 | Electronic waste |
| 7 | Mouse | 80 | 80 | Electronic waste |
| 8 | Organic_Waste | 100 | 100 | Excluded |
| 9 | PCB | 205 | 205 | Electronic waste |
| 10 | Paper_Waste | 200 | 200 | Paper |
| 11 | Plastic_Waste | 398 | 398 | Plastic |

Cardboard is not present in this dataset. Do not create or duplicate a class to fill it. The selected mapping combines Keyboard, Mobile, Mouse, and PCB into Electronic waste. Battery_Waste, Light_Bulb, Medical_Waste, and Organic_Waste are excluded.

## Image-level assignment policy

- The annotation analysis found 2,153 images with exactly one distinct annotated source class, zero images with multiple distinct annotated classes, and four images with empty label files.
- For a single-class image whose source class maps to a ScrapConnect category, use that mapped category as its image label.
- Exclude images belonging to excluded source classes from the six-category classification dataset.
- Empty-label images have no supervised class label and must be excluded from supervised classification unless separately reviewed and labeled.
- If a future dataset version has multiple source classes in one image, collapse them only when every included source class maps to the same ScrapConnect category and no excluded class is present. If mapped categories conflict or an excluded class is also present, mark the image ambiguous and leave it out until manual review. Never choose a category by majority count.
- Preserve each image's archive-provided train/valid/test membership when producing derived files. Do not create new splits from these sources in this step.

Step 3 created 1,580 byte-identical image copies from Mendeley only: Cardboard 0, Glass 127, Metal 293, Paper 200, Plastic 398, Electronic waste 562. The manifest retains original train/valid/test membership. Four empty-label images and 573 images from excluded source classes were excluded; zero images were ambiguous. No source image or annotation changed.
