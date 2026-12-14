"""API contract tests with stand-in engines (no model download)."""
import base64
import io
import wave

import pytest
from fastapi.testclient import TestClient

import app as service


class FakeTranslator:
    def translate(self, texts, target):
        return [f"{target}:{t}" for t in texts]


class FakeSpeaker:
    sample_rate = 16000

    def speak(self, text, language, voice):
        return [0.0] * 1600  # 0.1 s of silence


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(service.engines, "translator", FakeTranslator())
    monkeypatch.setattr(service.engines, "speaker", FakeSpeaker())
    monkeypatch.delenv("SERVICE_TOKEN", raising=False)
    return TestClient(service.app)


def test_translate(client):
    r = client.post("/translate", json={"texts": ["One.", "Two."], "target": "ta"})
    assert r.status_code == 200
    assert r.json() == {"translations": ["ta:One.", "ta:Two."]}


def test_speak_returns_16bit_pcm_wav_per_text(client):
    r = client.post("/speak", json={"texts": ["One.", "Two."], "language": "hi", "voice": "Divya"})
    assert r.status_code == 200
    audios = r.json()["audios"]
    assert len(audios) == 2
    with wave.open(io.BytesIO(base64.b64decode(audios[0]))) as w:
        assert (w.getsampwidth(), w.getframerate(), w.getnframes()) == (2, 16000, 1600)


def test_rejects_bad_input(client):
    assert client.post("/translate", json={"texts": [], "target": "hi"}).status_code == 422
    assert client.post("/translate", json={"texts": ["x"], "target": "fr"}).status_code == 422
    assert client.post("/speak", json={"texts": ["x" * 2001], "language": "en"}).status_code == 422
    assert client.post("/speak", json={"texts": ["x"], "language": "en", "voice": "a b"}).status_code == 422


def test_token(client, monkeypatch):
    monkeypatch.setenv("SERVICE_TOKEN", "s3cret")
    assert client.post("/translate", json={"texts": ["x"], "target": "hi"}).status_code == 401
    ok = client.post("/translate", json={"texts": ["x"], "target": "hi"}, headers={"authorization": "Bearer s3cret"})
    assert ok.status_code == 200
    assert client.get("/health").status_code == 200
