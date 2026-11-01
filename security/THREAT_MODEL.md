# EduCycle Backend Threat Model

## System and Assets

EduCycle is a React/Vite client backed by a FastAPI application, PostgreSQL via SQLAlchemy, Cloudinary image storage, and SMTP email. The backend serves student marketplace listings, carts, support requests, and administrator operations.

Assets include account credentials and password hashes, access-token signing material, session cookies, email and verification codes, student contact details, college affiliations, listing and image data, cart contents, support-ticket contents, moderation state, and database/Cloudinary/SMTP credentials.

## Trust Boundaries

- Internet client to Cloud Run/ASGI HTTP boundary.
- Browser origin to credentialed API requests.
- JWT presented as a Bearer token or HttpOnly cookie to the auth dependency.
- Student identity/college to owner- and college-scoped data operations.
- Admin identity to privileged moderation and account operations.
- FastAPI process to PostgreSQL, SMTP, and Cloudinary.
- GitHub Actions workload identity to Google Cloud deployment resources.

## Authentication and Authorization

The application signs JWT access tokens with the configured key and algorithm. Tokens carry subject, issue/expiry time, type, and token version. `get_current_user` verifies signature and required claims, resolves the user, checks token version and active status, and constructs a profile. Bearer credentials take precedence over the `educycle_access_token` cookie. Admin operations use `require_admin`; student support and listing creation impose student-role checks. Listing mutations compare the authenticated seller ID with listing ownership. Cart and support-ticket operations derive owner IDs from the authenticated profile.

Browser cookies are HttpOnly, path `/`, and use Secure/SameSite settings derived from request scheme or `COOKIE_SECURE`. Credentialed CORS uses configured origins. Middleware rejects unsafe requests with an untrusted Origin and rejects origin-less unsafe requests when the auth cookie is present. This is the observed CSRF defense; production origin/proxy settings still require operational verification.

## Entry Points and Attack Surfaces

- Public: registration and OTP issuance/verification, password-reset OTP and confirmation, login/logout, colleges/categories reference reads, and `/listing-test`.
- Authenticated: profile read/update, listing search/detail/create/update/remove/sold transitions, cart operations, student support-ticket operations.
- Admin-only: dashboards, user status changes, reports/support ticket access and updates, listings moderation, and college/category management.
- File upload: multipart listing images sent to Cloudinary.
- External integrations: SMTP sends and Cloudinary upload/delete calls.
- Deployment: container build and Cloud Run deploy workflow using GitHub OIDC.

## Attacker Capabilities and Abuse Scenarios

Assume an unauthenticated remote client can send arbitrary HTTP requests and malformed or oversized data; an authenticated student can manipulate IDs and request fields; a compromised student account can access that user's legitimate privileges; and an authorized admin can make privileged changes. Do not assume the client UI, MIME headers, or user-supplied IDs are trustworthy.

Relevant scenarios include password guessing against Argon2 login, OTP guessing/resend abuse, cross-user IDOR attempts, student-to-admin privilege escalation, cross-college listing access, upload resource exhaustion, replay of stale access tokens after account changes, support-ticket spam, and deployment credential/supply-chain compromise.

## Controls Observed

- JWT signature, expiry, type, and token-version validation; active-account check.
- Admin and student role dependencies.
- Explicit owner and college checks in reviewed listing/cart/support service paths.
- Pydantic field constraints and response schemas.
- OTP expiry, one-time use, HMAC storage, attempt cap, and resend cooldown in reviewed OTP services.
- Argon2 password hashing through pwdlib.
- Explicit credentialed CORS origins and unsafe-request origin guard.
- Image count and byte-count checks; Pillow-decoded format validation, full image decoding, EXIF orientation normalization, and alpha-preserving re-encoding; Cloudinary allowed-format configuration.
- Pre-parser listing request body cap, Pillow signature/decoder validation, and pixel-count ceiling.
- Shared PostgreSQL fixed-window throttles for login, verification/reset OTPs, support-ticket creation, and listing creation. Identifiers are HMACed; source-IP throttling is not enabled in application code because trusted proxy attribution is not configured here.
- SQLAlchemy parameterized expression construction in reviewed paths.
- Non-root container user and disabled-by-default API docs.

## Findings and Residual Risks

Fixed in this audit: admin account-status transitions now bump `token_version`; auth verification now requires the token-version claim; account/user rate limits use shared PostgreSQL state; listing-create requests are bounded before multipart parsing and decoded image data is validated. The security suite passed against disposable PostgreSQL.

Open: apply the additive rate-limit table migration before deploying the code; configure a trusted ingress/load balancer and Cloud Armor source-IP policy after verifying the Cloud Run topology; algorithm configuration should be constrained to an approved fixed algorithm; production Cloud Run IAM, ingress, network, proxy, secrets, and policy remain unverified. CI has been wired but has not yet run on GitHub. Full dynamic endpoint testing remains outstanding.