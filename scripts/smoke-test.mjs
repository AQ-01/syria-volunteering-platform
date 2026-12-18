/** End-to-end smoke test against a running server. Usage: node scripts/smoke-test.mjs [baseUrl] */
import { readFileSync, existsSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:3100';
let failures = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
  if (!ok) failures += 1;
}

async function jarFetch(url, opts = {}, jar = new Map()) {
  const headers = { ...(opts.headers ?? {}) };
  const cookie = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  if (cookie) headers.cookie = cookie;
  const res = await fetch(url, { ...opts, headers, redirect: 'manual' });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) {
    for (const part of setCookie.split(/,(?=\s*[^;]+?=)/)) {
      const [pair] = part.trim().split(';');
      const idx = pair.indexOf('=');
      if (idx > 0) jar.set(pair.slice(0, idx), pair.slice(idx + 1));
    }
  }
  return res;
}

const health = await fetch(`${base}/api/health`).then((r) => r.json());
check('GET /api/health', health.ok === true);

const root = await fetch(`${base}/`, { redirect: 'manual' });
check('GET / redirects to default Arabic locale', [301, 302, 307, 308].includes(root.status) && (root.headers.get('location') ?? '').includes('/ar'), root.headers.get('location') ?? '');

for (const path of ['/ar', '/en', '/ar/opportunities', '/en/opportunities', '/ar/rewards', '/ar/login', '/ar/register']) {
  const res = await fetch(`${base}${path}`);
  const body = await res.text();
  check(`GET ${path} renders`, res.status === 200 && body.length > 500, `status ${res.status}, ${body.length} bytes`);
}

const arHtml = await (await fetch(`${base}/ar`)).text();
check('Arabic home is RTL with Arabic content', arHtml.includes('dir="rtl"') && arHtml.includes('تطوع'), '');
const enHtml = await (await fetch(`${base}/en`)).text();
check('English home is LTR', enHtml.includes('dir="ltr"'), '');

const opps = await (await fetch(`${base}/api/opportunities?governorate=aleppo`)).json();
check('GET /api/opportunities filters by governorate', Array.isArray(opps.opportunities) && opps.opportunities.every((o) => o.governorate === 'aleppo'), `${opps.opportunities?.length} results`);
check('Public opportunity payload has no contact channels', !JSON.stringify(opps).includes('wa.me'), '');

const credsPath = '.data/credentials.local.txt';
if (existsSync(credsPath)) {
  const creds = Object.fromEntries(readFileSync(credsPath, 'utf8').split('\n').filter(Boolean).map((l) => {
    const m = l.match(/\(([^)]+)\):\s*(\S+)/); return m ? [m[1], m[2]] : [l, ''];
  }));
  const jar = new Map();
  const volEmail = Object.keys(creds).find((k) => k.startsWith('volunteer@')) ?? 'volunteer@example.com';
  const login = await jarFetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: volEmail, password: creds[volEmail] }) }, jar);
  check('Volunteer login sets session cookie', login.status === 200 && jar.has('sv_session'), `status ${login.status}`);
  const me = await jarFetch(`${base}/api/auth/me`, {}, jar).then((r) => r.json());
  check('GET /api/auth/me returns volunteer', me.user?.role === 'volunteer', me.user?.email ?? '');

  const db = JSON.parse(readFileSync('.data/db.json', 'utf8'));
  const slug = db.volunteerProfiles.find((p) => p.isPublic)?.passportSlug;
  if (slug) {
    const pub = await (await fetch(`${base}/api/passport/${slug}`)).json();
    check('Public passport API exposes only public fields', pub.passport && !JSON.stringify(pub).includes('@example.') && pub.passport.totalVerifiedHours === 4, `hours=${pub.passport?.totalVerifiedHours}`);
    const verify = await fetch(`${base}/verify/${slug}`);
    check('GET /verify/[slug] renders verification page', verify.status === 200, `status ${verify.status}`);
    const passportPage = await fetch(`${base}/ar/passport/${slug}`);
    check('GET /ar/passport/[slug] renders with QR', passportPage.status === 200 && (await passportPage.text()).includes('data:image'), '');
  }

  // Strict schema: client-supplied points must be rejected
  const firstApp = db.applications[0];
  if (firstApp) {
    const strict = await jarFetch(`${base}/api/applications/${firstApp.id}/attendance`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ verifiedHours: 4, points: 99999 }) }, jar);
    check('Attendance API rejects client-supplied points (strict schema)', strict.status === 400, `status ${strict.status}`);
  }
  const dash = await jarFetch(`${base}/ar/dashboard`, {}, jar);
  check('Volunteer dashboard loads for logged-in user', dash.status === 200, `status ${dash.status}`);
}

const anonDash = await fetch(`${base}/ar/dashboard`, { redirect: 'manual' });
check('Anonymous dashboard redirects to login', [301, 302, 307, 308].includes(anonDash.status), `status ${anonDash.status}`);

console.log(failures === 0 ? '\nALL SMOKE CHECKS PASSED' : `\n${failures} SMOKE CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
