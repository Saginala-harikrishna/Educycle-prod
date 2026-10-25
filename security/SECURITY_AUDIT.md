# EduCycle Backend Security Audit

## Status and Scope

This document records an initial source-level audit of the local repository as of 2026-10-25. It is not a penetration test of a deployed service and does not certify the application as secure. Worktree changes that predated this audit were preserved.

Reviewed the FastAPI app and middleware, all registered routers, auth dependencies and token helpers, auth/OTP services, listing and cart services, user/listing/ticket models and schemas, Cloudinary and SMTP integration, database session/configuration/init code, `pyproject.toml`, `uv.lock`, `Dockerfile`, `.gitignore`, and the Cloud Run deploy workflow. The repository has eight registered API routers plus static mounting. ORM access reviewed uses SQLAlchemy expressions; no unsafe raw user-built SQL, shell execution, or arbitrary remote URL fetch was found in the searched backend modules.

Runtime Cloud Run/IAM/ingress settings, production databases, secret values, deployed behavior, full dependency advisory databases, and concurrent multi-instance behavior were not inspected. No production requests or data were used.

## Architecture and Route Inventory

Authentication uses a signed JWT accepted as an Authorization Bearer token or the `educycle_access_token` cookie. `get_current_user` validates signature, expiry, subject, issue time, token type, token version, user existence, and active status. `require_admin` enforces the admin role. Mutations with an untrusted Origin are rejected; origin-less mutations carrying the auth cookie are rejected. CORS allows configured origins with credentials.

- `/auth`: registration, registration OTP send/verify, password-reset OTP send/confirm, login, logout; `/me` read and `/me` Telegram username update require authentication.
- `/listings`: authenticated list/detail/my/sold reads; create is student-only; mark-sold, update, and delete use the authenticated seller ID and service ownership checks.
- `/cart`: authenticated read, add, remove, and clear; cart rows are scoped to the authenticated user and listing eligibility is college-checked.
- `/support/tickets`: student-only create/list/detail; reads and ownership derive from the authenticated user.
- `/admin`: admin-only profile/dashboard, user/report/ticket/listing management, college/category management, and ticket status/priority operations.
- `/categories/`, `/colleges/`: public reference data.
- `/listing-test`: public template route; the referenced `templates/create_listing.html` was absent from the inspected tree and is likely to fail when requested.

Listing creation accepts at most three images in service logic and caps each file at 5 MiB after reading it. Files are passed to Cloudinary with allowed image formats; application-side signature verification and a total multipart request cap were not demonstrated.

## Findings

### SEC-001: Account status transitions did not revoke existing access tokens

- **Severity:** Medium; **confidence:** High; **status:** Fixed.
- **Affected code:** `routers/admin.py`, `update_user_status`; `core/dependencies.py`, `get_current_user`.
- **Category:** Authentication/session lifecycle.
- **Root cause and scenario:** Authentication rejects a token while its user is suspended/deactivated, but the admin status endpoint previously changed only `status`. A previously issued token could work again if the account was reactivated before that token expired. This requires an admin to perform the status transition, but can undermine intended session revocation after a compromise or suspension.
- **Fix:** Increment `token_version` whenever the account status changes. Existing tokens then fail the normal version comparison after reactivation. Reapplying the same status does not increment it.
- **Regression evidence:** `tests/test_security_auth.py` verifies status changes increment the version and unchanged status does not. Both pass under `python -m unittest discover -s tests -v`.
- **Residual risk:** Other account-security changes must also increment `token_version` where session revocation is intended. Password reset already does so.

### SEC-002: Access tokens could omit the token-version claim

- **Severity:** Low; **confidence:** High; **status:** Fixed.
- **Affected code:** `core/dependencies.py`, `get_current_user`.
- **Category:** JWT claim validation.
- **Root cause and scenario:** The verifier defaulted a missing `ver` claim to zero. Tokens signed by the configured key with the required access claims but no version could authenticate users whose database version was zero. The claim is part of this application's revocation contract and should not be optional.
- **Fix:** Require `ver` during decode and compare the exact claim to the database version.
- **Regression evidence:** The new test creates an otherwise valid token without `ver` and verifies it receives 401 before querying for the user. The test passes.
- **Residual risk:** The configured signing algorithm remains environment-selected. Production configuration must restrict it to an explicitly approved algorithm and keep the signing key strong and secret.

### SEC-003: No distributed application-level login rate limit was found

- **Severity:** Medium; **confidence:** High; **status:** Partially fixed; trusted client-IP limits remain open.
- **Affected code:** `routers/auth.py`, `login`; deployment/infrastructure rate controls were not observable.
- **Category:** Authentication abuse / denial of service.
- **Root cause and scenario:** Login performed password verification without an application throttle. A remote client could make repeated guesses and consume Argon2 CPU. No distributed ingress policy was present in this repository.
- **Fix:** Added atomic PostgreSQL fixed-window throttles keyed by HMAC for login (10/account/5 min), registration OTP issue (3/email/hour), registration OTP verification (8/email/5 min), password-reset issue (3/email/hour), reset confirmation (8/email/5 min), ticket creation (5/user/hour), and listing creation (10/user/hour). Rejections return 429 and log the action without account identifiers. Expired keys are removed opportunistically.
- **Residual / operations:** This is shared across Cloud Run instances using the existing PostgreSQL database, but it adds a table. Apply `db/migrations/20261025_add_rate_limit_buckets.sql` before deploying code that uses it. No trusted client IP header chain is established in this repository, so per-IP limiting remains an ingress responsibility. Configure Cloud Armor only after verifying/adding a supported load balancer and Cloud Run ingress path; the repository contains no such infrastructure configuration.
- **Verification:** Ran against a disposable local PostgreSQL 16 database. Repeated login bucket exhaustion returned HTTP 429. CI uses its own PostgreSQL service.

### SEC-004: Multipart total-body and image-signature limits were missing

- **Severity:** Medium; **confidence:** Medium; **status:** Fixed in application; ingress limits still recommended.
- **Affected code:** `routers/listings.py`, create endpoint; `services/cloudinary_service.py`, `upload_listing_image`; `services/listing_services.py`, `create_listing`.
- **Category:** Resource exhaustion / upload validation.
- **Root cause and scenario:** Validation originally occurred after Starlette parsed multipart and relied on client MIME metadata for the content type.
- **Fix:** Added a pure ASGI listing-create body cap at 16 MiB. It checks Content-Length early and otherwise spools/caps the stream before invoking the FastAPI multipart parser. Added Pillow validation of actual JPEG/PNG/WebP format, MIME match, integrity/full decode, and a 25-megapixel limit with decompression-bomb warnings/errors treated as rejection. Existing 1-3 image count and 5 MiB per-file caps remain.
- **Verification:** Regression coverage includes oversized declared and streamed bodies, spoofed MIME, malformed data, pixel ceiling, decompression-bomb behavior, per-file size, and image count. All cases passed locally without Cloudinary calls.
- **Residual:** Keep an upstream request limit as defense in depth. The application body cap applies to listing creation, not every API route.

### SEC-005: Deployment workflow does not run tests before deployment

- **Severity:** Low; **confidence:** High; **status:** Fixed in workflow; CI execution pending push.
- **Affected code:** `.github/workflows/deploy-backend.yml`.
- **Category:** Security assurance / CI.
- **Root cause and scenario:** The workflow previously deployed without tests or static security checks.
- **Fix:** Added a PostgreSQL 16 service-backed CI job that installs `uv sync --frozen --all-groups`, runs pytest and Ruff, audits the locked set with pinned `pip-audit`, and is a required dependency of deployment. Pinned third-party GitHub Actions by reviewed immutable commit SHA. Deployment’s OIDC permission is scoped to that job.
- **Verification:** Workflow syntax/source reviewed; GitHub-hosted workflow execution is pending push. All available local tests and Ruff checks are run in this task.

## Baseline and Verification

- Baseline `pytest -q`: no tests ran; initially `pytest` was not available on PATH.
- Baseline `uv run pytest -q`: no tests ran; the repository initially contained no test suite.
- `uv lock --check`: passed; lockfile is consistent with the dependency manifest.
- Security suite against disposable local PostgreSQL 16: 14 passed. The test container was removed after execution.
- Ruff over added security modules/tests: passed. `compileall` across backend and tests: passed.
- `pip-audit 2.9.0 --locked --strict .`: passed with no known vulnerabilities reported for the locked dependencies.
- Deployment workflow YAML parse: passed; pinned action SHAs were checked against their release tags.
- Frontend build: `cd frontend && npm run build` passed during the preceding listing-description change; it is not a backend security test.
- Pylance syntax and diagnostics checks for edited auth files: no errors.
- CORS/CSRF browser, cross-instance concurrency, and Cloud Run deployment tests: not run.

## Areas Reviewed and Limitations

Reviewed authorization paths in listings, carts, student support tickets, and admin operations. The source paths use authenticated identity and explicit owner or role restrictions in the reviewed functions. Reviewed Pydantic schemas and ORM expressions for the corresponding surfaces; no SQL string concatenation, shell call, or arbitrary URL ingestion surfaced in the targeted source search. This is not a claim that every query or response has been exhaustively tested.

JWT uses an explicitly configured algorithm allowlist at decode, but the selected algorithm is loaded from environment configuration and startup does not constrain it to a fixed approved set. Cookie defaults are HttpOnly and SameSite=Lax when not secure, or SameSite=None when Secure; the origin guard is an application CSRF control for unsafe requests. Deployment proxy/header trust and exact production origin configuration remain unverified.

The public `/listing-test` route references a missing template and is a likely reliability bug, not a demonstrated security vulnerability. The process-local reference cache is not used as an abuse limiter. The Cloud Run workflow injects only some runtime variables directly and relies on deployment-managed configuration for other required values; actual service configuration was unavailable.

## Residual Risk

This remains a source-informed audit, not production certification. Before rollout, apply the additive rate-limit table migration through the approved database workflow. Configure trusted source-IP throttling only after verifying/provisioning the external load-balancer and Cloud Armor path; this repository does not define that infrastructure. The GitHub Actions gate has not yet been exercised remotely. Production Cloud Run/IAM/ingress and secret bindings remain unverified. No finding here establishes immunity from attack.