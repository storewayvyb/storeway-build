#!/usr/bin/env bash
# Build everything for single-subdomain hosting.
#   PUBLIC_URL=https://storeway.shawcrosscargo.com bash tools/deploy/build-shared-hosting.sh
# NEXT_PUBLIC_* values and basePath are baked in at build time, so each app is built with its own path.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${PUBLIC_URL:?Set PUBLIC_URL, e.g. https://storeway.shawcrosscargo.com}"
PUBLIC_URL="${PUBLIC_URL%/}"
export NEXT_PUBLIC_API_URL="$PUBLIC_URL/api/v1"

# CloudLinux's Node.js selector can leave node_modules as a symlink; npm needs a real folder here.
if [ -L node_modules ]; then rm node_modules; fi
if [ -f package-lock.json ]; then npm ci; else npm install; fi
npm run db:generate
# shared packages and the API
npx turbo run build --filter='./packages/*' --filter=@storeway/api

declare -A BASE=(
  [web]="" [vendor]=/vendor [admin]=/admin [courier]=/courier
  [builder]=/builder [storefront]=/store [developer-portal]=/developers [docs]=/docs
)
for app in "${!BASE[@]}"; do
  echo "==> building $app (basePath '${BASE[$app]}')"
  NEXT_PUBLIC_BASE_PATH="${BASE[$app]}" npm run build -w "@storeway/$app"
  out="apps/$app/.next/standalone/apps/$app"
  mkdir -p "$out/.next"
  rm -rf "$out/.next/static" "$out/public"
  cp -r "apps/$app/.next/static" "$out/.next/static"
  if [ -d "apps/$app/public" ]; then cp -r "apps/$app/public" "$out/public"; fi
done
echo "Build complete. Restart the Node.js app in DirectAdmin."
