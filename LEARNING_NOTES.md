# ScrapConnect Learning Notes

This file records the concepts introduced in each development phase. It will grow alongside the implementation; entries should explain what was learned and why each design choice was made.

## Phase 1: Project architecture and planning

### System boundaries

The React client handles presentation and user interaction. The Express API is the trusted business boundary: it authenticates users, checks permissions, validates inputs, coordinates database writes, and communicates with external services. MongoDB stores structured application records. Cloudinary stores image files. FastAPI provides an isolated AI capability.

### MVC with a service layer

Routes connect URLs to controllers. Middleware handles cross-cutting work such as authentication and validation. Controllers translate HTTP requests and responses. Services hold reusable business workflows. Mongoose models describe stored data and useful indexes. Keeping these responsibilities separate makes changes easier to understand and review.

### References and embedded documents

MongoDB documents can embed small bounded data or refer to other documents by ObjectId. A pickup's short status history is naturally read with its pickup, so it can be embedded. Quotes and reward-ledger entries can grow and are queried independently, so separate collections and references fit better.

### Roles do not replace ownership checks

A role answers what kind of actor is making a request. Ownership answers whether that actor may access this particular record. A secure API usually needs both checks, plus a check that the requested workflow transition is currently allowed.

### Advisory AI and transparent estimates

AI classification can suggest a material category, but it can be uncertain. Store the prediction with confidence and model version, allow correction, and keep business pricing rules explicit and inspectable. A timeout and fallback prevent AI downtime from blocking the core marketplace.

### State changes and idempotency

Selecting a quote, completing a pickup, and awarding points can be requested more than once or concurrently. Guarded state transitions, unique constraints, and idempotency keys help prevent duplicate or conflicting records. Database transactions can help when supported by the deployment.

### Security concepts introduced

Passwords must be one-way hashed; JWTs must be verified and short-lived; all request data needs server-side validation; and protected endpoints need role and ownership checks. Location and image URLs can reveal private information, so access and precision should be limited to what each workflow requires.

## Later phases

Add dated entries as each feature is implemented and manually verified. Include key functions, middleware, hooks, database operations, security decisions, and a short description of how to exercise the feature.

## Phase 2: Landing page and shared frontend layout

### Vite and React entry point

Vite serves the React application during development and creates the frontend production bundle. `src/main.jsx` is the entry point: it mounts the root component and wraps the app in `BrowserRouter` so page navigation can use the browser history API.

### Shared layout and nested routes

`SiteLayout` owns site-wide header/footer and renders the currently matched route through React Router's `Outlet`. This keeps shared chrome in one place. `App` defines the home route and a simple not-found/coming-soon fallback; the other requested pages are intentionally deferred.

### Reusable components and props

`Container`, `Button`, and `SectionHeading` accept props to reuse consistent width, action styling, and heading hierarchy. `Button` chooses between React Router's `Link`, an anchor, or a native button depending on the destination/action supplied. This keeps navigation semantics appropriate without repeating class lists.

### Lists, keys, and component composition

Landing sections are composed from small components such as `ProcessCard`. Repeated categories, steps, and highlights are stored as arrays and rendered with `.map()`. A stable `key` (category name or step number) lets React identify each list item when rendering updates.

### State and events for the mobile menu

`SiteHeader` uses `useState(false)` to track whether the mobile menu is open. Clicking the menu button toggles that state; links close the menu after selection. The desktop navigation is shown with responsive Tailwind classes, while the compact menu appears on small screens.

### Utility CSS and accessible motion

Tailwind utility classes provide responsive spacing and layout at the point of use. Shared button and eyebrow styles are defined once in the CSS component layer. The decorative hero float is disabled for people who prefer reduced motion, and icon-only menu controls have accessible labels and an expanded-state attribute.

### How to explore this phase

Run `npm install` and `npm run dev` from the repository root. Resize the browser to check desktop/mobile navigation, use its section links, and keyboard-navigate the page to inspect focus outlines. At this stage all copy and metrics are illustrative and no forms submit data.

## Phase 4: Backend initialization

### How Express handles a request

Express creates an application that receives an HTTP request, runs it through middleware in registration order, matches a route, and sends a response. `app.js` configures the app; `server.js` starts listening on the configured port.

### Middleware

Middleware is a function that can read or modify the request/response, end the response, or call `next()` to pass control onward. JSON parsing, CORS, not-found handling, and centralized error handling are middleware. Error middleware has four parameters `(error, req, res, next)` and is registered after routes so errors reach one consistent response path.

### MongoDB connection

Mongoose uses the connection URI from environment configuration to open a connection to MongoDB. The health service reads Mongoose's connection state so readiness reports whether the database is connected. Keeping the URI in `.env` avoids committing credentials or environment-specific settings.

### MVC and route/controller flow

MVC separates concerns: routes map HTTP paths to controller functions, controllers shape request/response behavior, and models (added with future features) describe stored data. Services can contain reusable operations such as health-state aggregation. This project keeps those pieces in distinct folders so feature logic remains organized as it grows.

### Current API check

From `backend/`, run `npm run dev`. Request `GET http://localhost:5000/api/health`; a `200` response means the API is running and MongoDB is connected, while `503` reports the API is up but MongoDB is not ready. No authentication or marketplace business endpoints are included in this phase.

## Phase 5: Authentication and role-based authorization

### Separate account models

`User.js` defines one collection with controlled `customer`, `dealer`, and `admin` roles. Registration routes assign customer/dealer roles on the server and validation rejects an incoming role. There is no public admin registration; a trusted CLI script provisions authorized admins. Passwords are bcrypt-hashed in an async `pre('save')` hook, and JSON serialization strips the hash and token version.

### Validation and MVC flow

`validation/authValidation.js` holds Joi schemas. `middleware/validate.js` checks request bodies before controllers run and forwards a 400 `AppError` on invalid input. Auth routes connect those validators and controllers. Controllers keep HTTP response formatting small and delegate registration/login operations to `services/authService.js`.

### Password hashing and JWTs

The service compares submitted passwords with bcrypt hashes; it never stores plaintext credentials. JWTs are signed with `JWT_SECRET` and include an account subject and token version, but do not carry a trusted role claim. The secret is supplied through the existing env config and must be a private random value in `backend/.env`.

### Authentication and role middleware

`authenticate.js` reads a Bearer token, verifies its signature and expiry, then loads the account by token subject. The role is derived from MongoDB, never the frontend. `authorizeRoles.js` checks that stored role before the protected handler runs. This separates identity verification (who signed in?) from access control (which account type may use this route?).

### Endpoints and safe responses

Customer and dealer registration use separate endpoints; login accepts only email and password and derives the role from the stored account. Generic `/api/auth/me` and role-specific customer, dealer, and admin `/me` endpoints demonstrate protected access. Logout increments a stored `tokenVersion` so issued JWTs are rejected after logout. This stateless-token design provides revocation by checking the account record on protected requests.

### Admin provisioning and logout

There is intentionally no public admin registration endpoint. `scripts/createAdmin.js` creates an authorized administrator from trusted process environment values. Logout increments `tokenVersion`; middleware compares this value with the token's version so old tokens are rejected. Bearer tokens are suitable for the current SPA/API split when held in memory and sent over HTTPS in deployment; avoid persistent browser storage for access tokens.

### Verification performed

Integration checks against local MongoDB created temporary customer, dealer, and admin accounts, checked bcrypt hashes and password-free responses, tested role-derived logins and protected routes, verified role mismatches return 403, checked invalid input returns 400, and confirmed logout revokes a token. Temporary records were deleted. The Postman collection is provided for repeatable manual testing; the Postman desktop command was not available in this environment, so the checks were run with native HTTP requests.

## Phase 6: Frontend authentication and authorization

### Authentication context and custom hook

`AuthProvider` stores the authenticated account and access token in React state. `useAuth()` lets pages and layouts share that state and call login, registration, and logout without passing props through every component. The token also lives in a small in-memory API-client variable so Axios can attach it to requests. Refreshing the page clears both; there is intentionally no browser storage or invented refresh-token flow.

### Central API client

`src/api/apiClient.js` creates one Axios instance with the API base URL from `VITE_API_BASE_URL`. Its request interceptor adds the Bearer token, and its response interceptor clears in-memory auth after HTTP 401. A 403 does not sign the user out: it means the server recognized the account but denied that operation. `getApiErrorMessage()` provides a user-facing fallback when the server or network does not return a usable message.

### Role-safe registration and login

The login form sends only email and password; it does not ask the frontend to choose a role. The backend derives the role from the database and returns an account and token. Customer registration sends name, email, and password. Dealer registration additionally sends the business name and phone fields required by the existing backend, and maps the contact full name to `contactName`. Neither form sends a role. There is no public admin registration; administrators use the shared login page.

### Route guards and navigation

`ProtectedRoute` redirects signed-out visitors to login and remembers their requested path. `RoleBasedRoute` compares that path with the authenticated account's backend-provided role and sends a mismatched role to its own dashboard. `PublicRoute` redirects already-signed-in users away from login and registration. These client-side guards improve navigation; backend authentication and authorization middleware remain the security boundary.

### Sign out and token revocation

Dashboard navigation calls the existing `POST /api/auth/logout` endpoint. The backend revokes the token; the context clears its token and account in a `finally` block so the UI signs out even when the network request fails. The bearer token is held only in JavaScript memory, never localStorage or sessionStorage.

### How to explore this phase

Start MongoDB and the backend, then start the frontend from the repository root with `npm run dev`. Use `/register/customer` or `/register/dealer` to create a test account, then sign out and use `/login`. Check that each role reaches only its matching dashboard, try opening another role's URL, and sign out to observe token revocation. Refreshing a dashboard returns to login because the token is memory-only. Dashboard data is still illustrative; no marketplace APIs were added in this phase.

## Scrap listing management

### Mongoose listing schema and ownership

`models/Scrap.js` stores each scrap listing with a `customer` ObjectId reference, material and pickup details, embedded image metadata, status, and Mongoose timestamps. The owner reference keeps listings associated with the signed-in customer. Every read/update/delete query includes both the listing ID and authenticated customer ID, so knowing another listing's ID does not grant access.

### Multipart validation with Multer and Joi

Multer is route middleware for `multipart/form-data`. It stores file buffers in memory so the backend can stream them directly to Cloudinary without writing temporary files to disk. It limits a request to 5 images, each at most 5 MB, and allows JPEG, PNG, and WebP. The upload middleware checks both declared MIME type and image file signatures. Once Multer has populated `req.body`, Joi validates the listing fields before the controller calls the service.

### Cloudinary image flow

The browser builds a `FormData` request containing listing fields and image files. Axios attaches the in-memory JWT. Express authenticates and checks the customer role, Multer validates files, then Joi validates the text fields. The Cloudinary service streams each buffer with the server-side SDK credentials. Only the resulting secure URL and Cloudinary public ID are saved on the Mongoose listing. The public ID is required to replace or remove the remote image later. Cloudinary secrets live only in `backend/.env`; with no configured credentials, a text-only listing can still be created and an image upload returns HTTP 503.

### CRUD, filters, and pagination

The service layer owns create/list/get/update/delete operations. The list query scopes to the customer and applies validated filters, sorting, `skip`, and `limit`; the response includes total count and page information. Status starts as `active`; customers can switch it to `paused`, `active`, or `cancelled`. Deleting a listing also attempts to remove its stored Cloudinary images. Since MongoDB and Cloudinary are separate systems, image cleanup after a database write is best-effort and logs failures for follow-up.

### How to test

Configure and run MongoDB and the backend. Sign in as a customer in the frontend, create a listing, and check it on `/customer/listings`; try filters, editing, status changes, and deletion. For API checks, use the authenticated `POST`, `GET`, `PATCH`, and `DELETE /api/scraps` routes documented in README. Use a second customer's token to verify ownership isolation. Real image storage additionally requires Cloudinary credentials; without them, verify that uploads fail safely and text-only CRUD remains available.

## Phase 7: marketplace and quotations

`Quotation` references the existing `Scrap` listing plus its customer and dealer `User` documents using ObjectIds. These references avoid copying listing/customer profile data into every offer. Populate selected fields when returning a quotation so the UI can show the dealer and listing. An index permits only one active quotation per dealer/listing pair; withdrawing or rejecting an offer permits another submission.

Dealers browse active listings with validated category, weight, city, and locality filters. The backend calculates total offer as `pricePerKg * listing.weightKg`. Only the customer who owns a listing can view or decide its quotations, and only the submitting dealer can withdraw their own active offer. Accepting a quotation closes competing active offers and marks the listing completed. `Notification` stores in-app events for quotation submission and decisions; external delivery channels are not configured.

### How to test

The Phase 7 workflow was exercised against the local API with temporary customer/dealer accounts and a disposable listing. Registration returned 201 for both roles, marketplace browse 200, quotation submission 201, duplicate active submission 409, customer quotation view 200, acceptance 200, and an unauthorized dealer-only action by the customer 403. MongoDB checks confirmed the listing became completed and a customer notification was stored. Temporary test users and listing records were removed afterward.

## Phase 8 integration verification

The pickup status sequence is derived from `services/pickupService.js`: `requested → confirmed → assigned → pickup scheduled → collected → completed`. Customer cancellation is allowed from requested, confirmed, assigned, or pickup scheduled, and rejected after collection. Dealer status updates are scoped to the assigned dealer; pickup list and transaction history are scoped to the authenticated role/account.

Executed against the local Express API and MongoDB with disposable accounts/listing, then removed those records: account registrations 201; listing and quote 201; quote acceptance 200; pickup request 201; duplicate pickup 409; confirmed/assigned/pickup scheduled 200; incorrect OTP 400; zero/negative/missing weight 400; collected 200; cancellation after collection 409; completed 200; duplicate completion 409; customer/dealer transaction history 200 each. MongoDB showed a hashed OTP, six audit events, transaction references matching the test records, and amount 160 for 8 kg × ₹20/kg.

The initial audit found the OTP was included in responses for every environment. It is now included only outside production; production code is never returned. The completion code was subsequently changed to use `mongoose.startSession()` and `session.withTransaction()` for both transaction insertion and pickup completion/history update, with no fallback.

## Phase 8 final reliability pass (latest)

Project path verified: `C:\Users\HP\OneDrive\Desktop\New folder\ScrapConnect`. The backend `.env` URI explicitly includes `replicaSet=scrapconnect-rs`; verification returned `ReplicaSetWithPrimary` and `RSPrimary`. Completion uses a session transaction without fallback.

Live MongoDB inspection confirmed unique indexes exist for `Pickup.listing`, `Pickup.quotation`, and `Transaction.pickup`. Direct duplicate insertion tests were not run. Frontend search found sample pickup views but no pickup API calls; frontend integration remains unavailable.

| ID | Test | Outcome |
| --- | --- | --- |
| F8-01 | Updated completion transaction succeeds | Pass: commit produced completed pickup and ₹160 transaction; dealer actor recorded |
| F8-02 | Injected pickup-save failure rolls back transaction insert | Pass: transaction absent and pickup remained collected with unchanged history |
| F8-03 | Concurrent completion yields one transaction | Pass: one fulfilled request, one 409, one transaction, one completion event |
| F8-04 | Unauthenticated, wrong-role, cross-account authorization | Not run in this pass |
| F8-05 | Cancellation at every allowed status and after collection/completion | Not run in this pass |
| F8-06 | Required unique indexes exist | Pass: live index list inspected |
| F8-07 | Direct duplicate enforcement and API duplicate mapping | Not run |
| F8-08 | Frontend pickup integration | Implemented pickup list/schedule/cancel/dealer status page using existing apiClient; production OTP delivery remains unavailable |

Frontend `npm run build` passed after integration. Authorization/cancellation matrix and direct duplicate insert/API duplicate-key tests remain unexecuted.

Phase 8 remains incomplete until authorization, cancellation matrix, and duplicate-index/API tests pass, and production OTP delivery is implemented.

### Latest results update

Replica set verified through the app connection as `ReplicaSetWithPrimary` with `scrapconnect-rs`; URI includes the `replicaSet` option. Transaction commit passed (completed status plus ₹160 record), injected pickup-save failure rolled back the transaction insert, and concurrent completion produced one success/one 409 with one transaction and one completed history event.

API authorization passed: unauthenticated 401; role mismatch 403; cross-account cancel/update 404; pickup list results were scoped. Cancellation passed (200) from requested, confirmed, assigned, and pickup scheduled; collected and completed returned 409. Live unique indexes exist; duplicate direct inserts into Pickup and Transaction returned 11000. Duplicate pickup API request returned 409. The duplicate-key error message was misleadingly email-specific and is now generic unless the violated key is actually email.

Customer/dealer pickup workspace is connected through the existing API client and the frontend production build passed. Production OTP delivery remains unimplemented; recommended design is verified-customer email via a configured provider, hashed OTP with expiry, attempt/resend limits, and no production response or log disclosure. Browser interaction tests were not run.
