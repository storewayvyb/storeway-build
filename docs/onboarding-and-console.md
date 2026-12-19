# Storeway: onboarding steps, nav and hero video (Next.js)

Copy `apps/web/src` into your repo. It merges with existing folders, except `app/page.tsx`, which replaces the stub (add your other home sections inside it).

## Onboarding, one URL per step
/start/onboarding/account, business, products, payments, theme, launch
- `/start/onboarding` redirects to `account`
- `app/start/onboarding/layout.tsx` keeps the glass card, stepper and live preview mounted while only the step content slides
- answers live in `features/merchant-onboarding/context.tsx` and survive refresh (sessionStorage)
- completed steps in the stepper are links, so people can jump back
- wire your API calls into `go()` in `Shell.tsx`; `FINISH_HREF` is `/vendor`

## Navigation
`features/home-sections/SiteNav.tsx` (desktop pill bar, mobile full-screen menu with circular reveal, light / device / dark switch, section highlighting for ids `why`, `start`, `pricing`, `switch`). Pass `logoSrc` to use your logo image.

## Hero with uploadable background video
- Hero: `features/home-sections/Hero.tsx`. With no upload it shows an animated green and gold gradient.
- Upload page: `/media/upload` (not indexed). Choose a video (MP4 H.264 or WebM, max 40 MB) and an optional poster image.
- Server env vars:
  - `HERO_UPLOAD_TOKEN`: a long random string; uploads are disabled without it
  - `MEDIA_DIR`: a folder OUTSIDE the repo, for example `/home/USER/storeway-media`, so redeploys do not delete uploads
- The video is served by `app/media/hero/route.ts` with Range support so iPhones can play it.
- It pauses when scrolled off screen, and stays paused for visitors with reduced motion or Data Saver on.
- Compress before uploading (1080p, 10 to 20 s, no audio, under 8 MB):
  `ffmpeg -i in.mp4 -an -vf scale=-2:1080 -c:v libx264 -crf 28 -preset slow -movflags +faststart hero.mp4`

---

# Admin console (apps/admin)

Copy `apps/admin/src` into your repo. Pages live in the `(console)` route group, so the sidebar, top bar and command palette wrap every page.

| Sidebar item | Route |
|---|---|
| Dashboard | /overview |
| Tenants / Stores | /merchants |
| Subscriptions | /subscriptions |
| Transactions | /payments |
| Analytics | /analytics |
| Marketing | /marketing |
| Customers | /customers |
| Support Tickets | /support-tickets |
| Settings | /platform-settings (tabs: #general #branding #payments #plans #notifications #security) |
| Integrations | /integrations |
| Reports | /reports |
| Activity Logs | /audit-logs |

- `/` redirects to `/overview`. Add `analytics` and `marketing` folders if your scaffold does not have them (they are included).
- Search (Ctrl or Cmd + K) jumps to any page. On phones the sidebar becomes a slide-in drawer.
- All numbers come from `features/console/data.ts` (sample data). Replace the arrays with calls to your API; the tables, charts and filters already work on whatever rows you pass in.
- Settings keeps changes in the page and shows a Save bar. Wire the `save()` function in `Settings.tsx` to `PATCH /v1/admin/settings`.
- `ADMIN_USER` in `data.ts` controls the name in the top bar and greeting.
- The theme choice uses the same `sw-theme` storage key as the marketing site, so both stay in sync.
