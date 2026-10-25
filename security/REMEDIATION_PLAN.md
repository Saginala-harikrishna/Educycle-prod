# Security Remediation Plan

## Priority 1: Abuse Controls

- **SEC-003, trusted client-IP throttling:** Application limits now cover normalized accounts/users through shared PostgreSQL. Configure a distributed ingress limit by source IP for login and verification endpoints after verifying or provisioning a supported external load balancer/Cloud Armor path. Define monitoring and false-positive handling; do not trust arbitrary forwarded headers.
- Apply `db/migrations/20261025_add_rate_limit_buckets.sql` to the production database through the approved migration workflow before deploying code that uses the limiter table.

## Priority 2: Upload Boundary

- **SEC-004, defense in depth:** Application enforcement now rejects listing bodies over 16 MiB before multipart parsing and validates actual JPEG/PNG/WebP decoding with a 25-megapixel cap. Configure a compatible upstream body-size cap as defense in depth. Existing tests cover spoofed MIME, malformed images, decompression bombs, and aggregate body size.
- Confirm Cloudinary credentials and upload policy in deployment configuration without printing secret values.

## Priority 3: Automated Assurance

- **SEC-005, CI gate:** A frozen `uv` install, PostgreSQL-backed pytest suite, Ruff, and pip-audit now gate deployment. Workflow actions are pinned to immutable commit SHAs. Verify the workflow succeeds on GitHub before relying on it as an operational gate.
- Expand FastAPI TestClient integration tests against disposable PostgreSQL for auth failures, admin/student boundaries, object ownership, CSRF/origin behavior, response-field exposure, and transaction failures.
- Review each future dependency advisory finding individually; the current locked dependency audit passed without known vulnerabilities.

## Priority 4: Configuration and Operations

- Restrict `JWT_ALGORITHM` to an explicitly approved algorithm (prefer a code-enforced allowlist) and validate signing-key strength at startup. Coordinate any production configuration change before deployment.
- Inspect Cloud Run service IAM, ingress, service account permissions, Secret Manager bindings, TLS/database connectivity, request limits, concurrency, and any Cloud Armor/load-balancer policy. Record settings without disclosing secret values.
- Verify `ALLOWED_ORIGINS`, `COOKIE_SECURE`, frontend domains, and trusted proxy behavior against actual deployed requests.
- Resolve the likely `/listing-test` missing-template route issue or remove the route if no longer used.

## Completed in This Audit

- Require the `ver` JWT claim and reject tokens missing it.
- Increment a user's token version when an admin changes account status, revoking pre-existing sessions across suspension/reactivation.
- Add three focused regression tests in `tests/test_security_auth.py`.
- Add PostgreSQL-backed rate-limit integration coverage and upload/body validation regressions in `tests/test_security_controls.py`.
- Add `db/migrations/20261025_add_rate_limit_buckets.sql`; apply it via the approved migration process before deploying the new limiter code.
- Gate deployment on frozen dependency installation, pytest, Ruff for added security code, Python compilation, and locked dependency audit. Actions are pinned by SHA.
- Add pre-parser listing-body limits and Pillow-based content/pixel validation while preserving one-to-three images and 5 MiB per image.

## Approval and Safety Notes

No production database operation, schema migration, credential rotation, external spending, or production request was performed. Distributed rate limiting, Cloud Run/IAM changes, and production secret/configuration changes require an authorized operator and should be tested in a controlled environment before rollout.