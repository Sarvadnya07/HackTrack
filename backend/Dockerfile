FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Create a non-root runtime user.
RUN addgroup --system hacktrack && adduser --system --ingroup hacktrack hacktrack

# Copy root-level base requirements (requires repository root as build context).
COPY requirements/base.txt /tmp/requirements/base.txt
RUN pip install -r /tmp/requirements/base.txt && rm -rf /tmp/requirements

# Copy backend application source and shared ingestion packages.
COPY --chown=hacktrack:hacktrack backend/ /app/
COPY --chown=hacktrack:hacktrack scrapers/ /app/scrapers/
COPY --chown=hacktrack:hacktrack pipelines/ /app/pipelines/

USER hacktrack

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
