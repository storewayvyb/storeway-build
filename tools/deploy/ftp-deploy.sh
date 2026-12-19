#!/usr/bin/env bash
# Build and package Storeway in Codespaces, then upload the archive to the server by FTP.
#   export FTP_HOST=ftp.example.com FTP_USER=your-user FTP_PASS='your-password'   (never commit these)
#   PUBLIC_URL=https://storeway.shawcrosscargo.com bash tools/deploy/ftp-deploy.sh
# Optional: FTP_DIR (remote folder, default the FTP root, which is usually your home folder),
#           FTP_TLS=0 (plain FTP if your host has no TLS), FTP_INSECURE=1 (accept a mismatched certificate),
#           SKIP_BUILD=1 (upload an existing archive), UPLOAD_DB=1 (also upload storeway-database.sql, first deploy only).
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${FTP_HOST:?Set FTP_HOST}" "${FTP_USER:?Set FTP_USER}" "${FTP_PASS:?Set FTP_PASS}"
DIR="${FTP_DIR:-/}"; DIR="${DIR%/}/"
TAR="$(cd .. && pwd)/storeway-deploy.tar.gz"

if [ "${SKIP_BUILD:-0}" != 1 ]; then
  : "${PUBLIC_URL:?Set PUBLIC_URL, e.g. https://storeway.shawcrosscargo.com}"
  npm run package:hosting
fi
[ -f "$TAR" ] || { echo "Archive not found: $TAR"; exit 1; }

# Credentials go in a private temporary file, not on the command line.
NETRC="$(mktemp)"; trap 'rm -f "$NETRC"' EXIT; chmod 600 "$NETRC"
printf 'machine %s login %s password %s\n' "$FTP_HOST" "$FTP_USER" "$FTP_PASS" > "$NETRC"
OPTS=(--netrc-file "$NETRC" --ftp-create-dirs --fail --show-error --progress-bar)
[ "${FTP_TLS:-1}" = 1 ] && OPTS+=(--ssl-reqd)
[ "${FTP_INSECURE:-0}" = 1 ] && OPTS+=(--insecure)

upload() { echo "==> uploading $(basename "$1") ($(du -h "$1" | cut -f1))"; curl "${OPTS[@]}" -T "$1" "ftp://$FTP_HOST$DIR"; }
upload "$TAR"
[ "${UPLOAD_DB:-0}" = 1 ] && upload storeway-database.sql

echo "Uploaded. On the server: extract storeway-deploy.tar.gz inside ~/storeway (File Manager > Extract,"
echo "or: bash ~/storeway/tools/deploy/apply-update.sh), then restart the Node.js app."
