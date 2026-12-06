# Membership, business management & advertising — frontend notes

Frontend-only. Everything below runs on mock data stored in the browser (`localStorage`, key prefix `sitrep:`, version in
`src/lib/demo-store.ts`). No Django code, models, migrations or endpoints were touched or invented.

## Architecture

| Layer | Where | Notes |
|---|---|---|
| Types | `src/types/{membership,business-ops,badges,advertising,member}.ts` (re-exported from `types/index.ts`) | One interface per entity. |
| Mock data | `src/lib/mock-data/*` | Plans & features, subscriptions/invoices, badges, edit requests, ad products/campaigns/credits, resources, ownership overlay, analytics generator. Base seeds stay in `src/data/*`. |
| Pure rules | `src/features/*/{access,rules,changes,nav}.ts` | No React/storage. Unit-tested (`npm test`). |
| Services | `src/services/*` | Async functions over `createCollectionStore`. **Swap bodies for DRF calls; signatures stay.** |
| Hooks | `src/features/*/hooks.ts`, `src/hooks/*` | Subscribe components to stores. Replace with query hooks if you add TanStack Query. |
| Schemas | `src/schemas/*` | Zod, shared by forms (and mirror these on the server). |
| UI | `src/components/{dashboard,membership,business,badges,sponsorship}` | Shells, tables, dialogs, forms. |

Redux Toolkit and TanStack Query are **not** in this project, so they were not introduced; the existing store/hook pattern was kept.

## Roles and navigation

* `UserRole` is still `admin | staff | user`. `UserType` is now `veteran | civilian | business_owner`.
* Admin + Staff → `/admin` (nav and route protection both come from `ADMIN_SECTIONS` in `lib/permissions.ts`; staff see only sections their permissions unlock).
* Veteran / Civilian / Business Owner → `/dashboard` (nav in `features/dashboard/nav.ts`; a member can only open pages in their own nav).
* Staff permissions are an admin-configurable list (`STAFF_PERMISSIONS`); adding one = add it there + a section that requires it.

## Routes added

Public: `/pricing`, `/resources` (plus updated `/`, `/directory`, `/directory/[slug]`, `/events`).
Dashboard: `/dashboard`, `membership`, `benefits`, `saved`, `financial`, `financial-education`, `career`, `community`, `appointments`, `settings`,
`businesses`, `businesses/[id]`, `memberships`, `edit-requests`, `badges`, `analytics`, `social-links`, `hiring`, `promotions`,
`advertising`, `sponsorships`, `campaigns/new`, `payments`.
Admin/Staff: `/admin/{edit-requests,verification,badges,benefits,plans,subscriptions,ad-products,campaigns,sponsorship-approvals,advertising-reviews,payments,reports}` (existing sections kept).

## Rules the UI enforces (the API must enforce them too)

* Owners never write to a listing. They submit an edit request; **only** `edits.review` staff approval applies it (`editRequestService.review`). Hiring status is the only direct owner change.
* Badges are created only by staff/admin (`badgeService.review|assign`). No plan, subscription or advertising purchase touches them.
* Plan limits (photos, links, promotions, saved items, appointments) are checked in the UI and re-checked in the services; the API must check them on every write.
* Essential features (directory search, community resources, public listing) cannot be switched off for any plan.
* Campaigns go live only when staff scheduled them **and** `paymentStatus` is `paid`/`credit`. Every public paid placement renders through `components/sponsorship/placements.tsx`, which always shows "Sponsored" / "Advertisement".

## Backend integration points

Each service below maps to a resource the API needs; the UI already passes the acting user.

* `membership-service` — plans CRUD, subscriptions (schedule downgrade, cancel/resume, admin assign), invoices (read-only).
* `edit-request-service` — submit, resubmit, review (approve applies changes server-side, atomically).
* `badge-service` — badge types, requests (with document upload), review, assign/revoke.
* `ad-service` — products, credits, campaigns (submit/resubmit/review/schedule incl. slot check).
* `business-service.setHiring`, `member-service` (saved businesses, appointments), `benefit-admin-service`, `resource-service`.
* File uploads (`AttachmentUploader`, `ImageUpload`) currently produce data URLs — upload the `File` and store the returned URL in the same field.
* Analytics (`lib/mock-data/analytics.ts`) is a deterministic generator returning `BusinessAnalytics`; replace with the analytics endpoint.
* Public placements: `features/advertising/rules.ts` (`pinSponsored`, `liveCampaigns`) decides placement client-side from the campaign list. Real targeting/ranking should be done at query time on the server.

### Stripe (placeholder only)

`services/payments-service.ts` → `createCheckoutSession()` currently returns `not_configured`; the checkout dialog says so and nothing is marked paid.
To connect: have the backend create a Checkout Session and return its URL, set `STRIPE_CONFIGURED = true`, redirect to it. `paymentStatus` / subscription status must be set only by the Stripe webhook, never by the frontend. Plan Stripe price ids are reserved in `MembershipPlan.stripe`.

## Demo accounts (sign-in page)

`admin@` · `staff@` (all operational permissions; not the admin-only structure permissions) · `veteran@` · `civilian@` · `owner@` (3 businesses on Pro / Free / Growth) — all `@sitrep.demo`, any 8+ character password.
Admin → Settings → **Reset demo data** restores all seed data.

## Known limitations

* Everything is per-browser; there are no real accounts, emails, notifications or file storage.
* Business Owner accounts can't self-register or claim a business yet (ownership is seeded).
* Included plan advertising allowances are configured and displayed but not redeemed (that needs billing).
* Promotional credits are shown and applied in the order summary but not consumed.
* ~~The public Benefits pages remain behind the phase flag~~ — switched on by the 2026-11 update (see below).
* Seed dates are relative to "today" in the browser, so campaign states shift as real time passes.

---

# Client update — November 2026 (frontend only)

Implements the client's "additional requests" letter. Still **frontend only, on mock data in `localStorage`**:
no API endpoints, models or migrations were created, and nothing below is connected to a backend. Storage version
was bumped to `v4` (`lib/demo-store.ts`) so browsers re-seed.

## What changed, by section of the letter

| § | Feature | Where |
|---|---|---|
| 1A | Military profile: branch (6), service status (5), Disabled / Combat / Purple Heart, start & end month/year with "best estimate", city/state/ZIP | `types/profile.ts`, `features/profile/profile.ts` (rules, tested), `components/auth/user-type-fields.tsx` (registration + profile settings) |
| 1B | "I am a First Responder" + category, shown as a badge (no separate tier) | same; `components/account/member-identity.tsx` |
| 2A | Public Benefits Directory (flag on): state, **military background**, category, federal/state filters; eligibility + availability on cards; staff add / edit / categorise / end date / activate / remove; veteran dashboard "Benefits Available in Your State"; plan-gated **Schedule an Appointment for Assistance** | `data/benefits.ts` (+ verified-URL federal family/other programs), `lib/benefit-filters.ts`, `services/benefit-admin-service.ts`, `features/benefits/hooks.ts`, `components/membership/assistance-button.tsx` |
| 2B | Freebies & Discounts: homepage section, public `/freebies` (search, categories, countdown, expiry hidden), staff `/admin/freebies` | `features/offers/rules.ts`, `services/offer-service.ts`, `lib/mock-data/offers.ts` (fictional companies, `.example` links) |
| 3 | Near Me (`/dashboard/near-me`): current location (falls back to ZIP when denied), ZIP, 10/25 mi, map + list with distance, category and link | `features/near-me/rules.ts`, `lib/mock-data/organizations.ts` (sample VFW/Legion/nonprofits + demo ZIP table), two sample *veteran-friendly* businesses |
| 4A | Photos & videos by tier: Free = logo only; Growth/Pro/Executive add cover, gallery, videos. Limits are plan features (`cover_image`, `business_photos`, `business_videos`) editable in Admin → Membership Plans. Staff upload in the business form and Photos; owners submit via `/dashboard/media` (edit request) | `features/business/media.ts` |
| 4B | Staff edit social links; TikTok and X added | `components/admin/listing-extras-editor.tsx`, `schemas/edit-request.ts` |
| 4C | Business offers with approval workflow: Pending / Approved / Published / Rejected (+ Deactivated, Expired), admin-configurable rule per origin (staff / owner / both), owner "request to speak with staff", internal staff notes, public countdown | `features/offers/rules.ts`, `services/offer-service.ts`, `/admin/business-offers`, owner `/dashboard/promotions`, settings |
| 5 | Badges: on/off per assignment, remove, create/edit types (grantable), **"Verified Business" auto-awarded to paid business plans** (derived, configurable per badge type); all other verification badges still need review | `features/badges/rules.ts` + `hooks.ts`, `components/badges/badges-admin.tsx` |
| 6 | Services marketplace: member `/dashboard/services` and business `/dashboard/business-services` (Free included), Coming Soon, eligible tiers, promotions (% off, $ off, months free, free consultation, member price, coupon codes) scoped by tier/service/period, staff *request* discounts without `services.discounts`, every purchase creates an order (Pending / Scheduled / In Progress / Completed) | `features/services/pricing.ts`, `services/marketplace-service.ts`, `/admin/services`, `/admin/service-orders` |
| 7A | Business analytics only on **Pro** and **Executive** (plan features); admins see any business at `/admin/business-analytics` | `lib/mock-data/membership.ts`, `components/admin/business-analytics-admin.tsx` |
| 7B | Admin reports: listings added/updated per employee (today / week / month / year / custom), appointment metrics by status, type, employee and period, with drill-down links | `features/analytics/rules.ts`, `components/admin/operations-reports.tsx`, `/admin/appointments` |
| 8 | Clickable business and member names across admin tables → management page or new member page `/admin/users/[id]` | `components/admin/entity-links.tsx`, `components/admin/member-detail-admin.tsx` |
| 9 | Public registration on/off (Admin → Settings): hides sign-up buttons, blocks the form and the service; sign-in unaffected | `services/settings-service.ts`, `components/auth/registration-gate.tsx` |
| 11 | Categories & subcategories: primary + extra categories and subcategories per business, filters, create / rename / move / reorder / activate / show-in-filters, duplicate prevention, change history; owners pick existing ones via edit request | `features/categories/rules.ts`, `services/category-service.ts`, `components/admin/categories-manager.tsx` |
| 11D | New grantable staff permissions — admin-only until granted: `categories.manage`, `subcategories.manage`, `badge_types.manage`; plus `offers.manage`, `services.manage`, `services.discounts`, `appointments.manage` | `lib/permissions.ts` |
| 11E | Back-office audit log (who/what/when) for categories, badges, offers, benefits, services, settings, listings, appointments; `/admin/activity` | `services/audit-service.ts` |

## Backend integration points added

* `audit-service` → write audit rows server-side in the same transaction as each change.
* `offer-service` (freebies + business offers) — approvals must be re-checked server-side against the settings rule and ownership.
* `marketplace-service` — catalogue, promotions (approval), orders. **Checkout:** `purchase()` records the order then calls
  `createCheckoutSession({ kind: "service" })`, which still returns `not_configured`; orders stay **Awaiting payment** until a
  Stripe webhook marks them paid. Totals must be recomputed server-side (`features/services/pricing.ts` mirrors the rules).
* `member-service.appointmentAdminService` — assignment and status for staff.
* Near Me needs a **geocoding / ZIP service**; `lib/mock-data/organizations.ts#zipCentroids` is a small demo table.
* Real veteran-organization listings (VFW, American Legion, nonprofits) must come from verified sources — the seed entries are fictional samples.
* Business analytics remain generated sample data (`lib/mock-data/analytics.ts`).

## Interpretations worth confirming with the client

* **Media tiers apply to business memberships** (listings with an owner account). Staff-maintained listings without an owner keep their existing cover image; otherwise most of the directory would lose its photos.
* **"Verified Business" for paid plans** is derived from the plan (no assignment record) so it disappears automatically if a plan lapses. Free listings can still earn it through review.
* Editing a live business offer sends the new version for approval again; the old version stops showing in the meantime.
* Benefit summaries are prototype text linked to official sources and labelled "Sample summary" until staff mark them verified.

---

# Phase 2 review — frontend only (30 November 2026)

Implements the client's Phase 2 review letter on demo data. **No API, database, Stripe, upload, geocoding or
authentication work was done.** Storage version is `v5` (`lib/demo-store.ts`), so browsers re-seed; older `v4` keys are
left in place.

## What changed, by section of the letter

| § | Feature | Where |
|---|---|---|
| 1 | Combined member search (category, tier, states, region, registration range, status, badges, DOB), business search, saved searches, CSV export | `features/members/`, `components/admin/{users-table,member-filters,businesses-table,business-filters,saved-searches}.tsx` |
| 1 | Regional groups (any number of states, optional tiers), teams, assignments, staff "My Regions", regional report | `/admin/regions`, `features/regions/`, `services/region-service.ts`, `components/admin/region-*.tsx` |
| 1 | Date of birth + birthday opt-in at registration and in profile settings; visible only with `members.view_dob` | `features/members/birthday.ts`, `components/auth/user-type-fields.tsx` |
| 2 | One badge system for businesses and members; Public / Staff Only / Admin Only; icon upload; clickable public badges | `features/badges/`, `components/badges/` |
| 3 | Discounts (percent, amount, free months, custom price) with four durations, billing breakdown, adjustment history, sample receipts | `features/subscriptions/`, `services/discount-service.ts`, `components/membership/` |
| 4 | Feature visibility (Draft / Coming Soon / Published / Disabled), staff roles, per-employee section access | `lib/site-features.ts`, `components/features/`, `/admin/features`, `/admin/staff` |
| 5–7 | Resources tabs, directory-connected nonprofits and food banks, Near Me (simulated location), media, editable banner | `features/resources/`, `components/resources/`, `/admin/resources` |
| 8 | Removable filter chips, collapsible mobile filters, clickable admin records | `components/shared/` |
| 9 | Business Categories mobile layout | `components/admin/categories-manager.tsx` |

New demo staff accounts: `appointments@sitrep.demo` and `sponsorships@sitrep.demo`.

## What the backend must do before any of this is real

* **Privacy:** leave dates of birth and Staff Only / Admin Only badges out of every API response the viewer isn't
  allowed to see. In this prototype all demo data ships to the browser, so hiding is visual and logical only.
* **Authorization:** enforce permissions, blocked sections, region assignments and feature statuses server-side
  (including on direct URL and API access).
* **Billing:** create coupons / subscription schedules in Stripe, and drive discounts, amounts, receipts and history
  from webhooks. `features/subscriptions/discounts.ts` only mirrors the arithmetic for display.
* **Location:** device geolocation permission, ZIP geocoding and distance search. The Resources page simulates the
  permission prompt and uses a small ZIP table. (The older dashboard Near Me still asks the real browser.)
* **Media:** upload images to storage and keep URLs; browser storage is small and silently drops large data.
* **Messaging:** birthday greetings, offers and appreciation messages, honouring the opt-in.
* **Merchandise:** only a sample catalogue exists, to give the visibility switch something to control.

## Interpretations worth confirming with the client

* Date of birth is optional; no minimum age is enforced.
* A regional group that names tiers only includes accounts on those tiers.
* Business members' "state" matches their residence or any of their businesses' states.
* Only one discount runs per subscription; applying another replaces it.
* Staff Management and Feature Visibility stay administrator-only; every other admin section can be granted.
* Switching Sponsorships off also removes sponsorship placements from public pages.
* The Resources banner uses an existing market photo until an outreach / meal-service photo is supplied.

---

# Client-review readiness pass (December 2026)

Frontend only. No backend, payment integration, Phase 3 or Phase 4 work.

## Changed behaviour worth knowing

* **Server rendering:** `/directory`, `/benefits`, `/resources`, `/events`, `/freebies`, `/promotions` render per request.
  Lists whose sample dates are relative to "today" (events, offers, promotions, sponsored placements) are filled in by
  the browser so server and browser can't disagree. Don't render date-relative data on the server.
* `useSimulatedLoading` adds no delay on first load; skeletons still show on in-app navigation.
* A feature disabled in a browser is applied right after the page loads (the server only knows the default status).
* Use `localTodayISO` / `localDaysFromToday` for anything a user picks; `todayISO` stays for sample data.
* New pages: `/privacy`, `/terms` (**drafts**), `/checkout/success`, `/checkout/cancelled`, plus `robots.txt` and `sitemap.xml`.
* Set `NEXT_PUBLIC_SITE_URL` at build time to publish the sitemap and social-card image.
* Point Stripe's `success_url` / `cancel_url` at the checkout pages. `createBillingPortalSession` is a placeholder.

## To confirm with the client

1. "Verified Business" is automatic for paid plans; the original brief said membership must not grant badges.
2. Sponsorships are staff-arranged; the original brief described owner self-service.
3. The November letter mapping above skips §10.
4. Appointment request hours were not specified; 8:00 AM – 6:00 PM is assumed (`schemas/member.ts`).
5. Real contact details, legal text and organisation name.
6. How business owners join or claim a listing.


---

# Region analytics and Financial Readiness Center (Dec 2026)

Source specs: *MissionSITREP region analytics* and *Mission SITREP Financial Snapshot Developer Spec*. Everything runs on demo data in the browser (storage version `v6`, so existing demo data resets once).

## Region analytics — Admin → Reports & analytics → Regions, and `/admin/reports/regions/[id]`

| Metric / feature | Data source today | Needs new tracking or backend |
|---|---|---|
| Members, new members, active paid, businesses, MRR, conversions, cancellations, churn | Users, subscriptions, plans, invoices (existing) | Server-side aggregation for scale |
| Sponsorship revenue, services revenue, refunds, discounts | Campaigns, service orders, invoices, subscription discounts (existing) | Payment-processor reconciliation (actual received vs. booked) |
| Appointments, verified listings | Appointments, badge assignments (existing) | — |
| Acquired by / maintained by | New attribution store, seeded | Persist on sign-up and on staff actions |
| Directory searches, profile, resource and benefit views | Seeded sample, plus live events recorded in this browser (no search terms stored) | Server-side event collection (labelled “sample” in the UI) |
| Targets, leaderboard, report access per employee | New stores; admin-editable | Persisted tables, plus enforcement in the API |

Company totals count each member, business and payment once, even when regional groups overlap. Target status is based on pace: at least 110 % is ahead, 90–110 % is on track, below 90 % is behind. After the period ends a target is met or missed. The method is shown in the UI.

## Financial Readiness Center

- **Member:** Financial Tools (veterans) and Financial Education (civilians) both open the 10-tab center. The original budget and home-loan calculators and the resource library are kept. Published, live and hypothetical figures are always labelled.
- **Staff:** `/admin/financial` has the case list and filters, aggregate analytics and settings. `/admin/financial/[id]` is the case workspace. The printable report is at `/financial-report/[id]`, and is saved as a PDF from the browser's print dialog.
- **Calculations:** `src/features/financial/engine.ts` (version `2026.12-1`) is pure and covered by unit tests against the spec's worked examples.

### Backend required before production

1. **Encrypted storage.** Questionnaires, drafts, live profiles and published reports all need it, with the snapshots kept immutable and versioned. Enforce the `financial.*` permissions in the API and audit every read of financial data.
2. **Payments.** Stripe Checkout and webhooks for assessment fees and refunds. `financialService.pay` is a demo stand-in.
3. **Scheduling.** Staff calendars, a video-meeting link, and 24-hour reminders for questionnaires and milestones.
4. **Server-side delivery.** PDF rendering, file storage and member notification via a queue with retries. The UI already shows delivery status separately from publication.
5. **Idempotent publish endpoint.** Accept an idempotency key; the demo uses the draft save time.
6. **Reference data.** Pay tables, BAH, TSP limits and VA funding fees, maintained with sources and review dates. None of these values are built into calculations; members enter their own LES figures.
7. **Retention policy.** Retention and deletion jobs, and consent records.
