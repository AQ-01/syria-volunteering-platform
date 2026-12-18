# Himma (همة) — Official Briefing Report

**منصة همة الموثّقة — تقرير تعريفي رسمي**
Version 1.0 · 16 December 2026 · Status: **working prototype, fully demonstrable today** · Language of the application: Arabic first (RTL), English second (LTR)

---

## ملخص تنفيذي (بالعربية)

**ما هو التطبيق؟** منصة ويب موحّدة تجمع كل فرص التطوع من المنظمات والمبادرات في المحافظات السورية الأربع عشرة (بالإضافة إلى العمل عن بُعد للسوريين في الشتات) في مكان واحد موثّق، بدلاً من التشتت الحالي عبر مجموعات واتساب وقنوات تيليغرام.

**لمن هو؟** ثلاث فئات مستخدمين: (1) المتطوعون، (2) المنظمات غير الحكومية والمبادرات، (3) مشرفو المنصة (الإدارة). كما يستفيد منه طرف رابع: الجامعات وأصحاب العمل والجهات التي تريد التحقق من سجل تطوع أي شخص عبر رابط عام ورمز QR دون الحاجة لتسجيل دخول.

**كيف يعمل؟** تنشر المنظمة المعتمدة فرصة (عنوان ووصف بالعربية والإنجليزية، المحافظة، الموعد، العدد المطلوب). يتصفح المتطوع الفرص ويفلترها بالمحافظة أو التصنيف أو الموعد، ويتقدّم بطلب ويراسل المنظمة داخل المنصة دون كشف رقمه. بعد المشاركة فعلياً، توثّق المنظمة الحضور، فتُضاف الساعات الموثّقة تلقائياً إلى «جواز التطوع الرقمي» للمتطوع وتتحول إلى نقاط قابلة للاستبدال بمكافآت (دورات تدريبية، شارات، شهادات). النقاط والساعات لا يستطيع المتطوع تعديلها إطلاقاً — تُحسب من الخادم فقط بناءً على توثيق المنظمة.

**لماذا هو آمن؟** كل طلب يُفحص بترتيب صارم: تحديد المعدل (ضد الإغراق)، ثم التحقق من الهوية (جلسة مشفرة)، ثم التحقق من صحة المدخلات، ثم الصلاحيات وملكية المورد، ثم التنفيذ الذرّي مع سجل تدقيق. عناوين IP تُحفظ مُشفّرة (بصمة Hash) لا خام. أرقام هواتف المتطوعين لا تظهر علناً أبداً. المنظمات لا تنشر إلا بعد اعتماد المشرفين.

**ما حالته اليوم؟** نسخة أولية عاملة بالكامل وجاهزة للعرض الحي: 21 اختباراً آلياً ناجحاً، و21 فحص دخان (Smoke) ناجحاً، وبناء إنتاجي ناجح، وجولة بشرية كاملة في المتصفح (تسجيل دخول، تصفية، تقديم، مراسلة، استرداد نقاط، جواز QR، بوابتا منظمة وإدارة). الخطوات التالية للإنتاج الرسمي موضحة في القسم 11 (تشغيل قاعدة بيانات PostgreSQL حقيقية، حدود معدّل عبر Redis، مصادقة ثنائية، رفع مستندات التسجيل).

---

## 1. The problem this solves

Volunteering in Syria is coordinated today through fragmented WhatsApp groups, Telegram channels, and personal networks. The consequences are concrete: opportunities expire unnoticed, the same volunteers are solicited repeatedly while others never hear of openings, organizations cannot verify who actually showed up, and volunteers accumulate experience they cannot prove to a university or employer. There is no single trusted registry, no attendance record, and no portable proof of service.

This platform replaces that fragmentation with one verified hub:

- **One searchable feed** for every active opportunity in all 14 governorates plus Remote/Diaspora.
- **Verified organizations only** can publish publicly (platform-admin approval gate).
- **Verified activity**: hours count only when the organization confirms attendance — never self-reported.
- **A portable Volunteer Passport**: a shareable, QR-verifiable public record of verified hours that universities, employers, and NGOs can check without an account.

### Existing national landscape (checked December 2026)

The Government of Syria already operates **«بُناة» (Bunat)** — the national digital volunteering platform launched on 11 March 2026 by the **Ministry of Administrative Development** (bunat.moad.gov.sy). Bunat connects volunteers with opportunities **inside government institutions and public bodies**, tracks applications and approved participation, and issues certificates. Himma is designed to **complement, not duplicate**, that national effort: its focus is the civil-society layer Bunat does not cover — NGOs and community initiatives, Remote/Diaspora volunteering, a QR-verifiable Volunteer Passport, and a points/rewards system for training and partner perks. The natural institutional path is therefore cooperation/integration with the national framework (and with the Ministry of Social Affairs and Labor for the NGO sector), not a competing claim. A separate volunteer platform also exists at the Ministry of Emergency and Disaster Management for emergency volunteering.

## 2. Who uses it (outside view)

| Actor | What they do in the app |
| :--- | :--- |
| **Volunteer** | Browses and filters opportunities; applies and withdraws; messages organizations inside the platform (phone number never exposed by default); tracks verified hours and points; redeems rewards; controls a public/private Volunteer Passport. |
| **Organization / Initiative** (NGO, community initiative) | Registers and submits verification details; after admin approval, publishes opportunities in under a minute; reviews applicants (accept / waitlist / reject); messages applicants; verifies attendance with one click — which is what issues hours and points. |
| **Platform Admin** | Approves or suspends organizations; moderates reports on listings and messages; manages the rewards catalog; reviews the security audit log. |
| **Public verifier** (university, employer, partner NGO) | Opens a passport's public verification link or scans its QR code and sees only the information the volunteer chose to publish. No account needed. |

Registration has two account types — Volunteer and Organization — chosen at sign-up. Organization accounts start in **pending** status and cannot publish until an admin approves them.

## 3. Page-by-page walkthrough (outside view)

### 3.1 Home (`/{ar|en}`)
Green-and-gold Syrian identity hero (forest green `#054239`, wheat gold `#B9A779`), live statistics (open opportunities, verified organizations, registered volunteers, verified hours — all computed from the database on every load), the six newest opportunities as cards, and a three-step explainer: *Browse & apply → Show up → Earn & prove it*.

### 3.2 Opportunity Discovery Hub (`/{locale}/opportunities`)
The central feed. Filters, combinable and server-rendered (works on slow connections):
- free-text search (titles/descriptions in both languages, skills),
- governorate — all 14: Damascus, Rif Dimashq, Aleppo, Idlib, Homs, Hama, Latakia, Tartous, Deir ez-Zor, Al-Hasakah, Raqqa, Daraa, As-Suwayda, Quneitra — plus **Remote / Diaspora**,
- category: Medical, Education, Relief, Reconstruction, Tech, Environment, Community, Culture,
- commitment: one-time, recurring, remote,
- date range (from/to), verified-organizations-only toggle, remote-only toggle.

Each card shows category, governorate, remote/verified badges, start date, spots left (capacity minus accepted applicants), the organization name, and required-skill chips. **Anti-stale rule:** listings automatically leave the feed when their end date passes or when accepted applicants fill capacity — the hub never shows dead opportunities.

### 3.3 Opportunity detail (`/opportunities/{id}`)
Full Arabic and English titles/descriptions (the visitor sees their language), organization (with a ✓ Verified badge when approved), dates, capacity and spots left, required skills. Below that, depending on who is viewing:
- **Volunteer, not yet applied:** an *Apply now* button. After applying it is replaced by the application status (Pending / Accepted / Waitlisted / Rejected / Withdrawn) and a *Withdraw* button.
- **Any logged-in user:** *Show contact channels* — reveals the organization's WhatsApp/Telegram/email **only** under the listing's policy (see §5.4) and only through a rate-limited endpoint; anonymous visitors never see them, and they are never present in public data feeds.
- **Report** button (one click, reason prompt) — routed to admin moderation.
- **Message the organization:** a threaded in-app chat tied to this opportunity. The volunteer's phone number is not exposed.

### 3.4 Organization view of a detail page (organization members / admin)
Applicant list with each volunteer's name, note, and status controls (**Accept / Waitlist / Reject**), the message thread with that applicant, and — for accepted applicants whose attendance is not yet verified — an attendance form: hours (0.5–12) and outcome (Completed / No-show). Verifying here is the single action in the whole system that creates hours and points.

### 3.5 Authentication (`/login`, `/register`)
Email + password. Registration asks full name, governorate, skills, short bio; organization accounts additionally give Arabic and English organization names. Passwords are hashed with Argon2id. After **5 failed logins the account locks for 15 minutes**. Sessions are long-lived, rotatable, HTTP-only cookies.

### 3.6 Volunteer dashboard (`/dashboard`)
- **Volunteer Passport card:** verified hours, points balance, completed count, the public verification link (`/verify/<slug>`), and a public/private toggle. Making the passport private immediately breaks the public link (returns "not found").
- **Points ledger:** every credit/debit with date and reason (shift completed, reward redeemed, admin adjustment).
- **My applications:** each application with live status and withdraw action.
- **Messages:** recent threads across opportunities, linking back to each opportunity.

### 3.7 Rewards (`/rewards`)
Catalog of redeemable items (seeded examples: Verified Volunteer Badge 100 pts, First-aid course voucher 500, English course voucher 800, Gold certificate 300) with live stock. Redeeming is checked and deducted **atomically on the server**: if the balance or stock is insufficient the redemption is refused and nothing changes. The refusal was demonstrated live during testing (55-point balance vs. 100-point badge → "Insufficient points balance", balance unchanged).

### 3.8 Volunteer Passport (`/passport/{slug}`) and public verification (`/verify/{slug}`)
A printable, certificate-style page: name, governorate, bio, total verified hours, completed opportunities, skill tags, endorsing organizations, and a **QR code** generated server-side that encodes the public verification URL. The verification page (`/verify/...`, no login, bilingual) shows the same owner-approved public fields and nothing else — no email, no phone, no account data. An equivalent JSON endpoint (`/api/passport/{slug}`) serves the same safe fields to other systems. The passport is the platform's trust artifact for universities and employers.

### 3.9 Organization portal (inside the org dashboard)
- Organization card with verification status (pending accounts see a clear "awaiting admin approval" notice and cannot publish).
- **Quick-publish form:** Arabic + English title and description, governorate, detailed location, category, commitment, required skills, capacity, start/end, contact-reveal policy, publish-or-draft. Designed to be completable in under 60 seconds.
- **Applicants:** every application to the org's opportunities, with accept/waitlist/reject and attendance verification.
- **My opportunities:** all listings including drafts, with status and dates.

### 3.10 Admin console (inside the admin dashboard)
- **Organizations:** approve/suspend every registered organization with one click.
- **Reports:** moderation queue; mark reviewed or dismiss.
- **Rewards:** add catalog items (Arabic/English titles, point cost, stock) and see live stock.
- **Audit log:** timestamped security trail (login, logout, application created, message sent, attendance verified, profile updated…) with **hashed** IP fingerprints — raw IP addresses are never stored.

### 3.11 Language switch
The header toggles العربية ⇄ English. Default landing is Arabic RTL; English mirrors the entire layout to LTR automatically (logical CSS properties throughout — no broken layouts, no mirrored icons to fix manually).

## 4. The four core journeys

**Volunteer journey.** Register → browse/filter the hub → open an opportunity → apply → message the org in-app if needed → get accepted → attend the shift → organization verifies attendance → hours appear in the passport, points appear in the balance → optionally make the passport public and share its QR/link → redeem points for rewards.

**Organization journey.** Register as an organization → admin approves → publish opportunity in under a minute → applicants arrive → accept/message them → run the shift → verify attendance (hours + outcome) → repeat. Listings auto-expire or fill.

**Admin journey.** Review pending organization registrations → approve → monitor report queue → manage rewards → inspect audit log when investigating incidents.

**Verification journey (employer/university).** Volunteer shares passport link/QR → verifier opens `/verify/{slug}` → sees verified hours, completed shifts, skills, endorsing organizations — information the platform issued from organization confirmations, tamper-proof because it is read live from the server record, not from a document the volunteer controls.

## 5. The rules of the system (business logic)

### 5.1 Points — how they are earned
Points exist **only** as rows in an append-only ledger; there is no editable "points counter" anywhere, and certainly none in the browser.

- Earned only when an authorized member of the owning organization marks attendance **completed**.
- Formula: `10 points per verified hour + 15 completion bonus`. Example: a verified 4-hour shift = **55 points** (demonstrated live, §9).
- **Anti-gaming caps:** maximum 12 verified hours per shift; maximum 16 verified hours per volunteer per day; a second completed attendance for the same application is rejected (duplicate check-in prevention); applications must be *accepted* before attendance can be verified; no-shows record 0 hours/0 points.
- Spending: redemptions deduct the exact catalog cost and decrement stock in the same atomic operation; balances can never go negative.

### 5.2 Listing lifecycle
Draft → Open → (Filled when accepted = capacity | Closed by org | Archived automatically at end date). Only *open* listings appear in the public hub.

### 5.3 Organization verification gate
Pending organizations cannot publish. Approved organizations get the ✓ Verified badge in the hub and can be filtered. Admins can suspend at any time, which immediately removes the trust signal and stops new publishing.

### 5.4 Contact privacy
Each listing chooses a reveal policy: **authenticated** (any logged-in user) or **accepted-only** (only volunteers the org accepted). Reveals pass through a dedicated rate-limited endpoint (10/minute/account) to prevent scraping; channel data is never embedded in public listings or search payloads.

### 5.5 Moderation
Any logged-in user can report a listing, message, user, or organization with a reason. Reports land in the admin queue with status Open → Reviewed / Dismissed.

## 6. Inside view — architecture

```
Browser (mobile-first, minimal JS, server-rendered pages)
   │  HTTPS, security headers (CSP, HSTS, X-Frame-Options…)
   ▼
Next.js application (App Router, TypeScript)
   ├─ Pages  (/[locale]/…  volunteer / org / admin dashboards, passport, verify)
   ├─ API    (Route Handlers: auth, opportunities, applications, attendance,
   │          messages, reports, rewards, admin, passport, health)
   └─ Service layer  ← all business rules, RBAC + ownership checks, transactions
          │
          ├─ Local/demo adapter: typed JSON store (.data/db.json) — single process
          └─ Production target: PostgreSQL via Drizzle ORM (schema + RLS migration
                                in src/db/ and drizzle/, docker-compose provided)
```

**Request pipeline (every mutating request, in order):**
1. **Rate limit** by IP/account (login 10/15 min, register 5/hr, messages 30/min, apply 20/min, contact reveal 10/min).
2. **Security headers** enforced at the edge config.
3. **Authentication:** session token validated server-side; identity is never taken from request bodies.
4. **Strict input validation:** Zod schemas reject unknown fields outright — a client cannot even *send* `points`, `role`, `verified_hours`, or `verification_status` (attempting to inject `points: 99999` into the attendance endpoint returns HTTP 400; this is covered by an automated test and a live smoke check).
5. **Authorization:** role checks **and** resource-ownership checks in server code (a member of Organization B cannot accept, message, or verify attendance for Organization A's applicants — IDOR tests cover this), backed in production by PostgreSQL Row-Level Security policies as defense-in-depth.
6. **Atomic execution + audit:** multi-table effects (attendance log + points ledger + passport hours + audit entry) commit together or not at all.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS mapped to Syrian Design System tokens · `next-intl` for Arabic/English · Zod · Drizzle ORM · PostgreSQL (production) · Argon2id (`@node-rs/argon2`, scrypt fallback) · QR generation server-side. CI (`.github/workflows/ci.yml`) runs typecheck, tests, production build, and `npm audit` on every push.

## 7. Data model (what is stored)

Normalized tables with UUID keys and timestamps (PostgreSQL schema in `src/db/schema.ts`; migration in `drizzle/0000_init.sql`):

| Table | Holds |
| :--- | :--- |
| `users` | email, Argon2id password hash, role, verification/MFA flags, failed-login counter, lockout |
| `volunteer_profiles` | name, governorate, bio, skills, passport slug, public/private flag, cached verified hours |
| `organizations` | Arabic/English names, governorate, registration document URL, verification status, contact channels (restricted) |
| `organization_members` | who belongs to which org, owner/coordinator |
| `opportunities` | bilingual title/description, governorate, remote flag, category, commitment, skills, capacity, schedule, status, contact policy |
| `applications` | volunteer ↔ opportunity, status, note (unique per pair — no double-applying) |
| `attendance_logs` | verified hours, outcome, verifying user, timestamp (unique completed row per application in PG) |
| `points_ledger` | immutable +/- entries with reason and reference |
| `rewards` / `reward_redemptions` | catalog + stock; who redeemed what, fulfillment status |
| `messages` | opportunity threads between volunteer and organization |
| `reports` | moderation queue |
| `audit_logs` | actor/action/target metadata with **hashed IPs only** |
| `sessions` | hashed session tokens with expiry |

**Never stored or exposed:** raw IP addresses in audit logs; volunteer emails/phones in any public payload; password hashes outside the server; contact channels in public feeds. The public passport endpoint returns only owner-approved fields.

## 8. Design, language, accessibility, low-bandwidth

- **Syrian Design System** tokens (forest green `#054239`, deep green `#002623`, wheat gold `#B9A779`, flag green `#007A3D`) centralized in `src/styles/design-tokens.css`; every component consumes variables, so a future Figma export is a one-file swap. Documented honestly in `DESIGN_TOKENS.md`: the Figma community file's variables require a Figma token not available in the build environment, so values were taken from the published Syrian visual identity the same system is built on.
- **Arabic-first:** default locale `ar` with full RTL; English is a complete LTR mirror. Typography: IBM Plex Sans Arabic (the identity's specified free fallback for itf Qomra Arabic), self-hosted.
- **Low-bandwidth:** server-rendered pages, ~103 kB shared first-load JS, filter forms are plain GET forms (no JS required to search), skeleton loading states, compressed assets.
- **Accessibility:** WCAG 2.1 AA-oriented contrast on the token palette, visible focus rings, semantic landmarks/labels, keyboard-operable controls.

## 9. Verification performed (evidence)

All of the following were executed against this exact codebase:

- **Automated tests:** `npm test` — **21/21 pass** (points math and caps; password hashing; sanitisation; IP hashing; rate limiter; strict-schema rejection of client-supplied `points`/`role`; RBAC and cross-organization IDOR attempts; attendance→points→passport atomicity and duplicate rejection; duplicate applications; contact-reveal policy; passport privacy; atomic redemption refusing insufficient balance; messaging threads; auto-archiving; duplicate registration; login lockout).
- **HTTP smoke test** (`scripts/smoke-test.mjs` vs. production server): **21/21 pass** — health, `/` → `/ar` redirect, AR/EN rendering and direction, governorate filtering, no contact data in public payloads, session login, public-passport privacy, `/verify/{slug}`, QR passport page, strict-schema 400, dashboard auth guard.
- **TypeScript strict check:** pass. **Production build:** pass.
- **Dependency audit:** `npm audit --audit-level=high` — **zero high/critical**. Remaining 4 moderate advisories are confined to the dev-only `drizzle-kit`/`esbuild` tooling path and are not shipped to production. (Two findings were fixed during the audit: a critical in the test runner via upgrade, and a high in Next's bundled PostCSS via an override pin.)
- **Guided browser tour in a real Chrome instance (16 Dec 2026):** home (Arabic RTL) → hub with live governorate filter (Aleppo → exactly 2 results) → opportunity detail → applied as demo volunteer (status became *Pending*) → sent an in-app message to the organization → rewards page showed 55-point balance and correctly refused a 100-point redemption → passport QR page rendered → logged in through the real login form as the demo organization (publish form, applicants list showing the earlier *"completed · 4h · +55"* verification) → admin console (organization approvals incl. a pending one, reports queue, rewards management, audit log with hashed IPs). No console errors on the pages visited.

Demo data note: listings, organizations, and rewards visible in the demo are **seeded examples** created by `npm run seed` to make the system demonstrable; they are labeled as examples in the data (e.g. "Demo Organization") and are replaced by real registrations in deployment.

## 10. Security summary in plain language

- The browser is never trusted: who you are, what role you have, how many points you have, and whether an organization is verified are all decided on the server, from the session and the database.
- Extra fields in requests are rejected, so smuggling `points` or `role` fields into a form does nothing.
- Every sensitive action is written to an audit log; IP addresses are stored only as one-way hashes.
- Passwords use Argon2id; sessions are HTTP-only cookies stored server-side as hashes; repeated bad logins lock the account.
- Contact details are revealed sparingly, per listing policy, rate-limited against scraping.
- Production database adds Row-Level Security: even if application code had a bug, the database itself refuses cross-organization and cross-user reads/writes (policies in `drizzle/0000_init.sql`).

Full checklist mapping: `SECURITY_AUDIT.md`.

## 11. From prototype to official production (roadmap)

Already in the repository, ready to activate:
- PostgreSQL schema + RLS migration (`drizzle/0000_init.sql`), Drizzle client (`src/db/client.ts`), `docker-compose.yml` (Postgres + Redis). **Remaining step:** run the migration on the production database and point the service layer at Drizzle (designed as a drop-in behind the same functions); the current runnable adapter is single-process JSON/memory for local demo and CI.
- Security headers, CSP, strict validation, audit logging, lockout — active now.

Planned before official launch:
1. Production hosting with TLS, managed Postgres, backups, monitoring; Redis-backed rate limiting for multi-instance scaling.
2. Organization onboarding operations: document upload for registration evidence, reviewer workflow/SLA, suspension/appeals process.
3. Identity strengthening: email verification/OTP, optional TOTP MFA for organization and admin accounts (schema fields already present).
4. Shift-day operations: QR check-in for attendance (verification API already exists), bulk attendance tools for large events.
5. Notifications (email/offline-capable alerts for application status changes), report SLAs and moderator staffing.
6. Legal/data-protection review (Syrian data rules, retention, consent wording in Arabic), accessibility audit with assistive-tech users, governorate-by-governorate onboarding wave starting with the largest volunteer bases.
7. Reward partnerships: course vouchers and perks require signed partner agreements; catalog and fulfillment tracking are in place.

## 12. Glossary (plain language)

- **Volunteer Passport** — the verified, shareable record of a volunteer's confirmed hours and completed shifts.
- **Points ledger** — the append-only account book; balances are always recomputed from history, never edited.
- **RLS (Row-Level Security)** — database rules that stop one user's/organization's data from being read by another, enforced by PostgreSQL itself.
- **RBAC / IDOR** — role-based access control; and the classic flaw of guessing another's record ID to access it — both prevented and tested here.
- **Argon2id** — a modern, memory-hard password hashing standard.
- **Anti-stale** — listings remove themselves when expired or full, so the hub stays trustworthy.

## Appendix A — Run it yourself (2 minutes)

```bash
npm install
npm run seed     # creates demo admin/organization/volunteer (passwords generated locally into .data/credentials.local.txt)
npm run dev      # http://localhost:3000  → redirects to Arabic RTL home
```
Production: `npm run build && npm run start`. Quality gates: `npm test`, `npm run typecheck`, `node scripts/smoke-test.mjs http://localhost:3100`.

## Appendix B — Repository map

- `src/app/[locale]/` — pages (home, hub, detail, auth, rewards, passport, role dashboards) · `src/app/verify/` — public verification · `src/app/api/` — API routes
- `src/lib/services.ts` — business rules, authorization, transactions, audit · `src/lib/security.ts` — hashing, sessions, sanitisation, rate limits · `src/lib/validation.ts` — strict schemas · `src/lib/store.ts` — local data adapter + seed data
- `src/db/`, `drizzle/` — PostgreSQL schema and RLS migration · `src/styles/design-tokens.css`, `tailwind.config.ts` — design tokens
- `messages/ar.json` / `en.json` — all UI copy · `tests/` — automated tests · `scripts/seed.ts`, `scripts/smoke-test.mjs` — demo seeding and smoke tests
- Companion documents: `README.md` (quick start), `SECURITY_AUDIT.md` (security checklist evidence), `DESIGN_TOKENS.md` (token provenance), `spec.md` (original build specification)
