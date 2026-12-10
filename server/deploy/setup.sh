#!/usr/bin/env bash
# Deploy do servidor TTS na VPS (Ubuntu/Debian) com HTTPS automático via Caddy.
# Idempotente: pode rodar de novo para atualizar. Rode como root, de dentro do repo.
#
#   sudo bash server/deploy/setup.sh tts.seu-dominio.com
#
# Pré-requisito: um registro A de tts.seu-dominio.com apontando para o IP da VPS
# (o Caddy só emite o certificado quando o DNS já resolve para esta máquina).
set -euo pipefail

DOMAIN="${1:-}"
[ -n "$DOMAIN" ] || { echo "uso: sudo bash server/deploy/setup.sh <dominio>"; exit 1; }

APP_DIR=/opt/lazytts
SRV_DIR="$APP_DIR/server"
MODEL_BASE=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0

echo "== pacotes do sistema =="
apt-get update -y
apt-get install -y espeak-ng python3-venv python3-pip curl debian-keyring debian-archive-keyring apt-transport-https

echo "== código em $APP_DIR =="
# Espera o repo já clonado em /opt/lazytts (git clone <repo> /opt/lazytts).
[ -d "$SRV_DIR" ] || { echo "ERRO: $SRV_DIR não existe. Clone o repo em $APP_DIR primeiro."; exit 1; }
cd "$SRV_DIR"

echo "== venv + dependências =="
[ -d .venv ] || python3 -m venv .venv
./.venv/bin/pip install -q -U pip
./.venv/bin/pip install -q -r requirements.txt

echo "== modelo Kokoro (uma vez) =="
[ -f kokoro-v1.0.onnx ] || curl -L -o kokoro-v1.0.onnx "$MODEL_BASE/kokoro-v1.0.onnx"
[ -f voices-v1.0.bin ]  || curl -L -o voices-v1.0.bin  "$MODEL_BASE/voices-v1.0.bin"

# www-data precisa ler o código/modelo e escrever o cache
mkdir -p "$SRV_DIR/cache"
chown -R www-data:www-data "$SRV_DIR/cache"

echo "== serviço systemd =="
cp "$SRV_DIR/deploy/lazytts.service" /etc/systemd/system/lazytts.service
systemctl daemon-reload
systemctl enable --now lazytts
systemctl restart lazytts

echo "== Caddy: ANEXA o site (nunca sobrescreve o Caddyfile — pode haver outros sites) =="
if ! command -v caddy >/dev/null 2>&1; then
	curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
	curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
	apt-get update -y
	apt-get install -y caddy
fi
CADDYFILE=/etc/caddy/Caddyfile
touch "$CADDYFILE"
if grep -qF "$DOMAIN" "$CADDYFILE"; then
	echo "  já há um bloco para $DOMAIN — Caddyfile intacto."
else
	cp -a "$CADDYFILE" "$CADDYFILE.bak.$(date +%s)"   # backup antes de mexer
	{ echo; sed "s/tts.seu-dominio.com/$DOMAIN/" "$SRV_DIR/deploy/Caddyfile"; } >> "$CADDYFILE"
	# valida ANTES de aplicar; se inválido, restaura o backup e aborta sem recarregar
	if ! caddy validate --adapter caddyfile --config "$CADDYFILE"; then
		echo "  config inválida — restaurando backup e abortando (Caddy NÃO recarregado)."
		cp -a "$(ls -t "$CADDYFILE".bak.* | head -1)" "$CADDYFILE"
		exit 1
	fi
fi
systemctl reload caddy   # reload é zero-downtime e rejeita config inválida (mantém a antiga no ar)

echo
echo "OK. Teste:  curl https://$DOMAIN/health"
echo "Depois, no app: VITE_TTS_URL=https://$DOMAIN  e refaça build + deploy do hosting."
