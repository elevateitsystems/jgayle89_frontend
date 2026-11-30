# Mission: SITREP — Phase 1 Frontend

Frontend-only prototype of the Mission: SITREP veteran community directory.
**No backend, database, real auth or payments.** All data is fictional sample data kept in
`src/data` and persisted to `localStorage` so add / edit / delete demos survive reloads.

> Later updates (membership, business tools and the Phase 2 review) are documented in
> [docs/membership-and-business-frontend.md](docs/membership-and-business-frontend.md); where this file differs, that one is current.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # production check
npm run lint
npm test           # node:test unit + data-integrity tests (no extra dependencies)
```

Requires Node 20+.

## Brand assets

- `public/logo.png` — the official logo (supplied artwork, trimmed of its empty transparent border and resized for the web). Rendered untouched by `src/components/brand/logo.tsx`; always place it on a light surface.
- `public/logo-original.png` — the untouched original file.
- `src/app/icon.png`, `src/app/apple-icon.png` — favicons cropped from the logo's crosshair-pin emblem.
- Palette tokens live in `src/app/globals.css` (olive + sand scales).

## Access model (frontend only)

Four access groups, defined in `src/lib/permissions.ts` (one source of truth for nav **and** route guards):

| Group | What they get |
| --- | --- |
| **Guest** | Public browsing only: home, directory (search, filters, map/list), business profiles, events, login/register. Admin routes show "Sign in required". |
| **Registered user** | Same public site plus `/account` (profile). Two *types* — **Veteran / Military** (with branch) and **Civilian** — are profile attributes, **not** roles. `/admin` is denied. |
| **Staff** | Dashboard, plus only the sections their assigned permissions allow: `businesses.manage`, `photos.upload`, `csv.import`, `events.manage`. |
| **Admin** | Everything, plus admin-only sections: Categories, Users, Staff & permissions, Settings. |

Resources / Appointments / Orders permissions are intentionally **not defined yet** (later phases) — add them to
`PHASE1_PERMISSIONS` when those phases ship. Later-phase features that already exist in the code are switched off in
`siteConfig.features` (currently the veteran benefits directory: its routes 404 and it is not linked anywhere).

> **Not a security boundary.** Hiding links and showing "access denied" screens is UX only — anything in the browser can
> be bypassed. The backend must authenticate every request and enforce role + permission checks itself.

### Demo accounts

The sign-in page has one-click buttons; the password is not checked (8+ chars required).

| Email | Access |
| --- | --- |
| `admin@sitrep.demo` | Admin |
| `staff@sitrep.demo` | Staff — all four permissions |
| `veteran@sitrep.demo` / `civilian@sitrep.demo` | Registered users |

Unknown emails are rejected; new accounts come from `/register`. "Reset demo data" is simply clearing localStorage for the site.

