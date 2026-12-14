"""
LexBrief model service: English -> Hindi/Tamil translation (IndicTrans2, MIT) and
text to speech (Indic Parler-TTS, Apache-2.0), on CPU.

The LexBrief app calls it when Settings -> AI services is set to "Self-hosted":

  POST /translate  {"texts": [...], "source": "en", "target": "hi"|"ta"}
                   -> {"translations": [...]}
  POST /speak      {"texts": [...], "language": "en"|"hi"|"ta", "voice": "Divya"|null}
                   -> {"audios": [base64 16-bit PCM WAV, one per text], "sampleRate": 44100}
  GET  /health     -> which engines are loaded

Set SERVICE_TOKEN to require "Authorization: Bearer <token>". Run it on a machine
other than the web server: both models use every CPU core while they work.
"""
from __future__ import annotations

import base64
import hmac
import io
import os
import threading
from typing import Literal, Optional, Protocol

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

Lang = Literal["en", "hi", "ta"]
MAX_TEXTS = 200
MAX_CHARS = 2000


class Translator(Protocol):
    def translate(self, texts: list[str], target: str) -> list[str]: ...


class Speaker(Protocol):
    sample_rate: int

    def speak(self, text: str, language: str, voice: Optional[str]) -> "list[float]": ...


# ---------------------------------------------------------------- engines

INDICTRANS_CODES = {"hi": "hin_Deva", "ta": "tam_Taml"}


class IndicTrans2:
    """ai4bharat/indictrans2-en-indic-dist-200M (distilled, runs on CPU)."""

    def __init__(self, model_name: str):
        import torch
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

        try:
            from IndicTransToolkit.processor import IndicProcessor
        except ImportError:  # older toolkit releases
            from IndicTransToolkit import IndicProcessor

        self.torch = torch
        self.tokenizer = AutoTokenizer.from_pretrained(model_name, trust_remote_code=True)
        self.model = AutoModelForSeq2SeqLM.from_pretrained(model_name, trust_remote_code=True).eval()
        self.ip = IndicProcessor(inference=True)

    def translate(self, texts: list[str], target: str) -> list[str]:
        tgt = INDICTRANS_CODES[target]
        out: list[str] = []
        for i in range(0, len(texts), 8):
            chunk = texts[i : i + 8]
            batch = self.ip.preprocess_batch(chunk, src_lang="eng_Latn", tgt_lang=tgt)
            inputs = self.tokenizer(batch, truncation=True, padding="longest", return_tensors="pt", return_attention_mask=True)
            with self.torch.no_grad():
                tokens = self.model.generate(**inputs, use_cache=True, min_length=0, max_length=256, num_beams=5, num_return_sequences=1)
            decoded = self.tokenizer.batch_decode(tokens, skip_special_tokens=True, clean_up_tokenization_spaces=True)
            out.extend(self.ip.postprocess_batch(decoded, lang=tgt))
        return out


# Speakers the Indic Parler-TTS model card recommends for each language.
DEFAULT_VOICES = {"en": "Mary", "hi": "Divya", "ta": "Jaya"}
DESCRIPTION = (
    "{voice} speaks at a moderate pace with a clear, calm and even tone, "
    "in a very close recording that has almost no background noise."
)


class IndicParler:
    """ai4bharat/indic-parler-tts (gated on Hugging Face: set HF_TOKEN after accepting its terms)."""

    def __init__(self, model_name: str):
        import torch
        from parler_tts import ParlerTTSForConditionalGeneration
        from transformers import AutoTokenizer

        self.torch = torch
        self.model = ParlerTTSForConditionalGeneration.from_pretrained(model_name).eval()
        self.tokenizer = AutoTokenizer.from_pretrained(model_name)
        self.description_tokenizer = AutoTokenizer.from_pretrained(self.model.config.text_encoder._name_or_path)
        self.sample_rate = int(self.model.config.sampling_rate)

    def speak(self, text: str, language: str, voice: Optional[str]):
        description = DESCRIPTION.format(voice=voice or DEFAULT_VOICES[language])
        d = self.description_tokenizer(description, return_tensors="pt")
        p = self.tokenizer(text, return_tensors="pt")
        with self.torch.no_grad():
            audio = self.model.generate(
                input_ids=d.input_ids,
                attention_mask=d.attention_mask,
                prompt_input_ids=p.input_ids,
                prompt_attention_mask=p.attention_mask,
            )
        return audio.cpu().numpy().squeeze()


def wav_bytes(samples, sample_rate: int) -> bytes:
    """16-bit PCM WAV, the format the LexBrief app joins and times."""
    import numpy as np
    import soundfile as sf

    buf = io.BytesIO()
    sf.write(buf, np.asarray(samples, dtype="float32"), sample_rate, format="WAV", subtype="PCM_16")
    return buf.getvalue()


# ---------------------------------------------------------------- app


class Engines:
    """Loads each model on first use, so a service that only translates never loads TTS."""

    def __init__(self):
        self._lock = threading.Lock()
        self.translator: Optional[Translator] = None
        self.speaker: Optional[Speaker] = None

    def get_translator(self) -> Translator:
        if os.environ.get("ENABLE_TRANSLATE", "true") != "true":
            raise HTTPException(503, "translation is disabled on this service")
        with self._lock:
            if self.translator is None:
                self.translator = IndicTrans2(os.environ.get("TRANSLATE_MODEL", "ai4bharat/indictrans2-en-indic-dist-200M"))
            return self.translator

    def get_speaker(self) -> Speaker:
        if os.environ.get("ENABLE_TTS", "true") != "true":
            raise HTTPException(503, "speech is disabled on this service")
        with self._lock:
            if self.speaker is None:
                self.speaker = IndicParler(os.environ.get("TTS_MODEL", "ai4bharat/indic-parler-tts"))
            return self.speaker


engines = Engines()
app = FastAPI(title="LexBrief model service")


def check_token(authorization: Optional[str] = Header(default=None)) -> None:
    token = os.environ.get("SERVICE_TOKEN")
    if not token:
        return
    given = (authorization or "").removeprefix("Bearer ").strip()
    if not hmac.compare_digest(given.encode(), token.encode()):
        raise HTTPException(401, "missing or wrong token")


Texts = Field(min_length=1, max_length=MAX_TEXTS)


class TranslateIn(BaseModel):
    texts: list[str] = Texts
    source: Literal["en"] = "en"
    target: Literal["hi", "ta"]


class SpeakIn(BaseModel):
    texts: list[str] = Texts
    language: Lang
    voice: Optional[str] = Field(default=None, max_length=40, pattern=r"^[A-Za-z]+$")


def check_lengths(texts: list[str]) -> None:
    if any(len(t) > MAX_CHARS or not t.strip() for t in texts):
        raise HTTPException(422, f"each text must be 1 to {MAX_CHARS} characters")


@app.get("/health")
def health():
    return {
        "translate": os.environ.get("ENABLE_TRANSLATE", "true") == "true",
        "tts": os.environ.get("ENABLE_TTS", "true") == "true",
        "loaded": {"translate": engines.translator is not None, "tts": engines.speaker is not None},
    }


@app.post("/translate", dependencies=[Depends(check_token)])
def translate(body: TranslateIn):
    check_lengths(body.texts)
    translations = engines.get_translator().translate(body.texts, body.target)
    return {"translations": translations}


@app.post("/speak", dependencies=[Depends(check_token)])
def speak(body: SpeakIn):
    check_lengths(body.texts)
    speaker = engines.get_speaker()
    audios = [base64.b64encode(wav_bytes(speaker.speak(t, body.language, body.voice), speaker.sample_rate)).decode() for t in body.texts]
    return {"audios": audios, "sampleRate": speaker.sample_rate}
