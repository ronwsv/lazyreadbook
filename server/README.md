# Servidor TTS (Kokoro) — Lazy Book

Gera a narração com **Kokoro 82M** em CPU e serve com **cache em disco**. O cliente
pede uma frase por vez e toca enquanto já busca a próxima → leitura contínua. Vozes
em **pt-BR e vários sotaques** (en-US, en-GB, es, fr, it).

## Rodar local (teste)

```bash
cd server
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# baixe o modelo (uma vez) para esta pasta:
curl -L -o kokoro-v1.0.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -L -o voices-v1.0.bin  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin

uvicorn main:app --host 0.0.0.0 --port 8080
```

`espeak-ng` é necessário para a fonemização. No Debian/Ubuntu da VPS:
`sudo apt install -y espeak-ng`. (O `kokoro-onnx` recente costuma trazer o
`espeakng-loader`; instale o pacote do sistema se der erro de fonemas.)

Teste: `curl -X POST localhost:8080/tts -H 'content-type: application/json' -d '{"text":"Olá, tudo bem?","voice":"pf_dora"}' --output teste.wav`

## Deploy na VPS Hostinger (Ubuntu, 8 GB, CPU) — turnkey com HTTPS

O app está em HTTPS; o navegador bloqueia chamar HTTP (mixed content). Por isso o
servidor **precisa** de HTTPS. O caminho mais simples é o **Caddy**, que emite e
renova o certificado Let's Encrypt sozinho. Tudo está em `server/deploy/`.

**Pré-requisito:** um subdomínio (ex. `tts.seudominio.com`) com registro **A**
apontando para o **IP da VPS**. Sem DNS resolvendo, o certificado não é emitido.

```bash
# na VPS, como root:
sudo git clone <URL_DO_REPO> /opt/lazytts
sudo bash /opt/lazytts/server/deploy/setup.sh tts.seudominio.com
# testa:
curl https://tts.seudominio.com/health
```

O `setup.sh` (idempotente) instala pacotes, cria o venv, baixa o modelo, sobe o
serviço systemd (`lazytts`) e configura o Caddy. Arquivos: `deploy/lazytts.service`,
`deploy/Caddyfile`, `deploy/setup.sh`.

**Caddy compartilhado:** se a VPS já serve outros sites pelo Caddy, o script **anexa**
o bloco deste domínio ao `/etc/caddy/Caddyfile` (com backup e `caddy validate` antes
do reload) — **nunca** sobrescreve. Se a config ficar inválida, ele restaura o backup
e aborta sem recarregar.

Depois, **no app**: `VITE_TTS_URL=https://tts.seudominio.com` no `.env` e refaça
`npm run build` + deploy do hosting.

## Variáveis de ambiente

| Var | Padrão | Para quê |
|-----|--------|----------|
| `TTS_CACHE` | `cache` | pasta do cache de áudio |
| `TTS_ALLOW_ORIGIN` | `*` | origem(ns) CORS; **restrinja ao app em produção** |
| `TTS_CONCURRENCY` | `2` | gerações simultâneas (suba com mais núcleos) |
| `FIREBASE_PROJECT_ID` | — | se definido, **exige** o ID token do Firebase (proteção contra abuso) |
| `KOKORO_MODEL` / `KOKORO_VOICES` | arquivos locais | caminho do modelo e das vozes |

## Segurança (ler antes de expor)

- **Ative `FIREBASE_PROJECT_ID`** em produção. Sem ele o `/tts` é aberto e qualquer
  um pode queimar CPU da sua VPS. Com ele, só usuários logados no app passam.
- CORS restrito à origem do app barra abuso via navegador, mas não via `curl` — por
  isso o token acima importa. Rate-limit no nginx é um reforço recomendado.

## Escala (quando precisar, não agora)

Para **várias instâncias** do servidor, troque o cache de disco por um volume
compartilhado ou objeto (S3) e use **Redis** como fila/cache compartilhado. Para
**pré-gerar o livro inteiro** em segundo plano (liberar o cap. 1 na hora), um worker
puxando de uma fila (RQ/Celery) — ver PRD §16.2. Hoje, streaming + cache em disco
bastam para alguns usuários.
