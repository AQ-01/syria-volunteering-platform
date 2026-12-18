/**
 * Seed script (`npm run seed`).
 * Creates ONE platform admin, ONE approved demo organization and ONE volunteer
 * with a verified shift — only when the corresponding emails do not exist yet.
 * Passwords come from SEED_* env vars; if unset, random passwords are generated
 * and written to `.data/credentials.local.txt` (git-ignored, mode: local only).
 * Nothing is hardcoded (spec §7).
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { store } from '../src/lib/store';
import { applyToOpportunity, createOpportunity, registerUser, setApplicationStatus, updateProfile, verifyAttendance } from '../src/lib/services';
import { hashPassword } from '../src/lib/security';
import type { User } from '../src/lib/types';

function passwordFor(envName: string, generated: Record<string, string>, label: string): string {
  const fromEnv = process.env[envName];
  if (fromEnv) return fromEnv;
  const pw = randomBytes(12).toString('base64url');
  generated[label] = pw;
  return pw;
}

async function main() {
  const generated: Record<string, string> = {};
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com').toLowerCase();
  const orgEmail = (process.env.SEED_ORG_EMAIL ?? 'org@example.com').toLowerCase();
  const volunteerEmail = (process.env.SEED_VOLUNTEER_EMAIL ?? 'volunteer@example.com').toLowerCase();

  let admin = store.data.users.find((u) => u.email === adminEmail);
  if (!admin) {
    const pw = passwordFor('SEED_ADMIN_PASSWORD', generated, `admin (${adminEmail})`);
    admin = {
      id: (await import('node:crypto')).randomUUID(), email: adminEmail, passwordHash: await hashPassword(pw),
      role: 'platform_admin', isVerified: true, mfaEnabled: false, failedLoginAttempts: 0, lockedUntil: null,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    store.data.users.push(admin);
    console.log(`Created platform admin: ${adminEmail}`);
  } else console.log(`Admin already exists: ${adminEmail}`);

  let orgUser = store.data.users.find((u) => u.email === orgEmail);
  if (!orgUser) {
    const pw = passwordFor('SEED_ORG_PASSWORD', generated, `organization (${orgEmail})`);
    const res = await registerUser({
      email: orgEmail, password: pw, fullName: 'Demo Organization Owner', governorate: 'aleppo',
      accountType: 'organization', orgNameAr: 'منظمة تجريبية', orgNameEn: 'Demo Organization',
    });
    orgUser = res.user;
    const org = store.data.organizations.find((o) => o.nameEn === 'Demo Organization');
    if (org) { org.verificationStatus = 'approved'; store.save(); }
    console.log(`Created approved demo organization user: ${orgEmail}`);
  } else console.log(`Organization user already exists: ${orgEmail}`);

  let volunteer = store.data.users.find((u) => u.email === volunteerEmail);
  if (!volunteer) {
    const pw = passwordFor('SEED_VOLUNTEER_PASSWORD', generated, `volunteer (${volunteerEmail})`);
    const res = await registerUser({
      email: volunteerEmail, password: pw, fullName: 'Demo Volunteer', governorate: 'aleppo',
      accountType: 'volunteer', skills: ['first_aid', 'logistics'], bio: 'Seeded demo volunteer.',
    });
    volunteer = res.user;
    console.log(`Created demo volunteer: ${volunteerEmail}`);
  } else console.log(`Volunteer already exists: ${volunteerEmail}`);

  // Give the demo volunteer one verified shift on an opportunity owned by the demo organization.
  const alreadyVerified = store.data.attendanceLogs.length > 0;
  if (!alreadyVerified) {
    try {
      const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString();
      const opp = createOpportunity(orgUser as User, {
        titleAr: 'فرصة تجريبية — يوم تطوعي مفتوح', titleEn: 'Demo opportunity — open volunteer day',
        descriptionAr: 'فرصة تجريبية أنشأها سكربت البذر.', descriptionEn: 'Demo opportunity created by the seed script.',
        governorate: 'aleppo', category: 'community', commitment: 'one_time', capacity: 10,
        startsAt: inDays(3), endsAt: inDays(4), status: 'open',
      });
      const app = applyToOpportunity(volunteer as User, opp.id, 'Seeded demo application');
      setApplicationStatus(orgUser as User, app.id, 'accepted');
      verifyAttendance(orgUser as User, app.id, 4);
      updateProfile(volunteer as User, { isPublic: true });
      console.log('Verified a 4-hour demo shift for the demo volunteer (passport is public).');
    } catch (e) {
      console.log(`Demo shift skipped: ${e instanceof Error ? e.message : e}`);
    }
  }

  if (Object.keys(generated).length > 0) {
    const dir = join(process.cwd(), '.data');
    mkdirSync(dir, { recursive: true });
    const path = join(dir, 'credentials.local.txt');
    writeFileSync(path, Object.entries(generated).map(([label, pw]) => `${label}: ${pw}`).join('\n') + '\n');
    console.log(`Generated passwords written to ${path} (LOCAL ONLY — never commit, delete after first login).`);
  }
  console.log('Seed complete. Log in at /ar/login');
}

main().catch((e) => { console.error(e); process.exit(1); });
