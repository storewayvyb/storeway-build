#!/usr/bin/env bash
# Writes a production .env for a new host and domain, with fresh random secrets.
#   bash tools/deploy/make-env.sh https://your-domain.com DB_USER DB_PASSWORD DB_NAME [DB_HOST]
# Then copy the printed content into /home/<account>/storeway/.env on the server (it is never packaged).
set -euo pipefail
cd "$(dirname "$0")/../.."
URL="${1:?public URL, e.g. https://shop.example.com}"; DBU="${2:?database user}"; DBP="${3:?database password}"; DBN="${4:?database name}"; DBH="${5:-localhost}"
URL="${URL%/}"; HOST="${URL#*://}"; HOST="${HOST%%/*}"
rnd() { openssl rand -hex 32; }
enc() { python3 -c 'import sys,urllib.parse as u;print(u.quote(sys.argv[1],safe=""))' "$1"; }
cat > .env <<EOF
NODE_ENV=production
DATABASE_URL=mysql://$DBU:$(enc "$DBP")@$DBH:3306/$DBN
API_BASE_URL=$URL/api
CORS_ORIGINS=$URL
TRUST_PROXY=2
JWT_ACCESS_SECRET=$(rnd)
INTERNAL_API_KEY=$(rnd)
HERO_UPLOAD_TOKEN=$(rnd)
PLATFORM_ROOT_DOMAIN=$HOST
STOREFRONT_PATH_HOSTS=$HOST
API_INTERNAL_URL=$URL/api/v1
EOF
cat .env
echo
echo "Copy the lines above into .env on the server. Never share them."
echo "Hero video upload: open $URL/media/upload and paste HERO_UPLOAD_TOKEN when asked."
