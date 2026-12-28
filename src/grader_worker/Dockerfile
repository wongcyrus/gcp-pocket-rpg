FROM python:3.12-slim

ARG TARGETARCH=amd64

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080 \
    TF_IN_AUTOMATION=1 \
    TF_PLUGIN_CACHE_DIR=/opt/tf_plugin_cache

RUN apt-get update && apt-get install -y --no-install-recommends \
      curl unzip ca-certificates gnupg \
    && curl -fsSL "https://releases.hashicorp.com/terraform/1.9.8/terraform_1.9.8_linux_${TARGETARCH}.zip" -o /tmp/tf.zip \
    && unzip /tmp/tf.zip -d /usr/local/bin \
    && rm -f /tmp/tf.zip \
    && rm -rf /var/lib/apt/lists/*

# Pre-warm hashicorp/google provider cache inside image for fast Cloud Run cold starts
RUN mkdir -p /opt/tf_plugin_cache /tmp/tf_warmup && \
    printf 'terraform {\n  required_providers {\n    google = {\n      source  = "hashicorp/google"\n      version = ">= 5.0.0"\n    }\n  }\n}\n' > /tmp/tf_warmup/main.tf && \
    terraform -chdir=/tmp/tf_warmup init -backend=false && \
    rm -rf /tmp/tf_warmup

WORKDIR /app
COPY src/grader_worker/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY src/ ./src/
RUN adduser --disabled-password --gecos "" appuser && \
    chown -R appuser:appuser /app /opt/tf_plugin_cache
USER appuser
EXPOSE 8080
CMD ["sh", "-c", "exec uvicorn src.grader_worker.app:app --host 0.0.0.0 --port ${PORT:-8080}"]
