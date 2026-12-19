#!/usr/bin/env bash
# Build on a machine with enough memory (for example GitHub Codespaces) and package the result
# for a low-memory shared host.
#   PUBLIC_URL=https://storeway.shawcrosscargo.com npm run package:hosting
# Creates ../storeway-deploy.tar.gz (built apps + production dependencies) and storeway-database.sql.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${PUBLIC_URL:?Set PUBLIC_URL, e.g. https://storeway.shawcrosscargo.com}"

bash tools/deploy/build-shared-hosting.sh

echo "==> creating storeway-database.sql (all tables, plus the extra MariaDB constraints)"
rm -f storeway-database.sql
( cd packages/database && DATABASE_URL="mysql://user:pass@localhost:3306/db" \
  npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema --script ) > storeway-database.sql
echo >> storeway-database.sql
cat packages/database/prisma/sql/constraints.sql >> storeway-database.sql
test -s storeway-database.sql

echo "==> keeping production dependencies only"
npm prune --omit=dev
# Each Next.js app is self-contained in .next/standalone, and the API does not use these.
rm -rf node_modules/next node_modules/@next node_modules/react node_modules/react-dom node_modules/@swc

echo "==> packing"
OUT="$(cd .. && pwd)/storeway-deploy.tar.gz"
tar czf "$OUT" --exclude=.git --exclude=.env --exclude=node_modules/.cache --exclude='apps/*/.next/cache' .
ls -lh "$OUT"
echo "Done: $OUT"
