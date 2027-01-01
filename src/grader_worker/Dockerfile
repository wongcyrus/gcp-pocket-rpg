FROM hashicorp/terraform:1.17.3@sha256:6d6999dfef9c3b8c2e2b34bd13cd8c5f856b17565933d505c62add4893891a0f AS terraform_cli

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080 \
    TF_IN_AUTOMATION=1 \
    TF_PLUGIN_CACHE_DIR=/opt/tf_plugin_cache

COPY --from=terraform_cli /bin/terraform /usr/local/bin/terraform

# Pre-warm hashicorp/google provider cache inside image for fast Cloud Run cold starts
RUN mkdir -p /opt/tf_plugin_cache /tmp/tf_warmup && \
    printf 'terraform {\n  required_providers {\n    google = {\n      source  = "hashicorp/google"\n      version = ">= 5.0.0"\n    }\n  }\n}\n' > /tmp/tf_warmup/main.tf && \
    terraform -chdir=/tmp/tf_warmup init -backend=false && \
    rm -rf /tmp/tf_warmup

WORKDIR /app
COPY src/grader_worker/requirements.txt ./requirements.txt
RUN python -m pip install --no-cache-dir --upgrade pip==26.3.1 && \
    python -m pip install --no-cache-dir -r requirements.txt && \
    python -m pip check && python -m pip uninstall -y pip && \
    rm -rf /usr/local/lib/python3.12/ensurepip

COPY src/ ./src/
RUN adduser --disabled-password --gecos "" appuser && \
    chown -R appuser:appuser /app /opt/tf_plugin_cache
USER appuser
EXPOSE 8080
CMD ["sh", "-c", "exec uvicorn src.grader_worker.app:app --host 0.0.0.0 --port ${PORT:-8080}"]
