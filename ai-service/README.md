# ScrapConnect AI service

Separate FastAPI service for optional image classification in the ScrapConnect prototype. The trained five-class MobileNetV2 model suggests a category; the customer must confirm or change it. Cardboard is unsupported because the approved training data currently has no cardboard images.

## Local API

From the project root, activate the existing environment and start the service:

    .\ai-service\.venv\Scripts\Activate.ps1
    python -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8000

`GET http://127.0.0.1:8000/health` reports readiness. `POST http://127.0.0.1:8000/predict` accepts multipart form data with field name `file` and a JPEG, PNG, or WebP image up to 8 MiB. Example:

    curl -X POST http://127.0.0.1:8000/predict -F "file=@sample.jpg"

The response includes `category`, `confidence` (percentage), and `probabilities` (percentage per category). Local CORS allows Vite origins on ports 5173. There is no authentication in this prototype service.

Run API checks with:

    .\ai-service\.venv\Scripts\python.exe -m pytest ai-service/tests -q

The API loads `models/mobilenetv2-five-class/best_model.pth` once at startup and uses the training metadata's 224 × 224 resize and ImageNet RGB normalization.

## Model and supported categories

The prototype uses PyTorch 2.16.0+cpu and Torchvision 0.29.2+cpu with MobileNetV2 initialized from `MobileNet_V2_Weights.IMAGENET1K_V1`. The five model outputs are electronic-waste, glass, metal, paper, and plastic. Cardboard is unsupported because this dataset has zero cardboard examples; do not present it as an AI-supported class.

The untouched 244-image test evaluation reported accuracy 95.90%, macro precision 95.62%, macro recall 96.25%, and macro-F1 95.91%. Detailed class metrics and the confusion matrix are in `datasets/reports/model_evaluation_summary.json`, `classification_report.csv`, and `confusion_matrix.csv`. Treat these as prototype results from this dataset, not a guarantee on customer photos.

## Local integration workflow

1. Start MongoDB, then copy `backend/.env.example` to `backend/.env`; set the existing database/JWT/Cloudinary values and `AI_SERVICE_URL=http://127.0.0.1:8000`.
2. Start the API from `backend/` with `npm run dev` (default `http://localhost:5000`).
3. Start FastAPI with the command above.
4. Start Vite from the project root with `npm run dev` (default `http://localhost:5173`) and sign in as a customer.
5. In Create Listing, select an image and optionally request a category suggestion. Accept it with the button or choose any listing category manually. Listing submission remains a separate customer action through the existing Cloudinary/API workflow.

The classifier request is authenticated by the existing customer route. Express buffers the selected image in memory and forwards it to FastAPI; it does not persist that prediction upload or send it to Cloudinary. The existing listing submission still uploads listing images through Cloudinary. If FastAPI is unavailable, the form displays an error and remains usable for manual category selection.

Automated verification currently includes 5 FastAPI tests, 3 Express forwarding tests, and a passing Vite production build. Manual browser testing of the full customer flow is still required.

The separate FastAPI service is implemented in `app/main.py`; the Express customer endpoint forwards a temporary in-memory upload. The FastAPI service does not call Cloudinary. Full local setup and integration notes are above.

See documentation/CLASSIFICATION_POLICY.md and documentation/DATASET_SOURCES.md.

## Acquisition status

RealWaste is on hold: UCI lists CC BY 4.0 while the original repository README states CC BY-NC-SA 4.0.

Mendeley E-Waste V1 is listed as CC BY 4.0. Both ZIP layers passed CRC validation; sizes and SHA-256 checksums are in documentation/DATASET_SOURCES.md. The extracted archive contains 2,157 JPG images in source-provided train/valid/test folders, which were not changed. Isolated inspection used Python 3.14.0 and Pillow 13.0.0: all 2,157 images decoded as RGB JPEG at 640 x 640, with no corruption, invalid dimensions, unexpected formats, or exact duplicates. Perceptual near-duplicate checking remains pending because ImageHash was not installed.

## Inspection

To build model-ready copies and training augmentations, run from the project root:

    python -B ai-service/scripts/build_model_ready_dataset.py --manifest ai-service/datasets/reports/processed_dataset_manifest.csv --output-dir ai-service/datasets/model-ready --report-dir ai-service/datasets/reports



Raw folders: datasets/raw/realwaste/ and datasets/raw/e-waste/. Reports: datasets/reports/. Script: scripts/inspect_dataset.py.

To inspect the extracted Mendeley archive, run from the project root:

    python -B ai-service/scripts/inspect_dataset.py "ai-service/datasets/raw/e-waste/extracted/Custom Bangladeshi E-Waste Image Dataset for Objec" --report-dir ai-service/datasets/reports

Reports are under ai-service/datasets/reports: ewaste_image_quality.csv, ewaste_corrupted_files.csv, ewaste_dimensions_summary.csv, ewaste_inspection_summary.json, plus the existing inventory, class, duplicate, and annotation reports. The inspection script uses Pillow from ai-service/.venv; requirements.txt contains Pillow only. ImageHash is deliberately not installed, so the summary marks perceptual near-duplicate checks as pending. The script reads source images and does not modify them.

Step 3 created 1,580 Mendeley-only classification images under datasets/processed/. Step 4 copied them into model-ready/train, model-ready/validation, and model-ready/test using the Step 3 manifest. The 1,086 training originals received exactly two deterministic augmented versions each (2,172 total); validation and test each remain unaugmented at 250 and 244 images. The model-ready total is 3,752 files. Copy/hash, split, and augmentation checks passed with no discrepancies. No model was trained.
