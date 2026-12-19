#!/usr/bin/env bash
# Saves your email (SMTP) settings into .env. The password is typed hidden and never printed.
#   bash tools/deploy/set-mail.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
touch .env
read -rp "Mail server host (e.g. mail.shawcrosscargo.com): " H
read -rp "Port [465]: " P; P="${P:-465}"
read -rp "Mailbox / username (e.g. no-reply@shawcrosscargo.com): " U
read -rsp "Mailbox password (hidden): " W; echo
read -rp "Send emails from [Storeway <$U>]: " F; F="${F:-Storeway <$U>}"
case "$W$H$U$F" in *$'\n'*|*'"'*) echo "Quotes are not allowed in these values."; exit 1;; esac
for k in SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS MAIL_FROM SMTP_SECURE; do sed -i "/^$k=/d" .env; done
{ printf '\nSMTP_HOST="%s"\nSMTP_PORT="%s"\nSMTP_USER="%s"\nSMTP_PASS="%s"\nMAIL_FROM="%s"\n' "$H" "$P" "$U" "$W" "$F"; } >> .env
chmod 600 .env
mkdir -p tmp && touch tmp/restart.txt
echo "Saved. Press Restart on the Node.js app, then use 'Send test email' in Admin > Settings > Security."
