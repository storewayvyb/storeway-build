#!/usr/bin/env bash
# Installs ~/storeway-deploy.tar.gz over the live app. Backs up first. Never touches .env, media/, data/ or the database.
#   bash apply-update.sh [app-dir] [archive]
set -euo pipefail
APP="${1:-$HOME/storeway}"
TAR="${2:-$HOME/storeway-deploy.tar.gz}"
[ -f "$TAR" ] || { echo "Archive not found: $TAR (upload it first)"; exit 1; }
[ -f "$APP/server.js" ] || { echo "$APP does not look like your Storeway folder (no server.js)"; exit 1; }
echo "==> checking the archive"
gzip -t "$TAR" || { echo "The upload is incomplete or corrupt. Upload it again. Nothing was changed."; exit 1; }
BK="$HOME/storeway-backup-$(date +%Y%m%d-%H%M%S).tar.gz"
echo "==> backing up the live app to $BK"
tar czf "$BK" -C "$APP" . || { rm -f "$BK"; echo "Backup failed (disk full?). Nothing was changed."; exit 1; }
trap 'echo; echo "UPDATE FAILED. Restore with:"; echo "  tar xzf $BK -C $APP && touch $APP/tmp/restart.txt"' ERR
echo "==> installing the new version"
rm -rf "$APP"/apps/*/.next "$APP"/apps/api/dist
tar xzf "$TAR" -C "$APP" --exclude=./.env --exclude=./media --exclude=./data
echo "==> updating the database"
command -v node >/dev/null 2>&1 || { [ -f "$HOME/nodevenv/storeway/20/bin/activate" ] && . "$HOME/nodevenv/storeway/20/bin/activate"; } || true
if command -v node >/dev/null 2>&1 && [ -f "$APP/tools/deploy/migrate-email-verification.js" ]; then
  ( cd "$APP" && node tools/deploy/migrate-email-verification.js ) || { echo "Database step failed (see above). Fix it and run:  cd $APP && node tools/deploy/migrate-email-verification.js"; exit 1; }
else
  echo "node was not found. Run this once:  source ~/nodevenv/storeway/20/bin/activate && cd $APP && node tools/deploy/migrate-email-verification.js"
fi
echo "==> restarting"
mkdir -p "$APP/tmp" && touch "$APP/tmp/restart.txt"
echo "Done. If the site looks wrong, roll back with:"
echo "  tar xzf $BK -C $APP && touch $APP/tmp/restart.txt"
