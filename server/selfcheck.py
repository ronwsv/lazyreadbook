"""Testa as funções puras de tts_core (não precisa do modelo). Rode: python selfcheck.py"""
from tts_core import VOICES, cache_key, voice_lang


def main():
    assert voice_lang("pf_dora") == "pt-br"
    assert voice_lang("bf_emma") == "en-gb"
    try:
        voice_lang("inexistente")
        raise AssertionError("deveria ter levantado KeyError")
    except KeyError:
        pass

    k1 = cache_key("oi mundo", "pf_dora", 1.0)
    assert k1 == cache_key("oi mundo", "pf_dora", 1.0)  # estável
    assert k1 != cache_key("oi mundo", "pm_alex", 1.0)  # muda com a voz
    assert k1 != cache_key("oi mundo", "pf_dora", 1.5)  # muda com a velocidade
    assert cache_key("oi", "pf_dora", 1.0) == cache_key("oi", "pf_dora", 1.004)  # 2 casas
    assert len(k1) == 64

    assert "pf_dora" in VOICES and "pm_alex" in VOICES  # pt-BR presentes
    print("ok:", len(VOICES), "vozes,", "cache/lang validados")


if __name__ == "__main__":
    main()
