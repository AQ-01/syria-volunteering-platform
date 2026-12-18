# Deploying to Netlify

The app is Netlify-ready: `netlify.toml` builds the Next.js app with
`@netlify/plugin-nextjs` (Node 22), the GitHub repository is
<https://github.com/AQ-01/syria-volunteering-platform>, and every push to
`main` can auto-deploy.

## How it runs on Netlify

- Pages are server-rendered by Netlify Functions (Next.js runtime plugin);
  `src/middleware.ts` (next-intl locale routing) runs as edge middleware.
- Netlify has no persistent project disk, so the app detects Netlify
  (`NETLIFY=true`, also forced by `STORE_MEMORY=1` in `netlify.toml`) and
  uses the in-memory store. Public listings/rewards are re-seeded on every
  cold start, and the demo accounts below are re-seeded from environment
  variables (`applyEnvSeed` in `src/lib/store.ts`).
- **Important limitation:** data created at runtime (new registrations,
  applications, points) lives only in that function instance's memory and is
  lost on cold starts/redeploys. That is fine for a public demo/showcase.
  For real production persistence, use PostgreSQL — the Drizzle schema and
  RLS migration are ready (`src/db/`, `drizzle/0000_init.sql`; e.g. a free
  Neon/Supabase Postgres via `DATABASE_URL`) and the service layer is the
  single swap point. See `GOVERNMENT_BRIEFING.md` §11.

## Environment variables (set in Netlify: Site settings → Environment variables)

| Variable | Value |
| :--- | :--- |
| `SEED_ADMIN_EMAIL` | the demo admin address configured in Netlify (same address as in your local credentials file) |
| `SEED_ADMIN_PASSWORD` | secret — stored locally in `.data/netlify-credentials.local.txt` (git-ignored), rotate after first login |
| `SEED_ORG_EMAIL` | the demo organization address configured in Netlify (same as above) |
| `SEED_ORG_PASSWORD` | secret — same local file |
| `SEED_VOLUNTEER_EMAIL` | the demo volunteer address configured in Netlify (same as above) |
| `SEED_VOLUNTEER_PASSWORD` | secret — same local file (volunteer is seeded with 4 verified hours / 55 points, public passport `demo-volunteer-netlify`) |

`STORE_MEMORY=1` and `NODE_VERSION=22` are already set in `netlify.toml`.
Never commit real passwords to git; the credentials file above is excluded
by `.gitignore` (`.data/`).

## Deploy steps (GitHub → Netlify)

1. Push `main` to GitHub (done for the initial release; later changes:
   `git add -A && git commit -m "…" && git push`).
2. In Netlify: **Add new site → Import an existing project → GitHub** →
   select `AQ-01/syria-volunteering-platform`. Netlify reads `netlify.toml`
   (build command `npm run build`, publish `.next`, Next.js plugin).
3. Add the `SEED_*` environment variables, then **Trigger deploy** if the
   first build ran without them.
4. Verify: open the site URL → `/ar` (Arabic RTL home), log in as the demo
   volunteer, check `/verify/demo-volunteer-netlify`.

Local pre-deploy check of serverless mode:

```bash
npm run build
# start with STORE_MEMORY=1 and SEED_* passwords set (see scripts/verify-netlify-mode.mjs)
node scripts/verify-netlify-mode.mjs http://localhost:3101
```

## After deployment

- Connect a custom domain in Site settings → Domain management.
- Rotate the seeded passwords after the first admin login.
- Plan the PostgreSQL migration before inviting real organizations
  (runtime-created data is ephemeral until then — see limitation above).
