# EduCycle

EduCycle is a marketplace application with a FastAPI backend and a React, TypeScript, and Vite frontend.

## Requirements

- Python 3.13 or newer
- [uv](https://docs.astral.sh/uv/)
- Node.js and npm
- PostgreSQL
- Cloudinary credentials for listing image uploads

## Configuration

Copy `.env.example` to `.env` and provide values for the database, JWT, and Cloudinary settings. Do not commit `.env` or put credentials in source files. For deployment, configure secrets through the hosting platform's secret manager.

The backend requires `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Email OTP and password recovery also require `EMAIL_OTP_SECRET`, `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `EMAIL_FROM`. `DB_HOST`, `DB_PORT`, `SMTP_PORT`, `ACCESS_TOKEN_EXPIRE_MINUTES`, and `COOKIE_SECURE` have local-development defaults documented in `.env.example`.

FastAPI Swagger, ReDoc, and OpenAPI schema endpoints are disabled by default. Keep `ENABLE_API_DOCS=false` in production; set it to `true` only in a trusted development environment. Set `ALLOWED_ORIGINS` to the exact frontend origins for the environment (for example, `http://localhost:5173` locally, and only the production domains in production). Browser state-changing requests are also checked against this allowlist.

Logging configuration is non-secret: `LOG_LEVEL` (`DEBUG`, `INFO`, `WARNING`, `ERROR`, or `CRITICAL`), `SERVICE_NAME`, `APP_ENV`, `APP_VERSION`, and `DB_SLOW_QUERY_MS` (milliseconds; default `500`). `SERVICE_NAME` and `APP_VERSION` fall back to Cloud Run's `K_SERVICE` and `K_REVISION`; if `APP_ENV` is omitted, the presence of `K_SERVICE` selects `production`, otherwise `local`. Stdout logging itself needs no Google Cloud credentials. Existing database, JWT, Cloudinary, SMTP, and OTP credentials remain secrets; do not log or paste their values.

## Run locally

Start PostgreSQL, then install backend dependencies and start the API:

```sh
uv sync
uv run uvicorn main:app --reload --port 8000
```

Application startup never runs schema changes. For a fresh local database, create an empty PostgreSQL database owned by the configured application role, then apply Alembic revisions explicitly:

```sh
EDUCYCLE_MIGRATION_TARGET=local uv run alembic upgrade head
```

Inspect the migration ledger and available revisions with:

```sh
EDUCYCLE_MIGRATION_TARGET=local uv run alembic current
uv run alembic history --verbose
```

`uv run python -m db.init_db` remains as an explicit compatibility wrapper for local setup and now delegates to Alembic; it no longer calls `create_all()` or handwritten `ALTER TABLE` statements. It also requires `EDUCYCLE_MIGRATION_TARGET`.

### Existing Database Adoption

An existing database has no trustworthy migration ledger merely because a legacy SQL file is present. First take and verify an appropriate backup, connect only to an explicitly selected non-production clone or environment, and compare the schema without changing it:

```sh
EDUCYCLE_MIGRATION_TARGET=staging uv run python -m db.check_schema
```

The checker compares ORM tables, columns, types, and ordinary indexes with the reviewed application baseline. It deliberately excludes the rate-limit table and trigram indexes because their revisions verify them independently. Review those objects against the definitions in `alembic/versions/202611020002_rate_limit_buckets.py` and `alembic/versions/202611020003_listing_trigram_indexes.py`, including `pg_trgm`, index validity, columns, access method, operator class, and names. Any difference, unknown object, missing expected table, or uncertain schema state means **do not stamp**; reconcile it on a clone first.

Only after the comparison and migration-specific checks match the intended baseline, and an operator has explicitly approved adoption, record the baseline and then apply later revisions:

```sh
EDUCYCLE_MIGRATION_TARGET=staging uv run alembic stamp 202611020001
EDUCYCLE_MIGRATION_TARGET=staging uv run alembic upgrade head
```

`stamp` records migration state only; it does not apply or repair schema changes. Never use `alembic stamp head` as a shortcut. Revision order is `202611020001` (reviewed application baseline), `202611020002` (rate-limit buckets), then `202611020003` (concurrent listing trigram indexes). A failed concurrent index build does not advance the revision and can be safely retried after the migration verifies/removes invalid remnants. Keep the two original SQL migration files as historical references; the Alembic revisions are authoritative going forward.

To inspect the generated SQL for a fresh database without connecting or executing it, run Alembic offline mode against a local/test target:

```sh
EDUCYCLE_MIGRATION_TARGET=test \
DB_USER="$LOCAL_TEST_DB_USER" \
DB_PASSWORD="$LOCAL_TEST_DB_PASSWORD" \
DB_HOST=127.0.0.1 \
DB_PORT=5432 \
DB_NAME=test_educycle_migrations \
	uv run alembic -c alembic.ini upgrade head --sql > /tmp/educycle-migrations.sql
```

This output is a reviewed fresh-schema script, not a schema-drift or adoption check: offline mode cannot inspect existing tables, extension placement, or index collisions. The concurrent index statements are rendered outside transaction blocks, but successful offline rendering does not prove execution. The PostgreSQL-backed migration tests and online catalog checks remain required. Automatic downgrades for revisions `202611020002` and `202611020003` intentionally raise an error because those revisions can adopt pre-existing tables/indexes; review ownership and plan any manual rollback explicitly.

Every migration command requires `EDUCYCLE_MIGRATION_TARGET=local`, `test`, `staging`, or `production`. `local` and `test` are restricted to loopback PostgreSQL; `test` also requires a `test_`/`_test` database name. Staging and production require the separate, non-secret `EDUCYCLE_STAGING_DATABASE_HOST`/`EDUCYCLE_STAGING_DATABASE_NAME` or `EDUCYCLE_PRODUCTION_DATABASE_HOST`/`EDUCYCLE_PRODUCTION_DATABASE_NAME` expected-target allowlist to exactly match `DB_HOST`/`DB_NAME`. Production additionally requires the explicit operator confirmation `EDUCYCLE_PRODUCTION_MIGRATIONS_APPROVED=true`. These gates are intentionally not populated in the checked-in deployment workflow or `.env.example`. Online Alembic runs take a PostgreSQL session-level advisory lock that serializes runners across ordinary and autocommit migration blocks. The production database and Cloud Run service were not contacted for this implementation.

Migration integration tests require a dedicated loopback PostgreSQL database named with a `test_` prefix or `_test` suffix, set through `TEST_MIGRATION_DATABASE_URL`. The tests refuse non-loopback hosts and reuse of `TEST_DATABASE_URL`:

```sh
uv run pytest -q tests/test_migrations.py
```

### Logging and Correlation

The backend emits one-line JSON records to stdout using Python's standard logging; Cloud Run automatically collects container stdout/stderr into Cloud Logging. No logging API client, service-account key, sidecar, or agent is required. Each request receives a validated or generated UUIDv4 in `X-Request-ID`; the ID is returned in the response and included in application, SQLAlchemy, Cloudinary, and SMTP log records. Request logs include the method, matched route template, status/status class, and monotonic duration. Raw paths, query strings, request/response bodies, sensitive headers, and provider error messages are not logged.

Database slow queries are logged only at or above `DB_SLOW_QUERY_MS` (default 500 ms). SQL text and bind values are never emitted. Database error and pool-timeout events use safe categories and, where available, pool size, checked-out connections, and overflow. Cloudinary upload/delete and SMTP records include only operation, result, duration, and sanitized category. Upload order, image checks/cleanup, SMTP timeout, retries (none added), and transaction boundaries are unchanged.

The application environment variables are non-secret: `LOG_LEVEL`, `SERVICE_NAME`, `APP_ENV`, `APP_VERSION`, `DB_SLOW_QUERY_MS`, `OBSERVABILITY_GCP_PROJECT`, `OBSERVABILITY_CLOUD_RUN_SERVICE`, and `OBSERVABILITY_SLOW_REQUEST_MS`. Stdout logging requires no Google credentials; only the backend dashboard API uses Application Default Credentials to read Cloud Logging. `EDUCYCLE_MIGRATION_TARGET` and `EDUCYCLE_PRODUCTION_MIGRATIONS_APPROVED` are non-secret operator gates, not runtime logging settings. Database passwords, JWT/OTP secrets, SMTP passwords, and Cloudinary API secrets are secret values; never place them in log messages, URLs, frontend variables, workflow output, or support diagnostics. Request IDs are safe correlation identifiers but should not be used as metric labels.

### Cloud Run Logs and Metrics

In Google Cloud Console, open **Cloud Run → Services → `educycle-prod` → Logs** for request and container logs. For filtering and queries, open **Logging → Logs Explorer**, select the correct project and the **Cloud Run Revision** resource, and use the structured `jsonPayload` fields below. The deployed workflow remains unchanged; Cloud Run's built-in stdout/stderr collection is automatic.

All EduCycle application records:

```text
resource.type="cloud_run_revision"
resource.labels.service_name="educycle-prod"
jsonPayload.service="educycle-prod"
```

HTTP 5xx responses and slow API requests (example threshold 1000 ms):

```text
resource.type="cloud_run_revision"
resource.labels.service_name="educycle-prod"
jsonPayload.event="http_request"
jsonPayload.status_class="5xx"
```

```text
resource.type="cloud_run_revision"
resource.labels.service_name="educycle-prod"
jsonPayload.event="http_request"
jsonPayload.duration_ms>=1000
```

Database connection failures, pool checkout timeouts, Cloudinary failures, and SMTP failures:

```text
jsonPayload.event="database_error"
jsonPayload.error_category="connection_failure"
```

```text
jsonPayload.event="database_error"
jsonPayload.error_category="pool_checkout_timeout"
```

```text
jsonPayload.event="cloudinary_operation"
jsonPayload.outcome="failure"
```

```text
jsonPayload.event="smtp_operation"
jsonPayload.outcome="failure"
```

Unhandled application exceptions and a specific request:

```text
jsonPayload.event="http_request"
jsonPayload.exception_category="unexpected"
```

```text
jsonPayload.request_id="REPLACE_WITH_REQUEST_UUID"
```

Use the service's **Metrics** tab or **Cloud Monitoring → Metrics Explorer** to inspect Cloud Run's built-in instance count, request count/latency, CPU utilization, and memory utilization. Metric availability and filters are provided by the selected Cloud Run service/resource; this repository does not define or claim custom Cloud Monitoring metric names.

Logs Explorer can create log-based counter metrics for 5xx events, database pool timeouts/connection failures, Cloudinary upload failures, and SMTP failures. A distribution metric can extract `jsonPayload.duration_ms` for HTTP request latency. Add only bounded labels such as `route`, `method`, `status_class`, `operation`, or `error_category`; never use `request_id`, user IDs, emails, listing IDs, or other unbounded values as metric labels. These metrics and alerts are optional and have not been created or activated.

Suggested initial alert conditions, to be tuned against staging baselines and not treated as measured EduCycle thresholds: sustained HTTP 5xx above 5% for 5 minutes with a minimum request volume; request latency P95 above 1.5 seconds for 5 minutes; three or more pool timeouts in 5 minutes; two or more database connection failures in 5 minutes; Cloudinary upload failure rate above 20% for 5 minutes; or three SMTP failures in 10 minutes. Avoid alerting on ordinary 401, validation 422, or expected 404 responses. Create log-based metrics/alerts in Cloud Logging and notification policies in Cloud Monitoring only after an operator review; this repository creates none.

For read-only log access, request `roles/logging.viewer`. Data Access audit logs require `roles/logging.privateLogViewer`. Viewing Cloud Monitoring metrics generally requires `roles/monitoring.viewer`. Creating log-based metrics requires `roles/logging.configWriter`; alert creation also requires `roles/monitoring.alertPolicyEditor` and `roles/monitoring.notificationChannelEditor` (and `roles/serviceusage.serviceUsageConsumer` when using the CLI). No IAM policy is modified here.

### Admin Observability Dashboard

The admin Monitoring page reads structured request, timing-span, and safe database events from Cloud Logging through the backend `entries:list` API. Google credentials never reach the browser. The Cloud Run **runtime service account** must have `roles/logging.viewer` on the selected project and the Cloud Logging API must be enabled. The deploy workflow's identity is not used for dashboard reads, and this repository does not grant IAM roles or configure a runtime service account. Until the runtime identity is authorized, the API returns an explicit unavailable state rather than empty/zero metrics.

On Cloud Run, `K_SERVICE` identifies the service and Application Default Credentials provide the project when available. Set `OBSERVABILITY_GCP_PROJECT` and/or `OBSERVABILITY_CLOUD_RUN_SERVICE` only when automatic detection is unavailable or a specific target is intended. `OBSERVABILITY_SLOW_REQUEST_MS` sets the dashboard slow-request threshold (default `1000` ms). These are non-secret settings; do not put credentials in the frontend. Locally, monitoring remains unavailable unless ADC, a project, and a Cloud Run service target are intentionally configured.

All six `/admin/observability/*` routes require the existing active-admin dependency. Time windows are limited to 5 minutes through 24 hours (request detail: up to 7 days); request pages contain at most 100 records and use a signed opaque cursor. Aggregate queries read at most 5,000 events per event type, are cached for 20 seconds, and mark capped results as partial. Counts and percentiles then describe the returned sample only. Request records expose only request ID, UTC timestamp, method, route template, response status/duration, slow flag, and safe error category. Internal timing spans remain separate measurements and are never added to request duration. SQL text, parameters, request/response bodies, cookies, headers, credentials, OTPs, and personal details are not returned.

### Deployment Migration Status

`.github/workflows/deploy-backend.yml` still builds and deploys the web service without applying migrations. Do not add a production migration step until an authorized migration database target and credentials are configured, an operator has verified the production schema against a clone, a backup/restore plan is approved, and the migration runner has narrowly scoped database access and serialized execution. The reviewed future pattern is a separate Cloud Run Job or gated workflow job using the same immutable image with command `alembic -c alembic.ini upgrade head`, `EDUCYCLE_MIGRATION_TARGET=production`, and the explicit production approval gate; it must complete before compatible application deployment and must not run in Uvicorn startup. Use expand-and-contract revisions for future changes. No production migration, logging setting, IAM policy, or alert was enabled.

In another terminal, install frontend dependencies and start Vite:

```sh
cd frontend
npm ci
npm run dev
```

The frontend's Vite proxy forwards `/api` requests to the URL in `VITE_API_BASE_URL` and removes the `/api` prefix because the FastAPI routes are registered at the root. For local development, copy `frontend/.env.example` to `frontend/.env.local`; it points at the local API on port 8000. Change the value to the deployed API URL when you want your local frontend to use the deployed service. Keep the URL's origin only, without a trailing slash.

For Vercel, add `VITE_API_BASE_URL` under **Project Settings > Environment Variables**, set it to `https://educycle-prod-df7lgwea6q-el.a.run.app`, select the Production and Preview environments you need, and redeploy. Vite embeds `VITE_` values into the browser bundle, so this URL is public configuration, not a secret; never put passwords, tokens, or private API keys in a frontend environment variable. A Vercel environment value takes precedence over values in `.env.production` during the build.

## Checks

```sh
cd frontend
npm run build
npm run lint
```

The backend is containerized with the root `Dockerfile`. `command.txt` contains the Cloud Run deployment example; set deployment credentials using Secret Manager and review the project, region, image, and secret names before running it.
