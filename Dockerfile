FROM python:3.13-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# No compilation tools or heavy dev packages needed anymore!
RUN apt-get update \
    && apt-get install --no-install-recommends -y libpq5 \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY alembic.ini ./alembic.ini
COPY alembic ./alembic
COPY core ./core
COPY db ./db
COPY models ./models
COPY routers ./routers
COPY schemas ./schemas
COPY services ./services
COPY static ./static
COPY templates ./templates
COPY main.py ./main.py

RUN groupadd --system app && useradd --system --gid app --home-dir /app app \
    && chown -R app:app /app

ENV PATH="/app/.venv/bin:$PATH"
USER app

CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080}"]
