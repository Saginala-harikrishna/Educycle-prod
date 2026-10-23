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

## Run locally

Start PostgreSQL, then install backend dependencies and start the API:

```sh
uv sync
uv run uvicorn main:app --reload --port 8000
```

Before using the updated authentication schema against an existing database, run the schema initializer once:

```sh
uv run python -m db.init_db
```

This creates the password-reset OTP table and adds the `token_version` user column used to invalidate sessions after a password reset.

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
