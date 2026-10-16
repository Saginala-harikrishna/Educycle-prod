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

The backend requires `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. `DB_HOST`, `DB_PORT`, `ACCESS_TOKEN_EXPIRE_MINUTES`, and `COOKIE_SECURE` have local-development defaults documented in `.env.example`.

## Run locally

Start PostgreSQL, then install backend dependencies and start the API:

```sh
uv sync
uv run uvicorn main:app --reload --port 8000
```

In another terminal, install frontend dependencies and start Vite:

```sh
cd frontend
npm ci
npm run dev
```

The frontend's Vite proxy currently forwards `/api` requests to the deployed EduCycle service. The proxy removes the `/api` prefix because the FastAPI routes are registered at the root. To use a local API instead, change the proxy target in `frontend/vite.config.ts` to `http://127.0.0.1:8000`.

## Checks

```sh
cd frontend
npm run build
npm run lint
```

The backend is containerized with the root `Dockerfile`. `command.txt` contains the Cloud Run deployment example; set deployment credentials using Secret Manager and review the project, region, image, and secret names before running it.
