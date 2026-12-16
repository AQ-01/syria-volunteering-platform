# Antigravity Build Specification: Syria Volunteering Platform

## 1. Mission & Product Overview
Build a secure, bilingual (**Arabic-first RTL** with **English LTR** support), mobile-first web application that centralizes all volunteering opportunities across Syria in one verified platform—replacing fragmented WhatsApp groups and Telegram channels.

### Core User Roles
| Role | Primary Capabilities |
| :--- | :--- |
| **Volunteer** | Browse/filter all opportunities, contact organizations, apply for shifts, track verified activity in a **Volunteer Passport**, and earn **Points & Rewards**. |
| **Organization (NGO / Initiative)** | Seamlessly upload and announce volunteering opportunities, review/message applicants, and verify volunteer attendance to issue hours and points. |
| **Platform Admin** | Verify and approve organization registrations, moderate reported listings/messages, manage the rewards catalog, and review security audit logs. |

---

## 2. Design System & UI/UX Requirements
- **Official Design System:** Strictly follow the **Syrian Design System** from Figma:
  `https://www.figma.com/community/file/1556004909481885106/syrian-design-system-syria`
  - **Pre-build Step:** Inspect and extract the exact color tokens, typography scale, spacing system, border radii, elevation, and component variants from the Figma file (via Figma MCP or Figma API) into a central `design-tokens.css` / `tailwind.config.ts` before building UI components. Do not invent off-brand colors or arbitrary spacing.
- **RTL & Localization:**
  - Default locale: Arabic (`ar`, `dir="rtl"`). Secondary locale: English (`en`, `dir="ltr"`).
  - Use CSS logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`) across all components so RTL/LTR switching never breaks layouts.
- **Low-Bandwidth & Accessibility:**
  - Optimize for spotty connectivity and budget mobile devices: server-rendered pages, minimal client JS, compressed assets, skeleton loaders, and WCAG 2.1 AA contrast compliance.

---

## 3. Recommended Tech Stack
- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS (mapped to Syrian Design System tokens), `next-intl` for Arabic/English i18n.
- **Backend & API:** Next.js Server Actions / Route Handlers (strictly server-side validation and authorization).
- **Database & ORM:** PostgreSQL with Drizzle ORM or Prisma, enforcing **Row-Level Security (RLS)** at the database layer.
- **Authentication:** Secure session-based auth (HTTP-only, `Secure`, `SameSite=Lax` cookies) using Argon2id password hashing (or OAuth/email OTP), plus optional 2FA/TOTP for Organization and Admin accounts.
- **Validation & Security:** `zod` for all request/input schemas, `dompurify` (or strict plain-text escaping) for user-generated content, and Redis/in-memory rate limiting.

---

## 4. Core Functional Modules

### 4.1 Unified Opportunity Discovery Hub
- Single searchable feed aggregating all active opportunities across all 14 Syrian governorates plus **Remote / Diaspora** options.
- **Filters:** Governorate, category (Medical, Education, Relief, Reconstruction, Tech, Environment, etc.), commitment type (one-time shift, recurring, remote), date range, and verified-organization status.
- **Anti-Stale Mechanism:** Opportunities require an expiration date / shift date and automatically archive once expired or filled.

### 4.2 Volunteer-to-Organization Contact
- **In-App Messaging Thread:** Volunteers can message an organization directly from an opportunity page or active application without exposing personal phone numbers by default.
- **Optional Channel Handoff:** Organizations may attach an official WhatsApp/Telegram/email contact link, revealed only to authenticated users (or accepted applicants, configurable per listing) with rate-limiting to prevent scraping.
- **Abuse Reporting:** One-click report button on listings and messages, routed to Admin moderation.

### 4.3 Volunteer Profile & Digital Passport
- **Public/Private Toggle:** Volunteers control whether their profile is private or shareable via a unique verification URL.
- **Verified Activity Log:** Displays total verified hours, completed opportunities, skill tags, and organization endorsements.
- **Exportable Passport:** Printable/PDF-ready summary view with a QR code linking to the platform's public verification endpoint (`/verify/[passport_id]`) so universities, employers, or NGOs can confirm authenticity.

### 4.4 Points & Rewards System
- **Server-Authoritative Ledger:** Points are stored as an immutable append-only `points_ledger` (never a mutable client-side counter).
- **Earning Rules:** Points are awarded **only** when an authorized Organization member marks a volunteer's attendance as `completed` (e.g., base points per verified hour + completion bonus).
- **Anti-Gaming Caps:** Daily/per-shift hour caps and duplicate-check-in prevention.
- **Rewards Catalog:** Volunteers can redeem points for platform badges, training/course vouchers, or partner perks, tracked via `reward_redemptions`.

### 4.5 Organization Portal (Seamless Upload & Management)
- **Quick-Publish Flow:** Organizations can publish an opportunity in under 60 seconds using reusable templates (title, Arabic/English description, governorate, exact or general location, required skills, volunteer capacity, start/end times, points estimate).
- **Applicant & Attendance Management:** View applicants, approve/waitlist/message them, and mark attendance via one-click dashboard toggle or shift QR check-in.

---

## 5. Database Schema (PostgreSQL)

Implement normalized tables with UUID primary keys, `created_at`/`updated_at` timestamps, and strict foreign keys:

| Table | Purpose & Key Columns |
| :--- | :--- |
| `users` | `id`, `email`, `password_hash`, `role` (`volunteer`, `org_admin`, `platform_admin`), `is_verified`, `mfa_enabled`, `failed_login_attempts`, `locked_until` |
| `volunteer_profiles` | `user_id` (FK), `full_name`, `governorate`, `bio`, `skills` (text[]), `passport_slug`, `is_public`, `total_verified_hours` (computed/cached) |
| `organizations` | `id`, `name_ar`, `name_en`, `governorate`, `registration_doc_url`, `verification_status` (`pending`, `approved`, `suspended`), `contact_channels` (jsonb) |
| `organization_members` | `org_id` (FK), `user_id` (FK), `member_role` (`owner`, `coordinator`) |
| `opportunities` | `id`, `org_id` (FK), `title_ar`, `title_en`, `description_ar`, `description_en`, `governorate`, `is_remote`, `category`, `capacity`, `starts_at`, `ends_at`, `status` (`draft`, `open`, `filled`, `closed`, `archived`) |
| `applications` | `id`, `opportunity_id` (FK), `volunteer_id` (FK), `status` (`pending`, `accepted`, `rejected`, `withdrawn`), `note`, unique(`opportunity_id`, `volunteer_id`) |
| `attendance_logs` | `id`, `application_id` (FK), `verified_by` (FK `users`), `verified_hours`, `status` (`completed`, `no_show`), `verified_at` |
| `points_ledger` | `id`, `user_id` (FK), `delta` (int), `reason` (`shift_completed`, `reward_redeemed`, `admin_adjustment`), `reference_id`, `created_at` |
| `rewards` | `id`, `title_ar`, `title_en`, `cost_points`, `stock`, `is_active` |
| `reward_redemptions` | `id`, `user_id` (FK), `reward_id` (FK), `status` (`pending`, `fulfilled`, `cancelled`), `created_at` |
| `messages` | `id`, `opportunity_id` (FK), `sender_id` (FK), `recipient_org_id` (FK), `body`, `is_read`, `created_at` |
| `audit_logs` | `id`, `actor_id`, `action`, `target_table`, `target_id`, `metadata` (jsonb), `ip_hash`, `created_at` |

---

## 6. Application Pipelines

### 6.1 Core Operational Pipeline
1. **Org Onboarding:** Organization registers -> submits verification info -> Platform Admin reviews & sets `verification_status = 'approved'` -> Org can publish live listings.
2. **Opportunity Lifecycle:** Org publishes opportunity -> listing appears in filtered Discovery Hub -> Volunteers browse, message org, and apply -> Org accepts applicants -> shift occurs -> Org marks `attendance_logs.status = 'completed'`.
3. **Passport & Points Pipeline:** Attendance verification triggers an atomic DB transaction that: (a) updates `attendance_logs`, (b) appends earned points to `points_ledger`, (c) updates `volunteer_profiles.total_verified_hours`, and (d) writes an entry to `audit_logs`.

### 6.2 Request & Security Pipeline
Every mutating request must pass sequentially through:
1. **Edge / Rate Limiter:** IP + user-based throttling (stricter on `/login`, `/register`, `/messages`, `/apply`).
2. **TLS & Security Headers:** HTTPS-only, HSTS, `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
3. **Authentication:** Validate HTTP-only session token; reject expired or revoked sessions.
4. **Input Validation:** Parse body/query with strict `zod` schemas; reject unknown fields.
5. **Authorization (RBAC + RLS):** Verify user role AND resource ownership in server code AND enforce PostgreSQL RLS policies as defense-in-depth.
6. **Atomic DB Execution & Audit:** Use parameterized queries inside transactions; log sensitive actions to `audit_logs`.

### 6.3 CI/CD & Quality Pipeline
1. **Static Checks:** TypeScript (`tsc --noEmit`), ESLint, and Prettier on every commit.
2. **Security Scanning:** Dependency audit (`npm audit --audit-level=high`), secret scanning (no `.env` or keys in git), and SAST checks.
3. **Automated Tests:** Unit tests for points/hours ledger math and RBAC guards; integration tests for auth, application state transitions, and RLS isolation.
4. **Deployment:** Run database migrations safely, deploy to staging for smoke tests, then promote to production.

---

## 7. Cybersecurity & Backend Hardening Checklist (Non-Negotiable)
- **Zero Client Trust:** Never accept `role`, `user_id`, `points`, `verified_hours`, or `verification_status` from client payloads. Derive identity from the verified session and compute points/hours strictly server-side.
- **No Backdoors or Hardcoded Secrets:** Never include default admin credentials, debug bypass flags, or hardcoded API keys. Load all secrets from environment variables and provide `.env.example` only.
- **SQL Injection & XSS Prevention:** Use parameterized ORM queries exclusively (no raw string-interpolated SQL). Escape/sanitize all user-generated text before rendering; enforce strict CSP.
- **CSRF & Session Security:** Use HTTP-only, `Secure`, `SameSite=Lax` cookies with short-lived access tokens/rotatable sessions and account lockout after repeated failed logins.
- **IDOR Prevention:** Every `/api/opportunities/[id]`, `/api/applications/[id]`, and `/api/messages/[id]` endpoint must verify the caller owns the resource or belongs to the owning `organization_members` record.
- **PII Protection:** Hash or minimize stored IPs in `audit_logs`, never expose volunteer emails/phones in public API responses, and ensure `/verify/[passport_slug]` returns only public-approved non-sensitive fields.
- **Atomic Transactions for Points/Redemptions:** Use database transactions with row-level locking (`SELECT ... FOR UPDATE`) when redeeming rewards so race conditions cannot create negative balances.

---

## 8. Antigravity Execution Plan
Execute the build in these exact phases, verifying each phase before moving to the next:
1. **Phase 1 — Foundation & Design System:** Scaffold Next.js + TypeScript + Tailwind + `next-intl` (Arabic RTL default). Extract tokens from the Syrian Design System Figma file and configure theme variables.
2. **Phase 2 — Database & Auth:** Write PostgreSQL schema, migrations, RLS policies, and secure Argon2id + HTTP-only cookie authentication with RBAC middleware.
3. **Phase 3 — Organization Portal:** Build org registration, admin approval flow, opportunity creation/editing, and applicant management.
4. **Phase 4 — Volunteer Hub & Messaging:** Build the unified opportunity feed, multi-facet filters, application flow, and secure in-app messaging.
5. **Phase 5 — Passport & Points Engine:** Build attendance verification, atomic `points_ledger` transactions, rewards redemption, and the shareable Volunteer Passport with QR verification.
6. **Phase 6 — Security & Test Verification:** Run automated RBAC/IDOR/points-integrity tests, verify zero hardcoded secrets, check RTL/LTR rendering, and produce a `SECURITY_AUDIT.md` summary.
