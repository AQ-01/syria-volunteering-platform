/** Verify serverless/env-seed mode (e.g. Netlify): STORE_MEMORY=1 + SEED_* env passwords.
 *  Usage: node scripts/verify-netlify-mode.mjs [baseUrl] [credentialsFile]
 *  Against the deployed site, also set SEED_ADMIN_EMAIL / SEED_ORG_EMAIL / SEED_VOLUNTEER_EMAIL
 *  to the addresses configured there (fallbacks below are placeholders). */
import { readFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:3101';
const credsFile = process.argv[3] ?? '.data/netlify-credentials.local.txt';
const creds = Object.fromEntries(
  readFileSync(credsFile, 'utf8').split('\n').filter(Boolean).map((l) => {
    const i = l.indexOf(': ');
    return [l.slice(0, i).trim(), l.slice(i + 2).trim()];
  }),
);
let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`); if (!ok) failures += 1; };

async function login(email, password) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, user: body.user };
}

const health = await fetch(`${base}/api/health`).then((r) => r.json()).catch(() => ({}));
check('health endpoint', health.ok === true);

const opps = await fetch(`${base}/api/opportunities`).then((r) => r.json()).catch(() => ({}));
check('seeded opportunities served', Array.isArray(opps.opportunities) && opps.opportunities.length >= 6, `${opps.opportunities?.length} listings`);

const vol = await login(process.env.SEED_VOLUNTEER_EMAIL ?? 'volunteer@example.com', creds.volunteer);
check('env-seeded volunteer can log in', vol.status === 200 && vol.user?.role === 'volunteer', `status ${vol.status}`);

const org = await login(process.env.SEED_ORG_EMAIL ?? 'org@example.com', creds.org);
check('env-seeded organization can log in', org.status === 200 && org.user?.role === 'org_admin', `status ${org.status}`);

const admin = await login(process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com', creds.admin);
check('env-seeded admin can log in', admin.status === 200 && admin.user?.role === 'platform_admin', `status ${admin.status}`);

const passportRes = await fetch(`${base}/api/passport/demo-volunteer-netlify`);
const passport = await passportRes.json().catch(() => ({}));
check(
  'seeded passport: 4 verified hours, no email leak',
  passportRes.status === 200 && passport.passport?.totalVerifiedHours === 4 && !JSON.stringify(passport).includes('@example.'),
  `hours=${passport.passport?.totalVerifiedHours}`,
);

console.log(failures === 0 ? '\nALL SERVERLESS-MODE CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
