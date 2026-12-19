#!/usr/bin/env bash
set -euo pipefail
[ -f .env ] || cp .env.example .env
npm install
docker compose up -d mariadb redis mailpit minio
npm run db:generate
npm run db:migrate
npm run db:seed
echo "Storeway local environment is ready. Run: npm run dev"
