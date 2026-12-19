# HostAfrica / DirectAdmin deployment: everything on one subdomain

All apps are served from **https://storeway.shawcrosscargo.com** through one Node.js app (`server.js`, a small gateway).
It does not assume Docker, root access, a custom Nginx configuration, Redis or a permanently running worker.

## URL map

| URL | App |
|---|---|
| `storeway.shawcrosscargo.com/` | Marketing site + merchant onboarding (`web`) |
| `/vendor` | Vendor dashboard |
| `/admin` | Admin dashboard |
| `/courier` | Courier portal |
| `/builder` | Store builder |
| `/store/<store-slug>` | Storefront renderer |
| `/developers` | Developer portal |
| `/docs` | Documentation |
| `/api/v1/...` | API (health check: `/api/v1/health`) |

## Where the code goes

Your subdomain's web root is:

`/home/shawcros/domains/storeway.shawcrosscargo.com/public_html`

**Do not clone the repository into `public_html`.** That folder is web-served, so `.env` files and source could be downloaded. Keep the code outside it:

```
cd /home/shawcros
git clone <your-repo-url> storeway        # -> /home/shawcros/storeway
cp storeway/.env.example storeway/.env     # then edit it
```

`public_html` stays as the subdomain's document root; DirectAdmin's Node.js manager connects the subdomain to the app in `/home/shawcros/storeway`.

## Node.js app settings (DirectAdmin)

- Node.js version: 20.20.2 (or newer 20.x LTS)
- Mode: Production
- Application root: `storeway`
- Application URL: `storeway.shawcrosscargo.com`
- Application startup file: `server.js`
- Environment variables (add in the panel, or put them in `/home/shawcros/storeway/.env`):

```
NODE_ENV=production
DATABASE_URL=mysql://DB_USER:URL_ENCODED_PASSWORD@localhost:3306/DB_NAME
JWT_ACCESS_SECRET=<long random string>
JWT_REFRESH_SECRET=<another long random string>
INTERNAL_API_KEY=<32+ random characters>
CORS_ORIGINS=https://storeway.shawcrosscargo.com
PLATFORM_ROOT_DOMAIN=storeway.shawcrosscargo.com
STOREFRONT_PATH_HOSTS=storeway.shawcrosscargo.com
API_INTERNAL_URL=https://storeway.shawcrosscargo.com/api/v1
```

Do not set `PORT`; the host provides it. Use the exact prefixed database name and user shown by DirectAdmin, and URL-encode special characters in the password.

## Build and deploy

```
cd /home/shawcros/storeway
PUBLIC_URL=https://storeway.shawcrosscargo.com npm run build:shared
npm run db:migrate:deploy
```

Then restart the Node.js app in DirectAdmin.

`build:shared` builds each frontend with its own base path (`/vendor`, `/admin`, ...) and the API address baked in. Run it again whenever the public URL changes.

If the build is killed (shared hosts often cap memory during `next build`), build on your own computer or in CI instead, then upload the repo folder including `node_modules`, `apps/*/dist`, `packages/*/dist` and `apps/*/.next/standalone`. The server must run the same OS and CPU architecture as the build machine (Prisma has native binaries).

## Low-memory hosts: build elsewhere

If `npm install` or the build is killed on the host, build on a machine with more memory (GitHub Codespaces is free) and upload the result:

```
PUBLIC_URL=https://storeway.shawcrosscargo.com npm run package:hosting
```

This creates `../storeway-deploy.tar.gz` and `storeway-database.sql`. Upload the archive to `/home/shawcros`, extract it inside `/home/shawcros/storeway` (`.env` is not included, so yours stays), import `storeway-database.sql` into the database, then restart the Node.js app.

The project ships no Prisma migrations, so `npm run db:migrate:deploy` creates no tables. `storeway-database.sql` creates them once on an empty database.

## How the gateway saves memory

Only the API starts at boot. Every other app starts on its first request (the first visit takes a few seconds) and stops after 10 idle minutes. Tuning variables:

- `ENABLED_APPS`: comma list to serve only some apps, e.g. `api,web,vendor,admin,storefront`
- `EAGER_APPS`: apps started at boot (default `api`)
- `IDLE_MINUTES`: idle time before an app stops (default `10`)
- `INTERNAL_PORT_BASE`: first local port to try (default `43100`); ports are checked before use because other accounts share the server

## Not available on shared hosting

- **Worker, scheduler, realtime:** these long-running services are not started. Use cron jobs instead (DirectAdmin: Cron Jobs):

```
* * * * *    curl -fsS -X POST -H "x-internal-key: YOUR_KEY" https://storeway.shawcrosscargo.com/api/v1/internal/jobs/orders-expire
* * * * *    curl -fsS -X POST -H "x-internal-key: YOUR_KEY" https://storeway.shawcrosscargo.com/api/v1/internal/jobs/inventory-release
*/15 * * * * curl -fsS -X POST -H "x-internal-key: YOUR_KEY" https://storeway.shawcrosscargo.com/api/v1/internal/jobs/domains-recheck
```

- **Redis:** do not assume it is installed. Disable Redis-backed queues/cache or use a managed Redis service.
- **WebSockets:** the gateway does not proxy them, so live features (order tracking, builder collaboration, chat) are unavailable.
- **Custom customer domains with automatic HTTPS:** need an edge proxy such as Caddy on a VPS. Here, stores open at `storeway.shawcrosscargo.com/store/<store-slug>`.
- Confirm that the plan allows enough memory, processes and outbound connections. If it does not, keep this monorepo and move the API and storefront (or everything) to a VPS.

## Production safety checklist

1. Keep testing data and production data separate.
2. Use a dedicated database and a least-privilege database user.
3. HTTPS must be active on the subdomain before enabling secure cookies.
4. Set exact CORS origins; never `*` with credentials.
5. Use strong unique JWT/internal secrets and rotate them if exposed.
6. Back up MariaDB and test restoration before migrations.
7. Run migrations once as a deployment step, not from every app process.
8. Check `/api/v1/health`, the logs, memory limits and restart behaviour after deployment.
