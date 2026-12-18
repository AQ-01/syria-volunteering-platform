# Himma (همة) — Syria Volunteering Platform

A secure, bilingual (**Arabic-first RTL** default, **English LTR**), mobile-first web app that centralizes volunteering opportunities across Syria's 14 governorates (plus Remote/Diaspora) in one verified platform — replacing fragmented WhatsApp/Telegram coordination.

Built to `spec.md` phases 1–6. See **SECURITY_AUDIT.md** for the hardening checklist evidence and **DESIGN_TOKENS.md** for the Syrian Design System extraction.

## Quick start (local/demo — no database server needed)

All dependencies install into this folder (`node_modules/`, `.npm-cache/` pinned by `.npmrc`).

```bash
npm install
npm run seed        # creates admin/org/volunteer demo accounts (passwords from env or generated locally)
npm run dev         # http://localhost:3000  → redirects to /ar (Arabic RTL)
# or production:
npm run build && npm run start
```

Seeded passwords (only if you didn't set `SEED_*_PASSWORD` in `.env.local`, see `.env.example`) are written to **`.data/credentials.local.txt`** — local only, git-ignored; delete it after first login. No credentials exist in code.

Try it: log in as the demo volunteer → open an opportunity → apply → log in as the demo org → accept → verify attendance (4h = 55 pts) → volunteer sees hours/points and a public passport at `/verify/<slug>` with QR.

## Roles & flows

| Role | What they can do |
| :--- | :--- |
| **Volunteer** | Browse/filter the discovery hub, message orgs in-app, apply/withdraw, redeem points, toggle a public Verified Passport (QR → `/verify/[slug]`) |
| **Organization** | Register (pending → admin approval), quick-publish opportunities (<60s form), accept/waitlist/reject, message applicants, verify attendance → hours + points issued server-side |
| **Platform admin** | Approve/suspend orgs, moderate reports, manage reward catalog, read audit logs |

## Feature map (spec §4)

- **Discovery hub** (`/[locale]/opportunities`): search + governorate (14 + remote), category, commitment, date range, verified-only, remote-only filters. Expired/filled listings auto-archive.
- **Contact**: in-app threaded messaging per opportunity; WhatsApp/Telegram/email channels revealed only to authenticated users (or accepted applicants, per listing) via a rate-limited endpoint — never in public payloads. One-click reporting → admin moderation queue.
- **Passport**: server-computed verified hours, completed count, skills, endorsing orgs; public/private toggle; printable view with QR verification (`/verify/[passport_slug]`, `/api/passport/[slug]`).
- **Points engine**: immutable append-only `points_ledger`; points only on org-verified `completed` attendance (`10/h + 15` bonus, ≤12h/shift, ≤16h/day, duplicate check-in blocked); atomic redemption with stock/balance checks.
- **Org portal**: publish form (AR/EN title+description, governorate, location, skills, capacity, times), applicant management, one-click attendance.

## Stack & data layer

- **Next.js 15 (App Router, TypeScript) + Tailwind CSS** (tokens → `syria-*` palette) + **`next-intl`** (`ar` default RTL, `en` LTR; CSS logical properties throughout).
- **API**: Route Handlers with strict `zod` schemas, RBAC + ownership (IDOR) checks in `src/lib/services.ts`, in-memory rate limiting (10/min login, 5/hr register, 30/min messages, 20/min apply, 10/min contact reveal).
- **PostgreSQL (production target)**: Drizzle schema in `src/db/schema.ts`, hand-reviewed migration + **RLS policies** in `drizzle/0000_init.sql`, `docker-compose.yml` (Postgres + Redis). Run: `docker compose up -d`, apply the SQL, set `DATABASE_URL`.
- **Local/demo adapter**: `src/lib/store.ts` persists the same tables to `.data/db.json` (or memory in tests) behind the service layer, so all auth/RBAC/ledger logic runs identically without infrastructure. To go production, implement a Drizzle repository against `getDb()` (`src/db/client.ts`) behind the same service functions — routes/pages don't change. This boundary is documented honestly rather than claiming a live Postgres that isn't configured locally.
- **Auth**: Argon2id (`@node-rs/argon2`, scrypt fallback), opaque session tokens (only SHA-256 hash stored), HTTP-only `Secure` (prod) `SameSite=Lax` cookies, lockout after 5 failed logins (15 min), hashed IPs in audit logs.

## Commands

```bash
npm run dev          # development server
npm run build        # production build
npm test             # Vitest: points math, RBAC/IDOR, ledger atomicity, lockout, strict schemas (21 tests)
npm run typecheck    # tsc --noEmit (CI gate)
npm run seed         # idempotent demo accounts + one verified shift
node scripts/smoke-test.mjs http://localhost:3100   # e2e smoke against a running server
npm run audit:security
```

## Project layout

```
src/app/[locale]/        pages (home, opportunities, detail, auth, rewards, passport, dashboard)
src/app/verify/[slug]/   public passport verification (unlocalized, bilingual)
src/app/api/             route handlers (auth, opportunities, applications, messages, rewards, admin, reports, passport, health)
src/lib/services.ts      business logic: RBAC/IDOR, attendance→points transaction, redemptions, audit
src/lib/store.ts         local data adapter + seed catalog/public listings
src/lib/security.ts      hashing, sessions, IP hashing, sanitisation, rate limits
src/lib/validation.ts    strict zod schemas (unknown fields rejected)
src/db/, drizzle/        Drizzle Postgres schema + migration with RLS
src/styles/design-tokens.css, tailwind.config.ts   Syrian Design System tokens
messages/ar.json|en.json bilingual copy (next-intl)
tests/                   unit + integration tests
```

## Production notes

- Set `DATABASE_URL`, `SESSION_SECRET`, `IP_HASH_SALT` from a secrets manager (see `.env.example`); never commit `.env.local`.
- Put Redis behind the `RateLimiter` interface and PostgreSQL via the Drizzle repository before multi-instance deploy (the JSON adapter is single-process).
- Enable HTTPS at the edge; security headers (CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`) are already set in `next.config.ts`.
