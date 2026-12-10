"""
Servidor TTS do Lazy Book: gera áudio com Kokoro (CPU) e serve com cache em disco.

Fluxo: o cliente pede uma FRASE por vez (/tts); o servidor gera (ou devolve do
cache) e o cliente toca enquanto já pede a próxima — leitura contínua e fluida.
O cache por hash do conteúdo faz usuários que abrem o mesmo livro compartilharem
o áudio já gerado (dedup — ver PRD §16).
"""
import asyncio
import logging
import os
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

import soundfile as sf

from tts_core import VOICES, cache_key, voice_lang

CACHE = Path(os.environ.get("TTS_CACHE", "cache"))
CACHE.mkdir(parents=True, exist_ok=True)
# Em produção, restrinja à origem do app (ex.: https://lazyreadbook-d3991.web.app).
ORIGINS = [o.strip() for o in os.environ.get("TTS_ALLOW_ORIGIN", "*").split(",")]
CONCURRENCY = int(os.environ.get("TTS_CONCURRENCY", "2"))
PROJECT = os.environ.get("FIREBASE_PROJECT_ID")  # se definido, exige token do Firebase

app = FastAPI(title="LazyBook TTS")
app.add_middleware(
    CORSMiddleware, allow_origins=ORIGINS, allow_methods=["*"], allow_headers=["*"]
)

_sem = asyncio.Semaphore(CONCURRENCY)  # limita gerações simultâneas (CPU é o gargalo)
_kokoro = None


def kokoro():
    """Carrega o modelo uma vez, na primeira geração (boot rápido do servidor)."""
    global _kokoro
    if _kokoro is None:
        from kokoro_onnx import Kokoro

        _kokoro = Kokoro(
            os.environ.get("KOKORO_MODEL", "kokoro-v1.0.onnx"),
            os.environ.get("KOKORO_VOICES", "voices-v1.0.bin"),
        )
    return _kokoro


_greq = None


def verify(authorization: str | None):
    """Valida o ID token do Firebase quando FIREBASE_PROJECT_ID está definido."""
    if not PROJECT:
        return
    global _greq
    token = (authorization or "").removeprefix("Bearer ").strip()
    try:
        from google.auth.transport import requests as grequests
        from google.oauth2 import id_token

        if _greq is None:
            _greq = grequests.Request()
        # verify_firebase_token lança em caso de falha (assinatura, aud, exp/iat);
        # clock_skew tolera pequeno desvio de relógio entre VPS e Google.
        id_token.verify_firebase_token(
            token, _greq, audience=PROJECT, clock_skew_in_seconds=10
        )
    except Exception as e:
        # loga a causa real (antes era engolida) — aparece em `journalctl -u lazytts`
        logging.getLogger("uvicorn.error").warning("verify token falhou: %r", e)
        raise HTTPException(status_code=401, detail="token inválido")


class TTSReq(BaseModel):
    text: str
    voice: str = "pf_dora"
    speed: float = 1.0


@app.get("/health")
def health():
    return {"ok": True, "model_loaded": _kokoro is not None}


@app.get("/voices")
def voices():
    return [{"id": k, "lang": v[0], "label": v[1]} for k, v in VOICES.items()]


@app.post("/tts")
async def tts(req: TTSReq, authorization: str | None = Header(default=None)):
    verify(authorization)
    text = req.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="texto vazio")
    if req.voice not in VOICES:
        raise HTTPException(status_code=400, detail="voz desconhecida")
    speed = min(2.0, max(0.5, req.speed))

    path = CACHE / f"{cache_key(text, req.voice, speed)}.wav"
    if not path.exists():
        lang = voice_lang(req.voice)
        async with _sem:
            # inferência é bloqueante (CPU) — fora do event loop para não travar o servidor
            samples, sr = await asyncio.to_thread(
                lambda: kokoro().create(text, voice=req.voice, speed=speed, lang=lang)
            )
        tmp = path.with_suffix(".tmp.wav")
        sf.write(str(tmp), samples, sr)
        tmp.replace(path)  # escrita atômica: nunca serve um .wav meio-escrito
    return FileResponse(str(path), media_type="audio/wav")
