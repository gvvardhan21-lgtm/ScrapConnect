# ScrapConnect

ScrapConnect is a planned AI-assisted scrap management and recycling marketplace for customers, scrap dealers, and administrators.

## Project status

The project includes customer, dealer, and admin MERN workflows, an optional separate FastAPI classifier, and admin environmental analytics. Many frontend features are API-connected; use the feature sections below and [LEARNING_NOTES.md](LEARNING_NOTES.md) for tested behavior and remaining limitations. Some utility UI controls and unsupported routes remain unavailable rather than simulated.

Customer scrap listing CRUD is now implemented with customer-owned API routes and a connected frontend form/list page. Cloudinary image uploads require credentials in `backend/.env`; without those values, text-only listings work and uploads return a service configuration error.

## Planned technology

- Frontend: React.js with Vite and Tailwind CSS
- API: Node.js, Express.js, Mongoose, and Joi
- Database: MongoDB
- Authentication: JWT and bcrypt
- Image storage: Cloudinary
- AI integration: Python and FastAPI

## Run the frontend

Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` if the API is not at its default URL, then set `VITE_API_BASE_URL` to the backend API base (for example `http://localhost:5000/api`). Vite exposes only variables prefixed with `VITE_` to frontend code; never put secrets in them. Open the local URL printed by Vite. To create a production bundle, run `npm run build`; to preview that bundle locally, run `npm run preview`.

Use `/login`, `/register/customer`, and `/register/dealer` to try the authentication flow. Admins use the same login page; public admin registration is not available. Account details and the access token are kept in memory. A page refresh clears the token and requires signing in again. Sign out calls the API to revoke the token, then clears local authentication state.

## Run the backend

The Express API is a separate project in `backend/`. Copy `backend/.env.example` to `backend/.env`, configure the local MongoDB replica set, then run:

```bash
cd backend
npm install
npm run dev
```

The API waits for MongoDB before listening on `http://localhost:5000` by default. If the database connection fails, startup exits with a non-zero status. Pickup completion and reward allocation use multi-document transactions, so MongoDB must run as a replica set. The example URI includes `replicaSet=scrapconnect-rs`; use the actual replica-set name configured on your machine. `SIGINT` and `SIGTERM` trigger HTTP and database shutdown. Never commit real environment files.

### Authentication endpoints

- `POST /api/auth/register/customer`
- `POST /api/auth/register/dealer`
- `POST /api/auth/login` (email/password only; role comes from the account record)
- `GET /api/auth/me` (authenticated)
- `GET /api/auth/customer/me` (customer role)
- `GET /api/auth/dealer/me` (dealer role)
- `GET /api/auth/admin/me` (admin role)
- `POST /api/auth/logout` (revoke issued access tokens)

### Customer scrap listings

All listing routes require a customer access token (`Authorization: Bearer <token>`). CRUD requests are scoped to the authenticated customer; list requests support `page`, `limit`, `category`, `status`, `city`, and `search` query parameters.

- `POST /api/scraps` (multipart form; text fields plus optional `images` files)
- `GET /api/scraps` (paginated own listings)
- `GET /api/scraps/:listingId` (one owned listing)
- `PATCH /api/scraps/:listingId` (JSON or multipart updates; new images replace the existing image set)
- `DELETE /api/scraps/:listingId`

Supported categories: `Plastic`, `Paper`, `Cardboard`, `Metal`, `Glass`, and `Electronic waste`. Image uploads accept JPG, PNG, or WebP, up to 5 images at 5 MB each. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `backend/.env` to enable image storage. Keep these values server-side and never add them to a `VITE_` variable.

### Optional AI image category suggestion

Start the separate FastAPI classifier from the project root with `ai-service/.venv/Scripts/Activate.ps1` followed by `python -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8000`. Set `AI_SERVICE_URL=http://127.0.0.1:8000` in `backend/.env` when the default is not suitable. Customer listing creation can send the first selected image to `POST /api/scraps/ai-classification` as multipart field `file`; this route is customer-authenticated, does not persist the temporary image, and does not use Cloudinary. The prediction is optional and never submits a listing. The customer can accept it or keep a manually selected category. FastAPI endpoints are `GET /health` and `POST /predict`.

The current MobileNetV2 prototype has five outputs: Electronic waste, Glass, Metal, Paper, and Plastic. Cardboard is unsupported because no training examples are available. On the untouched 244-image test split it achieved 95.90% accuracy, 95.62% macro precision, 96.25% macro recall, and 95.91% macro-F1. These are dataset-specific prototype metrics, not a guarantee for customer uploads. FastAPI/Express automated tests and the frontend build pass; complete manual browser workflow verification remains outstanding. Detailed metrics are in `ai-service/datasets/reports/model_evaluation_summary.json`.

Example customer registration body:

```json
{
  "name": "Aarav Mehta",
  "email": "aarav@example.com",
  "password": "Choose-a-strong-password"
}
```

Example dealer registration body:

```json
{
  "businessName": "GreenLoop Recyclers",
  "contactName": "Riya Sharma",
  "email": "riya@example.com",
  "password": "Choose-a-strong-password",
  "phone": "+919876543210"
}
```

Example login body:

```json
{
  "email": "aarav@example.com",
  "password": "Choose-a-strong-password"
}
```

Send the returned token on protected requests as `Authorization: Bearer <token>`. Registration and login responses never include the password hash. Customer, dealer, and admin accounts use the unified `User` collection. The React SPA stores the bearer token in `sessionStorage` and verifies it with the backend during application initialization. This is not XSS-proof: JavaScript executing in the page can access the token. Use HTTPS, a restrictive Content Security Policy, careful dependency/script review, and avoid unsafe HTML injection. Moving to HttpOnly cookies requires a coordinated cookie, CORS, and CSRF design and is not part of the current prototype.

Authentication limits use the Express socket IP (forwarded IP headers are not trusted by default): login allows 10 requests per 15 minutes; each customer and dealer registration endpoint allows 5 requests per 15 minutes; password changes allow 5 requests per 15 minutes per authenticated account. A `429` response is generic and includes `Retry-After`. Counters are in process memory, reset on server restart, and are not shared across multiple API instances.

Required backend environment variable names are `NODE_ENV`, `PORT`, `CLIENT_ORIGIN`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `AI_SERVICE_URL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. The frontend uses `VITE_API_BASE_URL`. The AI service currently has no required environment variables; its CORS development origins are configured in source. Store values in service environment files and never put secrets in frontend `VITE_` variables.

Public admin registration is disabled. Provision an authorized admin from a trusted terminal by setting `ADMIN_NAME`, `ADMIN_EMAIL`, and a private 16+ character `ADMIN_PASSWORD` in the process environment, then run `npm run create-admin` from `backend/`.

Import `backend/postman/ScrapConnect Auth.postman_collection.json` into Postman to exercise registration, login, role guards, and logout/revocation.

## Dealer marketplace and quotations (Phase 7)

All endpoints below require `Authorization: Bearer <token>`.

| Method and path | Role | Purpose |
| --- | --- | --- |
| `GET /api/quotations/marketplace` | Dealer | Browse active listings; optional `category`, `minWeightKg`, `maxWeightKg`, `city`, `locality`, `page`, `limit` |
| `POST /api/quotations/listings/:listingId` | Dealer | Submit `{ "pricePerKg": 20, "message": "We can collect this material.", "validUntil": "2030-01-10T00:00:00.000Z" }`; total is calculated from listing weight |
| `GET /api/quotations/dealer/mine` | Dealer | View own submitted quotations |
| `GET /api/quotations/listings/:listingId` | Listing customer | View and compare quotations for their listing |
| `PATCH /api/quotations/:quotationId/accept` | Listing customer | Accept an active quotation, close other active offers, and mark the listing completed |
| `PATCH /api/quotations/:quotationId/reject` | Listing customer | Reject an active quotation |
| `PATCH /api/quotations/:quotationId/withdraw` | Quoting dealer | Withdraw an active quotation to free the listing/dealer slot |

Quotation submission creates an in-app `Notification` document for the customer. The current notification implementation stores records for later retrieval; it does not send email, SMS, or push messages.

## Pickup and transaction workflow (Phase 8)

`POST /api/pickups/from-quotation/:quotationId` (customer) creates a pickup only for an accepted quote. `GET /api/pickups/mine` lists records scoped to the authenticated customer or dealer. Dealers use `PATCH /api/pickups/:pickupId/status` to advance `requested → confirmed → assigned → pickup scheduled → collected → completed`; cancellation is available to the customer before collection at `PATCH /api/pickups/:pickupId/cancel`. The `collected` transition requires the pickup verification code and a positive `actualWeightKg`. `GET /api/pickups/transactions` returns the current user's transaction history. The API records amounts only and does not process payments.

The verification code is returned through authenticated customer pickup creation/regeneration only outside production. Production needs a private delivery mechanism before customer use. Phase 8 integration evidence and remaining risks are in `LEARNING_NOTES.md`.

## Environmental analytics (Phase 11.4 backend)

These endpoints require an authenticated administrator. Date filters use `YYYY-MM-DD` in UTC; `dateTo` includes the entire selected UTC day. All weights are kilograms. The analytics service aggregates the `Transaction` collection directly and includes only `status: "recorded"` rows with a numeric `actualWeightKg` greater than 0 and at most 100,000 kg, matching the existing pickup input limit.

| Method and path | Response data |
| --- | --- |
| `GET /api/admin/analytics/overview?dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD` | `period` and `metrics`: `verifiedScrapCollectedKg`, `validRecordedTransactions`, distinct `completedPickups`, `participatingCustomers`, `participatingDealers`, and counts of transactions missing valid pickup/customer/dealer references |
| `GET /api/admin/analytics/categories?dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD` | `period`, all six fixed categories with `verifiedScrapCollectedKg` and `transactionCount`, and `transactionsWithUnavailableCategory` |
| `GET /api/admin/analytics/monthly?dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD` | `period` and UTC `months` containing `month` (`YYYY-MM`), `verifiedScrapCollectedKg`, distinct `completedPickups`, and `transactionCount` |

Transactions are the canonical evidence of completed collection. The measured weight comes from `Transaction.actualWeightKg`, which is recorded after pickup-code verification; no carbon, landfill, energy, or downstream recycling outcomes are inferred. Category totals join a transaction to its current listing. If that listing is missing or its category is unavailable, the transaction is omitted only from category totals and counted as unavailable; its valid weight remains in overall totals. Category is not snapshotted in transactions, so historical category attribution can be incomplete or may reflect a listing's current category. No MongoDB-backed aggregation or browser verification is claimed by the unit tests; see the Phase 11.4 test report for coverage limits.

## Architecture

Read [ARCHITECTURE.md](ARCHITECTURE.md) for the proposed service boundaries, MongoDB collections, API outline, frontend pages, security requirements, AI service contract, and development milestones.

## Learning log

Concepts and implementation lessons will be recorded in [LEARNING_NOTES.md](LEARNING_NOTES.md) as each phase is completed.

### Phase 8 transaction support

Pickup completion uses a MongoDB session transaction and has no non-atomic fallback. The current local MongoDB was rechecked on 2026-11-29 and still reports standalone topology; its `mongod.cfg` replication section is commented out. Initialize the local replica set before exercising pickup completion. The frontend pickup pages remain sample-data views and are not connected to the pickup API.

Update: MongoDB is now verified as `ReplicaSetWithPrimary` (`scrapconnect-rs`). Customer/dealer `/pickups` pages use `PickupWorkspacePage.jsx` and the existing Axios client: `GET /pickups/mine`, customer `POST /pickups/from-quotation/:quotationId`, customer `PATCH /pickups/:pickupId/cancel`, dealer `PATCH /pickups/:pickupId/status`, and `GET /pickups/transactions`. Transaction commit/rollback, concurrency, authorization, cancellation, and duplicate-index tests were run with temporary records. OTP delivery in production still needs a verified-email provider integration; codes must remain hashed/expiring, rate-limited, and absent from production responses/logs.
