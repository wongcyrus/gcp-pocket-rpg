FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8080
WORKDIR /app
COPY src/multiplayer/requirements.txt .
RUN python -m pip install --no-cache-dir --upgrade pip==26.3.1 && \
    python -m pip install --no-cache-dir -r requirements.txt && \
    python -m pip check && python -m pip uninstall -y pip && \
    rm -rf /usr/local/lib/python3.12/ensurepip
COPY src/multiplayer/ ./src/multiplayer/
USER 65534:65534
EXPOSE 8080
CMD ["sh", "-c", "exec uvicorn src.multiplayer.app:app --host 0.0.0.0 --port ${PORT:-8080} --workers 1 --ws websockets --ws-max-size 4096 --ws-max-queue 4 --ws-per-message-deflate false --no-access-log --log-level warning"]
