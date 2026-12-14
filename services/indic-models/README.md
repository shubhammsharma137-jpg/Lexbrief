# LexBrief model service

Open-source translation and speech for the audio brief, on CPU:

| Job | Model | Licence |
|---|---|---|
| English → Hindi, Tamil | [IndicTrans2 distilled, 200M](https://huggingface.co/ai4bharat/indictrans2-en-indic-dist-200M) | MIT |
| Text to speech (English, Hindi, Tamil) | [Indic Parler-TTS](https://huggingface.co/ai4bharat/indic-parler-tts) | Apache-2.0 (gated: accept its terms on Hugging Face) |

Check each model card's licence yourself before going live.

## Run

```bash
docker build -t lexbrief-models services/indic-models
docker run -d --name lexbrief-models -p 8000:8000 \
  -e HF_TOKEN=... -e SERVICE_TOKEN=... \
  -v lexbrief-models-cache:/models-cache lexbrief-models
```

Or `docker compose --profile models up -d models` from the repo root.

Then in the admin, **Settings → AI services**: set Translation and/or Speech to **Self-hosted**, the service URL to where it runs (e.g. `http://models:8000` inside compose), and the API key to the `SERVICE_TOKEN`.

- The first request downloads the models (about 1 GB for IndicTrans2, about 3.5 GB for Parler-TTS) into the cache volume.
- Give it about 8 GB of RAM if it runs both models. `ENABLE_TRANSLATE=false` or `ENABLE_TTS=false` turns one off.
- Run it on a different machine from the website if you can: while it works it uses every CPU core. Audio is made in the background, so a slow run (minutes per brief on CPU) only delays the audio.
- Voices are Parler-TTS speaker names (defaults: Mary for English, Divya for Hindi, Jaya for Tamil); set others per language in the admin.

## Test

```bash
pip install -r requirements-test.txt
pytest
```

The tests use stand-in engines, so they check the API without downloading a model.
