# Rooler presentation

A clicker-driven product deck for carrier customers, built from the **real app
components** of `rooler_apps/apps/web` rendering recorded, masked API data.

## Run

```sh
pnpm install
pnpm dev                 # http://localhost:3200/deck
```

Keys: → / Space / click = next beat · ← = back · F = fullscreen · N = presenter notes.
The position is in the URL (`/deck#3.1` = slide 3, beat 2).

## How it works

- `pnpm sync` copies the app's `shared/ entities/ features/ widgets/ types/`, its
  `globals.css`, `public/` and the route pages the deck uses, then lays
  `overlay/` on top. Re-run it when the app changes. Never edit the copied
  folders — change the app, or add an overlay file.
- `overlay/shared/api/client.ts` replaces the app's API client: requests are
  answered by `mock/adapter.ts` from `public/mock/` (recorded responses).
- `shims/` stands in for WorkOS sign-in; `deck/presentation-providers.tsx` seeds
  the auth/me cache (all permissions, all features) and the `/acme-inc` tenancy.
- Each app page also renders on its own at `localhost:3200/acme-inc/<same path as the app>`.
  Slides embed those pages in iframes (`deck/ui/app-screen.tsx`) and drive them through
  `deck/embed-bridge.tsx` (click, hover, scroll on a beat).
- Slides: `deck/slides/`, engine: `deck/engine/`, bento + headings: `deck/ui/bento.tsx`.

## Data

```sh
node scripts/recorder/login.mjs                  # once: sign in to the local app (localhost:3000)
node scripts/recorder/record.mjs <name> <url>    # record one page's API responses → .recorder/raw/
node scripts/mask-fixtures.mjs .recorder/raw     # mask names/companies/phones/emails → public/mock/
node scripts/fixups.mjs                          # reorder recorded data for the deck (calendar week)
```

Record pages one at a time (parallel runs on one profile log the session out).
`.recorder/` holds the session and unmasked data and is gitignored.

## Deploy

The deck is served by Cloudflare Workers at https://present.rooler.ai; a push to `main` builds and publishes it.

- Build command: `pnpm run build:cloudflare` (`scripts/build-cloudflare.mjs`): plain files in `out/`, only `/deck`.
  The app's own pages (`app/[org]`, `app/hiring`) need a server and are left out; the slides do not use them.
- Deploy command: `npx wrangler deploy` (`wrangler.jsonc`). `worker/index.ts` serves the videos in parts, which Safari needs.
- `pnpm build` + `pnpm start` still give the whole project with a server.
