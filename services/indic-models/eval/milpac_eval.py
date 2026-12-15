# /// script
# requires-python = ">=3.11,<3.12"
# dependencies = [
#   "torch==2.5.1",
#   "transformers==4.46.1",
#   "sentencepiece==0.2.0",
#   "IndicTransToolkit==1.1.1",
#   "sacrebleu==2.4.3",
#   "pandas==2.2.3",
#   "openpyxl==3.1.5",
#   "requests==2.32.3",
# ]
#
# [tool.hf-jobs]
# flavor = "a10g-small"
# timeout = "90m"
# ///
"""Score English->Hindi/Tamil translation models on legal text (MILPaC).

MILPaC (Law-AI, CC BY-NC-SA 4.0) is used here for evaluation only, never for
training. law-ai/InLegalTrans-En2Indic-1B was fine-tuned on a random 80% of
MILPaC, so its scores here are inflated and are reported for reference only.

Run on HF Jobs:  hf jobs uv run --secrets HF_TOKEN milpac_eval.py
Quick check:     python milpac_eval.py --limit 20 --models ai4bharat/indictrans2-en-indic-dist-200M
"""
from __future__ import annotations

import argparse
import io
import json
import time

import pandas as pd
import requests
import sacrebleu
import torch
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

try:
    from IndicTransToolkit.processor import IndicProcessor
except ImportError:  # older layout
    from IndicTransToolkit import IndicProcessor

MILPAC = "https://raw.githubusercontent.com/Law-AI/MILPaC/main/Data/MILPaC/MILPaC_{}_dataset.xlsx"
SUBSETS = ["Acts", "CCI_FAQ", "IP"]
LANGS = {"HI": "hin_Deva", "TA": "tam_Taml"}

# InLegalTrans ships no tokenizer of its own; it uses the IndicTrans2 1B one.
TOKENIZER_FOR = {"law-ai/InLegalTrans-En2Indic-1B": "ai4bharat/indictrans2-en-indic-1B"}
CONTAMINATED = {"law-ai/InLegalTrans-En2Indic-1B"}

DEFAULT_MODELS = [
    "ai4bharat/indictrans2-en-indic-dist-200M",  # what LexBrief uses now
    "ai4bharat/indictrans2-en-indic-1B",
    "law-ai/InLegalTrans-En2Indic-1B",
]

MAX_TOKENS = 256  # IndicTrans2 was trained on segments up to 256 tokens


def load_pairs(limit: int | None) -> pd.DataFrame:
    frames = []
    for name in SUBSETS:
        r = requests.get(MILPAC.format(name), timeout=60)
        r.raise_for_status()
        df = pd.read_excel(io.BytesIO(r.content))
        df["subset"] = name
        frames.append(df)
    df = pd.concat(frames, ignore_index=True)
    df = df[df.src_lang.str.upper().eq("EN") & df.tgt_lang.str.upper().isin(LANGS)]
    df = df.dropna(subset=["src", "tgt"])
    df["src"] = df.src.astype(str).str.strip()
    df["tgt"] = df.tgt.astype(str).str.strip()
    df = df[(df.src != "") & (df.tgt != "")]
    df["lang"] = df.tgt_lang.str.upper()
    if limit:
        df = df.groupby("lang", group_keys=False).head(limit)
    return df.reset_index(drop=True)


def translate(model, tokenizer, ip, texts, tgt, device, batch_size):
    out, too_long = [], 0
    for i in range(0, len(texts), batch_size):
        chunk = texts[i : i + batch_size]
        batch = ip.preprocess_batch(chunk, src_lang="eng_Latn", tgt_lang=tgt)
        enc = tokenizer(batch, truncation=False, padding="longest", return_tensors="pt")
        too_long += int((enc["attention_mask"].sum(dim=1) > MAX_TOKENS).sum())
        enc = tokenizer(batch, truncation=True, max_length=MAX_TOKENS, padding="longest", return_tensors="pt").to(device)
        with torch.inference_mode():
            gen = model.generate(**enc, use_cache=True, min_length=0, max_length=MAX_TOKENS, num_beams=5, num_return_sequences=1)
        decoded = tokenizer.batch_decode(gen, skip_special_tokens=True, clean_up_tokenization_spaces=True)
        out.extend(ip.postprocess_batch(decoded, lang=tgt))
    return out, too_long


def score(hyps, refs):
    return {
        "chrf++": round(sacrebleu.corpus_chrf(hyps, [refs], word_order=2).score, 1),
        "bleu": round(sacrebleu.corpus_bleu(hyps, [refs]).score, 1),
    }


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--models", nargs="+", default=DEFAULT_MODELS)
    p.add_argument("--limit", type=int, default=None, help="pairs per language (quick check)")
    p.add_argument("--batch-size", type=int, default=16)
    args = p.parse_args()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.float16 if device == "cuda" else torch.float32
    df = load_pairs(args.limit)
    print(f"device={device} pairs={len(df)} by language={df.lang.value_counts().to_dict()}", flush=True)
    ip = IndicProcessor(inference=True)

    results = []
    for name in args.models:
        t0 = time.time()
        tokenizer = AutoTokenizer.from_pretrained(TOKENIZER_FOR.get(name, name), trust_remote_code=True)
        model = AutoModelForSeq2SeqLM.from_pretrained(name, trust_remote_code=True, torch_dtype=dtype).to(device).eval()
        for code, tgt in LANGS.items():
            part = df[df.lang == code]
            hyps, too_long = translate(model, tokenizer, ip, part.src.tolist(), tgt, device, args.batch_size)
            part = part.assign(hyp=hyps)
            row = {
                "model": name,
                "lang": code,
                "pairs": len(part),
                "over_256_tokens": too_long,
                "contaminated": name in CONTAMINATED,
                **score(part.hyp.tolist(), part.tgt.tolist()),
                "by_subset": {s: score(g.hyp.tolist(), g.tgt.tolist()) for s, g in part.groupby("subset")},
                "samples": part.head(3)[["src", "tgt", "hyp"]].to_dict("records"),
            }
            results.append(row)
            print(f"{name} EN->{code}: chrF++ {row['chrf++']} BLEU {row['bleu']} ({len(part)} pairs, {too_long} cut at 256 tokens)", flush=True)
        print(f"{name} done in {time.time() - t0:.0f}s", flush=True)
        del model
        if device == "cuda":
            torch.cuda.empty_cache()

    print("RESULTS_JSON_BEGIN")
    print(json.dumps(results, ensure_ascii=False))
    print("RESULTS_JSON_END")


if __name__ == "__main__":
    main()
