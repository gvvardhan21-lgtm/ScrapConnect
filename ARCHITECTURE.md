# ScrapConnect Technical Architecture

## 1. Purpose and scope

ScrapConnect connects customers who want to recycle scrap with verified dealers. Customers create listings, receive estimates and dealer quotations, select a dealer, schedule a pickup, track collection, and earn recycling rewards. Dealers manage their profiles and accepted materials, quote listings, complete pickups, and review transactions. Administrators verify dealers and oversee users, listings, transactions, complaints, and platform analytics.

This document describes the initial architecture for a college project. It is a plan, not an implementation specification for every future production concern. The backend remains the authority for permissions, workflow state, prices, and rewards.

## 2. System overview

```text
React + Vite browser client
      │ HTTPS / JSON (JWT access token)
      ▼
Node.js + Express API ───────────── MongoDB + Mongoose
      │                                  ├─ identity and profiles
      ├──────── Cloudinary               ├─ listings, quotes, pickups
      │        image storage             └─ transactions, rewards, support
      └──────── Python + FastAPI
               image classification
```

### Responsibilities

- **React/Vite:** role-oriented user interfaces, client-side form feedback, API calls, and accessible loading/error states. Client-side checks improve usability but do not replace server validation.
- **Express API:** authentication, authorization, Joi validation, workflow rules, price calculation, database access, and integration boundaries for Cloudinary and FastAPI.
- **MongoDB/Mongoose:** persistent documents and indexed query paths. Store references for independently queried entities and bounded embedded histories when they are read with their parent.
- **Cloudinary:** image binary storage and delivery. Store asset identifiers and delivery metadata in MongoDB, not image binaries.
- **FastAPI:** image classification behind a small versioned internal API. It is advisory; the Node service owns the business decision and remains usable if AI is unavailable.

## 3. Backend organization (MVC plus services)

Organize the Express application by feature, with these responsibilities:

- **Routes:** declare HTTP method/path and attach middleware/controller.
- **Middleware:** authentication, role checks, resource ownership checks, request validation, rate limiting, and centralized error handling.
- **Controllers:** translate HTTP requests into service calls and consistent responses; keep business rules out of controllers.
- **Services:** implement workflows such as quote selection, pickup transitions, price estimation, rewards, and AI calls.
- **Models:** Mongoose schemas, indexes, and schema-level constraints.
- **Configuration:** environment parsing and connections to MongoDB, Cloudinary, and the AI service.

## 4. Roles and authorization model

There are three roles: `customer`, `dealer`, and `admin`. A signed-in identity is represented by a `users` record. Customer and dealer profile data lives in separate profile collections. Every endpoint must check both role and resource ownership. For example, a customer can view quotes for their listing, while a dealer can view only their own quote records and listings available to their service area.

Do not trust actor IDs, roles, prices, ownership, or status transitions sent by the browser. Derive the actor from the authenticated token and verify each operation against database state.

## 5. MongoDB collections

All records use MongoDB ObjectIds. Referenced records should include timestamps and indexes appropriate to their query paths. Names below are conceptual collection names; Mongoose may pluralize model names unless explicitly configured.

| Collection | Main contents | Relationships and notes |
|---|---|---|
| `users` | name, normalized unique email, password hash, role, account status | Identity root; one-to-one with customer or dealer profile. Never return password hash. |
| `customerProfiles` | user reference, contact preferences, saved locations | One-to-one with `users`; restrict location detail to authorized workflow participants. |
| `dealerProfiles` | user reference, business details, accepted categories, service area, verification state | One-to-one with `users`; admin verification recorded with actor and timestamp. |
| `scrapListings` | customer reference, category, quantity/unit, approximate location, images, description, status, AI suggestion | One customer owns many listings. Status transitions are enforced by services. |
| `priceEstimates` | listing reference, itemized inputs, rate source/version, estimate range, timestamp | One listing can have estimate history; preserve calculation inputs for transparency. |
| `quotes` | listing and dealer references, offered price, notes, expiry, status | A listing can receive many quotes; one dealer should have at most one active quote per listing. |
| `pickupRequests` | listing, selected quote, customer, dealer, time window, status, bounded status history | Usually created from a selected quote; history entries record actor and time. |
| `transactions` | pickup/listing/customer/dealer references, final measured quantity, agreed amount, settlement state | Created on completion; retain immutable financial facts for history. |
| `rewardAccounts` | customer reference, current balance, lifetime earned/redeemed | One account per customer; balance is a projection of ledger events. |
| `rewardLedger` | account/customer, signed points delta, reason, optional transaction, timestamp | Append-only entries; use idempotency protection when awarding points. |
| `complaints` | reporter, subject, optional listing/pickup/transaction, category, details, resolution state | Admin-managed workflow; avoid storing unnecessary sensitive data. |
| `notifications` | recipient, type, safe payload, read state, timestamp | Many per user; payload should not expose private data to unintended recipients. |
| `auditLogs` | actor, action, target type/id, timestamp, safe metadata | Sensitive/admin actions; append-only from application workflows. Do not log credentials or tokens. |

### Relationship summary

- A `user` has one role and one corresponding customer or dealer profile; an admin uses the base user record.
- A customer owns many listings. A listing has estimates and receives dealer quotes.
- A dealer submits many quotes. A customer selects one eligible quote, which is used to create a pickup request.
- A pickup can produce a transaction. A completed transaction can produce a reward ledger entry.
- A user can submit complaints and receive notifications. Admin actions and other sensitive transitions can produce audit log entries.
- Use references for unbounded/independently queried collections such as quotes and ledger entries. Embed only bounded data such as a pickup's short status history.

### Important indexes and constraints

- Unique normalized `users.email`.
- `scrapListings`: status/category/created time; geospatial index on suitably privacy-safe location data if using MongoDB geospatial queries.
- `quotes`: listing and dealer; enforce one active quote per dealer/listing through service logic and, where appropriate, a partial unique index.
- `pickupRequests`: customer/dealer/status and scheduled time.
- `transactions`: unique pickup reference when the product allows only one completed transaction per pickup.
- `rewardAccounts`: unique customer reference; `rewardLedger`: account and timestamp, plus unique idempotency key for award operations.
- `notifications`: recipient and read state/time; optionally TTL only for records whose retention policy permits expiry.

## 6. REST API design

Use `/api/v1`, JSON request/response bodies, consistent error envelopes, pagination, and Joi validation. Authentication endpoints are public as needed; other routes require a valid access token and then role, ownership, and state checks.

### Authentication and profiles

| Method and path | Access | Purpose |
|---|---|---|
| `POST /auth/register` | Public | Create customer or dealer identity/profile. Admin self-registration is disabled. |
| `POST /auth/login` | Public, rate limited | Verify credentials and issue access token. |
| `POST /auth/refresh` | Refresh credential | Optional refresh-token rotation flow. |
| `POST /auth/logout` | Signed in | Revoke refresh session if refresh tokens are used. |
| `GET /users/me` | Signed in | Return safe current-user and profile data. |
| `PATCH /users/me` | Signed in | Update allowed personal fields. |
| `GET /dealers/:dealerId` | Public or signed in | Return approved, non-sensitive dealer summary. |
| `PATCH /dealers/me` | Dealer | Update dealer profile fields subject to verification rules. |

### Listings, images, AI, and estimates

| Method and path | Access | Purpose |
|---|---|---|
| `POST /listings` | Customer | Create a scrap listing. |
| `GET /listings` | Customer/dealer | Browse listings with filters; dealer results respect category and service area. |
| `GET /listings/:listingId` | Owner, eligible dealer, admin | Read listing with appropriate location/detail redaction. |
| `PATCH /listings/:listingId` | Owner | Edit only while listing state allows it. |
| `DELETE /listings/:listingId` | Owner/admin | Soft cancel/archive; preserve historical records. |
| `POST /listings/:listingId/images` | Owner | Request signed upload parameters or upload through controlled API. |
| `POST /listings/:listingId/classify` | Owner | Request AI classification; store result as a suggestion. |
| `GET /listings/:listingId/estimate` | Owner, eligible dealer | Read latest estimate and its itemized calculation. |

### Quotes, pickups, and transactions

| Method and path | Access | Purpose |
|---|---|---|
| `POST /listings/:listingId/quotes` | Verified dealer | Submit quote for eligible listing. |
| `GET /listings/:listingId/quotes` | Listing owner, submitting dealer, admin | Return role-filtered quotes. |
| `PATCH /quotes/:quoteId` | Quote dealer | Update or withdraw an eligible quote. |
| `POST /quotes/:quoteId/select` | Listing owner | Select quote and prevent conflicting selections. |
| `POST /pickups` | Customer | Schedule from a selected quote. |
| `GET /pickups` | Signed in | List only the actor's pickups, or all for admin. |
| `GET /pickups/:pickupId` | Participant/admin | Read pickup details. |
| `PATCH /pickups/:pickupId/status` | Assigned dealer, admin | Apply only allowed next status transition. |
| `PATCH /pickups/:pickupId/schedule` | Participant under policy | Reschedule and notify participants. |
| `GET /transactions` | Signed in | Role-filtered transaction history. |
| `GET /transactions/:transactionId` | Participant/admin | Read transaction details. |

### Rewards, notifications, complaints, and admin

| Method and path | Access | Purpose |
|---|---|---|
| `GET /rewards/me` | Customer | Read reward balance and totals. |
| `GET /rewards/me/ledger` | Customer | Read paginated point history. |
| `POST /complaints` | Signed-in participant | Submit a complaint linked to a relevant workflow record. |
| `GET /complaints` | Reporter/admin | Read own complaints or admin queue. |
| `GET /notifications` | Signed in | Read own notifications. |
| `PATCH /notifications/:notificationId/read` | Recipient | Mark own notification as read. |
| `GET /admin/users` | Admin | Search/filter users. |
| `PATCH /admin/users/:userId/status` | Admin | Suspend/reactivate with audit record. |
| `GET /admin/dealers/pending` | Admin | List dealers needing review. |
| `PATCH /admin/dealers/:dealerId/verification` | Admin | Approve/reject with actor and reason. |
| `GET /admin/listings` | Admin | Monitor listings. |
| `GET /admin/transactions` | Admin | Monitor transactions. |
| `GET /admin/complaints` | Admin | Review complaint queue. |
| `PATCH /admin/complaints/:complaintId` | Admin | Update assignment/resolution state. |
| `GET /admin/analytics` | Admin | Return aggregate platform metrics. |

## 7. Frontend page hierarchy

- **Public:** Home, How it works, Sign in, Register, Terms and Privacy.
- **Customer:** Dashboard; Create listing; My listings; Listing details and quotes; Pickup schedule and tracking; Transaction history; Rewards; Profile; Complaints.
- **Dealer:** Dashboard; Nearby listings; Listing detail and quote form; My quotes; Pickup requests; Pickup details and status update; Transaction history; Dealer profile.
- **Admin:** Overview/analytics; Customers; Dealers and verification queue; Listings; Transactions; Complaints.
- **Shared components:** role-aware navigation/layout, protected route, form controls, image uploader, notifications, status badge, loading/empty/error states, and pagination/filter controls.

Keep pages grouped by role and extract reusable components where behavior or presentation repeats. Route guards improve navigation but the API remains the security boundary.

## 8. Node.js and Python AI communication

The browser sends a classification request to Express. Express verifies listing ownership, image association, allowed file metadata, and request size, then calls FastAPI at a configured internal base URL over HTTP. The request includes a request ID, image reference, and only required context. Prefer a short-lived signed image URL or controlled server-to-server access rather than a public unrestricted URL.

FastAPI validates the request and returns a versioned response such as predicted category, confidence, and model version. Express validates that response, persists it with a timestamp as an advisory result, and returns it to the client. A user can correct the category; the prediction never overrides authorization or becomes an unreviewed final price.

For the initial version, keep transparent price calculation in a Node service using configurable category rates and quantity. Return the estimate range and calculation inputs/source so users can understand it. AI may suggest a category; it should not silently determine the final dealer quote or transaction amount.

Use a strict timeout, bounded retries only for safe/idempotent requests, clear unavailable-service errors, and logs with request IDs but no secrets or private image credentials. If classification becomes slow or needs retry at scale, introduce a background job/queue in a later milestone rather than making the first architecture depend on it.

## 9. Security and privacy requirements

- Hash passwords with bcrypt; never persist or log plaintext passwords.
- Use short-lived signed JWT access tokens with strict signature, expiry, issuer/audience validation. If refresh tokens are added, rotate, store/revoke safely, and keep them out of browser local storage where feasible.
- Enforce role plus ownership and workflow-state checks on every API operation. Do not rely on frontend route guards.
- Validate, normalize, and bound all input with Joi, including ObjectIds, enums, quantity units, coordinates, pagination, and text lengths.
- Use HTTPS in deployment, secure HTTP headers, strict CORS allowlists, and rate limits for authentication and costly endpoints.
- Keep secrets in environment configuration and commit only a sanitized `.env.example`.
- Restrict image type, size, and count. Prefer signed Cloudinary uploads; verify returned asset ownership and do not trust client URLs/extensions.
- Protect customer location: show dealers only the precision needed for matching/quoting and reveal pickup details only to the selected dealer at the appropriate stage.
- Protect admin operations with explicit authorization and append audit records for sensitive actions.
- Make quote selection, pickup creation, completion, and reward awarding concurrency-safe and idempotent. Use database transactions where deployment topology supports them; otherwise use guarded conditional updates and unique constraints.
- Return safe error messages; never expose stack traces, passwords, tokens, secrets, or raw database errors.
- Limit FastAPI to trusted service access where possible; authenticate service calls and validate all request/response data.
- Define retention and deletion rules for location, images, complaints, audit records, and user account data before production launch.

## 10. Development milestones

1. **Planning and repository foundation:** confirm requirements, create project structure, README, and learning notes; document environment and conventions.
2. **Backend foundation:** Express app, configuration validation, centralized errors, MongoDB connection, Mongoose model conventions, and Joi validation pattern.
3. **Identity and profiles:** customer/dealer registration, bcrypt, JWT, role/ownership middleware, and safe profile endpoints.
4. **Customer listings and media:** create/edit/cancel listing, image upload integration, browse/filter behavior, and privacy controls.
5. **Estimates and AI classification:** transparent rule-based price estimate, FastAPI request/response contract, confidence/model metadata, and fallback behavior.
6. **Dealer marketplace:** dealer category/service-area setup, nearby listing browse, dealer verification gate, quote submission and selection.
7. **Pickup and transaction workflow:** scheduling, state transitions, status history, completion facts, and concurrency-safe transaction creation.
8. **Rewards and notifications:** append-only points ledger, balance projection, idempotent awarding, and key workflow notifications.
9. **Admin and complaints:** dealer verification, account controls, listing/transaction monitoring, complaint resolution, and aggregate analytics.
10. **Integration and release readiness:** role-based frontend flows, responsive/error states, security review, deployment configuration, and manual scenario verification.

For each milestone, add concepts and decisions to `LEARNING_NOTES.md`, setup/use details to `README.md`, and verify the completed behavior before calling it done. No application implementation is included in this planning phase.

## 11. Open decisions for later phases

- Whether authentication will use access tokens only initially or a refresh-token/session design.
- Which geospatial representation and matching radius are appropriate for the initial deployment.
- Whether customers see an estimated range, a single estimate, or both, and how category rates are maintained.
- What qualifies a dealer as verified and which exact pickup status transitions are allowed.
- Reward conversion/expiry rules and complaint response expectations.
- Deployment target and whether MongoDB transaction support is available in that environment.
