"""Funções puras do servidor TTS (sem dependências pesadas) — testadas em selfcheck.py."""
import hashlib

# voz -> (idioma/sotaque, rótulo). Mantido em sincronia com src/lib/ttsServer.ts.
VOICES = {
    "pf_dora": ("pt-br", "Português BR — Dora (F)"),
    "pm_alex": ("pt-br", "Português BR — Alex (M)"),
    "af_heart": ("en-us", "English US — Heart (F)"),
    "am_michael": ("en-us", "English US — Michael (M)"),
    "bf_emma": ("en-gb", "English UK — Emma (F)"),
    "em_alex": ("es", "Español — Alex (M)"),
    "ff_siwis": ("fr-fr", "Français — Siwis (F)"),
    "if_sara": ("it", "Italiano — Sara (F)"),
}


def voice_lang(voice: str) -> str:
    """Idioma a passar ao Kokoro para a voz dada. Levanta KeyError se desconhecida."""
    return VOICES[voice][0]


def cache_key(text: str, voice: str, speed: float) -> str:
    """Chave de cache estável para (texto, voz, velocidade). speed arredondado p/ 2 casas."""
    return hashlib.sha256(f"{voice}|{speed:.2f}|{text}".encode("utf-8")).hexdigest()
