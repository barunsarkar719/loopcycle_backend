# LoopCycle Codebase Analysis

## 1. Application Overview

LoopCycle is a campus/community circular-economy marketplace built with **Django 6.1.1 + Django REST Framework** on the backend and a **vanilla HTML/CSS/JavaScript** single-page frontend.

It enables users to:
- **Sell, rent, or barter** second-hand items (books, electronics, furniture, vehicles).
- **Authenticate** via Google OAuth (One-Tap / Sign-In button) or email-based login/signup.
- **Transact safely** using a simulated escrow flow (payment held in escrow until buyer confirms receipt, or frozen via dispute).
- **Negotiate barters** through structured barter offers (create, accept, reject).
- **Message** sellers/buyers per listing.
- **Locate e-waste collection centers** for broken/unrepairable items (aligned with SDG 12).

---

## 2. Major Modules and Folders

```
loopcycle_backend/
├── loopcycle/          # Django project configuration (settings, root URLs, WSGI/ASGI)
├── users/              # Custom User model & authentication verification API
├── listings/           # Marketplace listings, barter offers, and e-waste centers API
├── transactions/       # Escrow transactions, disputes, and Razorpay webhook API
├── messaging/          # Listing-scoped buyer/seller messaging API
├── frontend/           # Static HTML/CSS/JS frontend & image assets
├── build.sh            # Render/production build & seed script
├── manage.py           # Django CLI entrypoint
├── requirements.txt    # Python dependencies
└── seed_data.py        # Database seeding script (4 demo users + 4 demo listings)
```

---

## 3. Purpose of Each Folder

| Folder | Purpose |
| :--- | :--- |
| `loopcycle/` | Core Django project package: `settings.py`, `urls.py`, `wsgi.py`, `asgi.py`. |
| `users/` | Custom `User` model (`AbstractBaseUser` + `PermissionsMixin`), `UserManager`, `UserSerializer`, and `/api/auth/verify/` endpoint. |
| `listings/` | `Listing` and `BarterOffer` models, serializers, CRUD/filter views, and static `EWasteCollectionCentersView`. |
| `transactions/` | `Transaction` (escrow) and `Dispute` models, escrow initiation/confirmation/dispute endpoints, and `RazorpayWebhookView`. |
| `messaging/` | `Message` model and endpoints to send messages and fetch a listing's message thread. |
| `frontend/` | Single-page UI (`index.html`), client logic (`script.js`), static images (`img1.jpg`–`img6.jpg`), and an older HTML snapshot (`LoopCycle_01.01.30_.html`). |

---

## 4. Django Apps

Configured in `loopcycle/settings.py` (`INSTALLED_APPS`):
1. **`users`** — User identity, trust score, device fingerprinting, and auth verification.
2. **`listings`** — Marketplace items, barter offers, and e-waste collection centers.
3. **`transactions`** — Escrow payment lifecycle, disputes, and Razorpay webhook handling.
4. **`messaging`** — Per-listing buyer-seller chat messages.

Third-party Django apps:
- `rest_framework` (Django REST Framework 3.18.1)
- `corsheaders` (django-cors-headers 4.9.0)

---

## 5. Database Models and Relationships

All models use `UUIDField` primary keys.

### `users.User` (Custom `AUTH_USER_MODEL`)
- Fields: `id` (UUID), `firebase_uid` (unique), `name`, `email` (unique, `USERNAME_FIELD`), `phone` (nullable, unique), `trust_score` (int, default 0), `device_fingerprint_id` (nullable), `is_verified` (bool), `is_active`, `is_staff`, `created_at`.

### `listings.Listing`
- **Relationships**: `seller` → `ForeignKey(User, related_name='listings', on_delete=CASCADE)`
- Fields: `id`, `title`, `description`, `category` (`books`, `electronics`, `furniture`, `vehicles`), `transaction_type` (`sell`, `rent`, `barter`), `price` (nullable Decimal), `condition` (`working`, `broken`), `photo_urls` (JSONField list), `status` (`active`, `sold`, `rented`, `removed`), `created_at`.

### `listings.BarterOffer`
- **Relationships**:
  - `listing` → `ForeignKey(Listing, related_name='barter_offers', on_delete=CASCADE)`
  - `offering_user` → `ForeignKey(User, related_name='submitted_barters', on_delete=CASCADE)`
- Fields: `id`, `offered_item_description`, `status` (`pending`, `accepted`, `rejected`), `created_at`.

### `transactions.Transaction`
- **Relationships**:
  - `listing` → `ForeignKey(Listing, related_name='transactions', on_delete=CASCADE)`
  - `buyer` → `ForeignKey(User, related_name='purchases', on_delete=CASCADE)`
  - `seller` → `ForeignKey(User, related_name='sales', on_delete=CASCADE)`
- Fields: `id`, `amount`, `payment_status` (`held`, `released`, `refunded`), `escrow_reference_id`, `created_at`.

### `transactions.Dispute`
- **Relationships**:
  - `transaction` → `ForeignKey(Transaction, related_name='disputes', on_delete=CASCADE)`
  - `raised_by` → `ForeignKey(User, on_delete=CASCADE)`
- Fields: `id`, `reason`, `evidence` (JSONField list), `status` (`open`, `resolved`), `resolved_at`, `created_at`.

### `messaging.Message`
- **Relationships**:
  - `sender` → `ForeignKey(User, related_name='sent_messages', on_delete=CASCADE)`
  - `receiver` → `ForeignKey(User, related_name='received_messages', on_delete=CASCADE)`
  - `listing` → `ForeignKey(Listing, related_name='messages', on_delete=CASCADE)`
- Fields: `id`, `content`, `timestamp` (ordered ascending by `timestamp`).

---

## 6. Authentication and User Management Flow

- **No traditional password/session/JWT auth**: All API endpoints are currently unauthenticated (`AllowAny` default in DRF; no `permission_classes` or `authentication_classes` configured).
- **Frontend**:
  1. **Google OAuth**: Uses Google Identity Services (`google.accounts.id`) with a hardcoded public client ID. Decodes the Google JWT payload client-side and sends `firebase_uid: "google_" + sub`, `email`, `name`, and `device_fingerprint_id: "google_verified_device"` to `POST /api/auth/verify/`.
  2. **Email Login/Signup Fallback**: Forms in `authModal` send `email`, `name`, and optional `firebase_uid` to `POST /api/auth/verify/`.
  3. **Session Persistence**: Stores the returned `user` JSON object in `localStorage` under `loopcycleUser` and `loopcycleLoggedIn`.
- **Backend (`VerifyAuthView`)**:
  1. Optional reCAPTCHA v3 check (`verify_recaptcha`) if `recaptcha_token` is provided (skips if `RECAPTCHA_SECRET_KEY` is `'dummy_recaptcha_key'`).
  2. Device fingerprint ban check: blocks if any inactive user (`is_active=False`) shares the `device_fingerprint_id`.
  3. Looks up `User` by `email` (case-insensitive) to avoid duplicate-key errors; creates a new `User` if not found, or updates `firebase_uid` / `name` / `device_fingerprint_id` if found.

---

## 7. APIs / Endpoints and Their Purpose

All API routes are prefixed with `/api/` in `loopcycle/urls.py`.

| Method | Endpoint | View | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/verify/` | `VerifyAuthView` | Register or log in a user by email/Google UID; optional reCAPTCHA & device ban check. |
| `GET` | `/api/listings/` | `ListingListCreateView` | List active listings; supports `?category=` and `?transaction_type=` filters. |
| `POST` | `/api/listings/` | `ListingListCreateView` | Create a new listing (sanitizes `condition`, validates `price` for sell/rent). |
| `GET` | `/api/listings/<uuid:pk>/` | `ListingDetailView` | Retrieve a single listing. |
| `PATCH` | `/api/listings/<uuid:pk>/` | `ListingDetailView` | Update a listing. |
| `DELETE` | `/api/listings/<uuid:pk>/` | `ListingDetailView` | Delete a listing. |
| `POST` | `/api/barter-offers/` | `BarterOfferCreateView` | Submit a barter offer on a listing. |
| `PATCH` | `/api/barter-offers/<uuid:pk>/` | `BarterOfferUpdateView` | Accept or reject a barter offer (`accepted` marks the listing `sold`). |
| `GET` | `/api/e-waste-centers/` | `EWasteCollectionCentersView` | Return hardcoded e-waste collection centers; supports `?city=` filter. |
| `POST` | `/api/transactions/` | `InitiateTransactionView` | Create an escrow `Transaction` (`held`) and mark listing `sold` or `rented`. |
| `POST` | `/api/transactions/<uuid:pk>/confirm/` | `ConfirmReceiptView` | Release escrow funds (`released`) if no open dispute; awards seller `+10` `trust_score`. |
| `POST` | `/api/transactions/<uuid:pk>/dispute/` | `RaiseDisputeView` | Open a `Dispute` on a transaction, freezing payout. |
| `POST` | `/api/webhooks/razorpay/` | `RazorpayWebhookView` | Verify `X-Razorpay-Signature` (when secret is set) and handle `payment.captured` events. |
| `POST` | `/api/messages/` | `SendMessageView` | Send a message between buyer and seller on a listing. |
| `GET` | `/api/messages/<uuid:listing_id>/` | `ListingMessageThreadView` | Fetch all messages for a listing ordered by `timestamp`. |

---

## 8. Frontend Structure and Routing

- **Single-Page Architecture**: `loopcycle/urls.py` serves `frontend/index.html` at `/` via Django's `TemplateView`, and serves static assets from `frontend/` at `/`.
- **No client-side router**: Navigation uses anchor links (`#listings`, etc.) and modal dialogs (`authModal`, `listingModal`, `actionModal`, `profileModal`).
- **`frontend/script.js` (710 lines)**:
  - Auth & session helpers (`handleGoogleCredentialResponse`, `signupUser`, `loginUser`, `logoutUser`, `getUser`, `updateNav`).
  - Listings & filtering (`fetchListingsFromBackend`, `renderListings`, `renderListingsUI`, `makeListingCard`, `category`, `searchItem`).
  - Listing creation & Cloudinary upload (`openListing`, `closeListing`, `previewListingPhoto`, `uploadPhotoToCloudinary`, `saveListing`).
  - Listing detail, contact, & escrow purchase (`viewListing`, `contactListing`, `confirmEscrowPurchase`).
  - Profile modal (`openProfile`, `closeProfile`).

---

## 9. Frontend–Backend Communication

- `API_BASE_URL` is dynamically set to `window.location.origin + "/api"`.
- Uses browser `fetch()` with `Content-Type: application/json` (no auth headers or CSRF tokens).
- **Connected endpoints**:
  - `POST /api/auth/verify/`
  - `GET /api/listings/`
  - `POST /api/listings/`
  - `POST /api/transactions/`
- **External service**: Uploads listing photos directly from the browser to Cloudinary (`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload` using `"demo"` / `"docs_upload_example_preset"`).
- **Backend endpoints NOT wired to `script.js`**:
  - `BarterOfferCreateView` / `BarterOfferUpdateView`
  - `EWasteCollectionCentersView`
  - `ConfirmReceiptView` / `RaiseDisputeView`
  - `SendMessageView` / `ListingMessageThreadView`

---

## 10. Deployment Configuration and Environment Variables

- **Hosting target**: Render + Local Dev (configured in `loopcycle/settings.py` and `build.sh`).
- **Build (`build.sh`)**: Installs `requirements.txt`, runs `collectstatic --no-input`, `migrate`, and `python seed_data.py`.
- **Static files**: `WhiteNoiseMiddleware` with `CompressedManifestStaticFilesStorage`, `STATIC_ROOT = BASE_DIR / 'staticfiles'`, `STATICFILES_DIRS = [BASE_DIR / 'frontend']`.
- **WSGI**: `gunicorn` is in `requirements.txt`; `WSGI_APPLICATION = 'loopcycle.wsgi.application'`.
- **Environment variables** (all have insecure/dev fallbacks in `settings.py`):
  - `SECRET_KEY`
  - `DEBUG` (defaults to `'True'`)
  - `DATABASE_URL` (via `dj_database_url`; defaults to local `db.sqlite3`)
  - `RECAPTCHA_SECRET_KEY` (defaults to `'dummy_recaptcha_key'`)
  - `RAZORPAY_KEY_ID` (defaults to `'rzp_test_dummy'`)
  - `RAZORPAY_KEY_SECRET` (defaults to `'test_secret_key'`)

---

## 11. Implemented Features

- Custom UUID-based `User` model with `trust_score`, `firebase_uid`, and `device_fingerprint_id`.
- Google OAuth + email login/signup verification endpoint with reCAPTCHA & device ban checks.
- Marketplace listings CRUD with category/transaction-type filtering and condition sanitization.
- Barter offer creation and accept/reject workflow (auto-marks listing `sold` on accept).
- Simulated escrow transaction lifecycle (`held` → `released` with `+10` seller trust score) and dispute creation.
- Razorpay webhook signature verification and `payment.captured` handler.
- Listing-scoped messaging endpoints.
- Hardcoded e-waste collection center directory with city filtering.
- Responsive single-page frontend with Cloudinary image upload, search, category filtering, and escrow checkout modal.
- Demo data seeding script (`seed_data.py`).

---

## 12. Redundant, Unused, or Potentially Removable Components

1. **`frontend/LoopCycle_01.01.30_.html`**: Appears to be an older/backup HTML snapshot; not referenced by `loopcycle/urls.py` or `script.js`.
2. **Unused/empty test & admin files**: `tests.py` and `admin.py` across `users/`, `listings/`, `transactions/`, and `messaging/` (standard Django stubs if uncustomized).
3. **Unwired backend endpoints**: Barter offers, messaging, e-waste centers, transaction confirm/dispute, and Razorpay webhook are implemented in Django but not called by `frontend/script.js`.
4. **Hardcoded demo/test credentials**:
   - `CLOUDINARY_CLOUD_NAME = "demo"` in `frontend/script.js`.
   - Google OAuth `client_id` in `frontend/script.js`.
   - `ALLOWED_HOSTS = ['*']` and `CORS_ALLOW_ALL_ORIGINS = True` in `loopcycle/settings.py`.
5. **Dual static serving**: `loopcycle/urls.py` has `static('/', document_root=settings.BASE_DIR / 'frontend')` alongside WhiteNoise `STATICFILES_DIRS`.

---

## 13. Dependencies Between Modules

```
users (User model & UserSerializer)
  ├── listings (Listing.seller, BarterOffer.offering_user, ListingSerializer, BarterOfferSerializer)
  ├── transactions (Transaction.buyer/seller, Dispute.raised_by, TransactionSerializer, DisputeSerializer)
  └── messaging (Message.sender/receiver, MessageSerializer)

listings (Listing model & ListingSerializer)
  ├── transactions (Transaction.listing, TransactionSerializer)
  └── messaging (Message.listing)
```

- `users` is the foundational dependency (no internal app imports).
- `listings` depends on `users`.
- `transactions` and `messaging` both depend on `users` and `listings`.

---

## 14. What Can Be Safely Reused for LoopCycle 2.0

- **Database Schema & Models**: `User`, `Listing`, `BarterOffer`, `Transaction`, `Dispute`, and `Message` models are clean, UUID-keyed, and well-structured for a circular-economy marketplace.
- **DRF Serializers & Core Business Logic**: `ListingSerializer` (condition normalization, barter price clearing), `BarterOfferUpdateView` (auto-closing listing on accept), `ConfirmReceiptView` (escrow release + trust score increment), and `RazorpayWebhookView` (HMAC SHA-256 signature verification).
- **Deployment Setup**: `dj-database-url` + WhiteNoise + `build.sh` pattern for Render/PostgreSQL.
- **What Should Be Replaced/Upgraded in 2.0**:
  - Add real authentication & permissions (e.g., JWT / Firebase Admin SDK token verification + DRF `IsAuthenticated` / object-level permissions) instead of trusting client-supplied `buyer_id`/`seller` IDs.
  - Replace hardcoded `EWasteCollectionCentersView` list with a database model or external API.
  - Wire up or replace the vanilla `frontend/` with a structured frontend framework if needed, and move secrets/client IDs to environment config.
