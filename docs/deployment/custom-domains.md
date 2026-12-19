# Custom store domains

## How it works
1. A merchant adds `shop.mybrand.com` in the dashboard (Domains). We give them two DNS records:
   a TXT record that proves they control the domain, and a CNAME (or A records for a bare domain) that sends visitors to us.
2. We look the records up on public DNS servers. TXT found = ownership proven (status "verified").
   Traffic reaches us too = "active". A scheduler job re-checks every 15 minutes.
3. The edge server gets a free HTTPS certificate the first time someone visits, but only after asking
   the API `GET /v1/internal/tls/allow?domain=...`. The API says yes only for proven domains and real store subdomains.
4. The storefront asks the API which store owns the visited host (`/v1/internal/domains/resolve`), then serves that store
   at the top level (`/cart`, `/products/shirt`). If the store has a main address, other addresses redirect to it (308).

## Settings
| Variable | Used by | Meaning |
|---|---|---|
| PLATFORM_ROOT_DOMAIN | API, storefront, edge | e.g. storeway.app (use `localhost` for local work) |
| DOMAIN_CNAME_TARGET | API | where customers point subdomains. Default `stores.<root>` |
| DOMAIN_A_RECORDS | API | comma separated server IPs for bare domains (empty = CNAME/ALIAS only) |
| INTERNAL_API_KEY | API, storefront, scheduler, edge | 32+ characters, shared secret for the internal routes |
| API_INTERNAL_URL | storefront, scheduler | address of the API as seen from those apps |
| STOREFRONT_PATH_HOSTS | storefront | hosts where the store is chosen by path (`/demo/cart`) instead of by domain. Default `localhost,127.0.0.1` |
| DNS_SERVERS | API | resolvers used for checks. Default `1.1.1.1,8.8.8.8` |
| ACME_EMAIL | edge | contact for certificate notices |

## Running it on a VPS or cloud server (full automation)
Use `infrastructure/caddy` (Caddy + `docker-compose.edge.yml`). Point `*.yourdomain` and `stores.yourdomain` at the server.
Everything else, including certificates for customer domains, then happens by itself.

## Running it on shared hosting (HostAfrica + DirectAdmin)
Shared hosting does not let us run our own web server on ports 80 and 443, so the automatic certificate step cannot
run there. What still works: the dashboard, DNS verification, store routing and redirects.

1. Run the storefront on `storefront.yourdomain` and set `STOREFRONT_PATH_HOSTS=storefront.yourdomain`,
   so stores open at `storefront.yourdomain/<store>/...` (no wildcard subdomains needed). This is the recommended initial HostAfrica testing mode.
2. Background jobs: there is no always-on scheduler. Add three cron jobs in DirectAdmin (Cron Jobs):
   ```
   * * * * *    curl -fsS -X POST -H "x-internal-key: YOUR_KEY" https://api.yourdomain/v1/internal/jobs/orders-expire
   * * * * *    curl -fsS -X POST -H "x-internal-key: YOUR_KEY" https://api.yourdomain/v1/internal/jobs/inventory-release
   */15 * * * * curl -fsS -X POST -H "x-internal-key: YOUR_KEY" https://api.yourdomain/v1/internal/jobs/domains-recheck
   ```
3. A customer domain must be attached to the storefront by hand in DirectAdmin (domain pointer or alias to the storefront app)
   and given a Let's Encrypt certificate there. The dashboard still tells the merchant when DNS is right.
   For real custom-domain traffic, plan to move the storefront and API to a small VPS with the Caddy setup above.

## Trying it locally
Set `PLATFORM_ROOT_DOMAIN=localhost`. Browsers send `demo.localhost` to your machine, so
`http://demo.localhost:3005` shows the store `demo` without any DNS or certificates.
Real custom domains need a public server, because DNS and Let's Encrypt must reach it.

## Notes
- If a customer uses Cloudflare, the record must be "DNS only" (grey cloud), or our DNS check cannot see where it points.
- A domain can belong to only one store. An unproven claim older than 7 days no longer blocks the real owner.
