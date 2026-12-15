# LexBrief model service (CPU). Build: docker build -t lexbrief-models services/indic-models
FROM python:3.11-slim

RUN apt-get update && apt-get install -y --no-install-recommends git libsndfile1 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# CPU-only PyTorch keeps the image a few GB smaller than the default CUDA build.
RUN pip install --no-cache-dir torch==2.5.1 torchaudio==2.5.1 --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu
COPY app.py .

RUN useradd --create-home models && mkdir -p /models-cache && chown models /models-cache
USER models
ENV HF_HOME=/models-cache PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
