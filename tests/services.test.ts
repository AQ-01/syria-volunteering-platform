import { beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { store } from '../src/lib/store';
import { hashPassword } from '../src/lib/security';
import {
  adminSetOrgVerification, applyToOpportunity, createOpportunity, getOwnPassport, getPointsBalance,
  getPublicPassport, listOpportunities, loginUser, redeemReward, registerUser, revealContact,
  sendMessage, ServiceError, setApplicationStatus, updateProfile, verifyAttendance,
} from '../src/lib/services';
import type { Role, User } from '../src/lib/types';

function nowIso(addDays = 0) { return new Date(Date.now() + addDays * 86400000).toISOString(); }

async function makeUser(role: Role, email: string, fullName = 'Test User'): Promise<User> {
  const user: User = {
    id: randomUUID(), email, passwordHash: await hashPassword('password123'), role,
    isVerified: false, mfaEnabled: false, failedLoginAttempts: 0, lockedUntil: null,
    createdAt: nowIso(), updatedAt: nowIso(),
  };
  store.data.users.push(user);
  store.data.volunteerProfiles.push({
    userId: user.id, fullName, governorate: 'aleppo', bio: '', skills: ['first_aid'],
    passportSlug: `test-${user.id.slice(0, 8)}`, isPublic: false, totalVerifiedHours: 0,
  });
  return user;
}
async function makeApprovedOrg(ownerEmail: string) {
  const owner = await makeUser('org_admin', ownerEmail, 'Org Owner');
  const orgId = randomUUID();
  store.data.organizations.push({
    id: orgId, nameAr: 'منظمة اختبار', nameEn: 'Test Org', governorate: 'aleppo', registrationDocUrl: '',
    verificationStatus: 'approved', contactChannels: { whatsapp: 'https://wa.me/963900000000' }, createdAt: nowIso(), updatedAt: nowIso(),
  });
  store.data.organizationMembers.push({ orgId, userId: owner.id, memberRole: 'owner' });
  return { owner, orgId };
}
function oppInput(orgId: string) {
  return {
    orgId, titleAr: 'فرصة اختبار', titleEn: 'Test opportunity', descriptionAr: 'وصف', descriptionEn: 'Description',
    governorate: 'aleppo', category: 'relief', commitment: 'one_time', capacity: 5,
    startsAt: nowIso(2), endsAt: nowIso(3), status: 'open',
  };
}

describe('RBAC / IDOR guards', () => {
  beforeEach(() => store.resetForTests());

  it('only admins can approve organizations; volunteers cannot publish', async () => {
    const admin = await makeUser('platform_admin', 'admin@test.sy');
    const volunteer = await makeUser('volunteer', 'vol@test.sy');
    const { owner, orgId } = await makeApprovedOrg('org@test.sy');
    expect(() => adminSetOrgVerification(volunteer, orgId, 'suspended')).toThrow(ServiceError);
    expect(() => createOpportunity(volunteer, oppInput(orgId))).toThrow(ServiceError);
    expect(() => createOpportunity(owner, oppInput(randomUUID()))).toThrow(ServiceError); // not a member of that org
    const opp = createOpportunity(owner, oppInput(orgId));
    expect(opp.status).toBe('open');
    expect(adminSetOrgVerification(admin, orgId, 'suspended').verificationStatus).toBe('suspended');
  });

  it('org B cannot accept/verify applications of org A (IDOR)', async () => {
    const { owner: ownerA, orgId: orgA } = await makeApprovedOrg('a@test.sy');
    const { owner: ownerB } = await makeApprovedOrg('b@test.sy');
    const volunteer = await makeUser('volunteer', 'v2@test.sy');
    const opp = createOpportunity(ownerA, oppInput(orgA));
    const app = applyToOpportunity(volunteer, opp.id, 'ready');
    expect(() => setApplicationStatus(ownerB, app.id, 'accepted')).toThrow(ServiceError);
    expect(() => verifyAttendance(ownerB, app.id, 4)).toThrow(ServiceError);
    setApplicationStatus(ownerA, app.id, 'accepted');
    expect(() => verifyAttendance(volunteer, app.id, 4)).toThrow(ServiceError);
  });

  it('attendance must be accepted first, cannot double-count, and credits points + passport atomically', async () => {
    const { owner, orgId } = await makeApprovedOrg('org2@test.sy');
    const volunteer = await makeUser('volunteer', 'v3@test.sy');
    const opp = createOpportunity(owner, oppInput(orgId));
    const app = applyToOpportunity(volunteer, opp.id);
    expect(() => verifyAttendance(owner, app.id, 4)).toThrow(/accepted/);
    setApplicationStatus(owner, app.id, 'accepted');
    const log = verifyAttendance(owner, app.id, 4);
    expect(log.pointsAwarded).toBe(55); // 4*10 + 15 bonus, server-computed
    expect(getPointsBalance(volunteer.id)).toBe(55);
    expect(getOwnPassport(volunteer).profile?.totalVerifiedHours).toBe(4);
    expect(() => verifyAttendance(owner, app.id, 4)).toThrow(/duplicate/i);
    expect(getPointsBalance(volunteer.id)).toBe(55); // unchanged after rejected duplicate
    expect(store.data.auditLogs.some((l) => l.action === 'attendance.verify')).toBe(true);
  });

  it('duplicate applications are rejected', async () => {
    const { owner, orgId } = await makeApprovedOrg('org3@test.sy');
    const volunteer = await makeUser('volunteer', 'v4@test.sy');
    const opp = createOpportunity(owner, oppInput(orgId));
    applyToOpportunity(volunteer, opp.id);
    expect(() => applyToOpportunity(volunteer, opp.id)).toThrow(/already applied/i);
  });

  it('contact channels stay hidden from anonymous/wrong-policy users and reveal to accepted applicants', async () => {
    const { owner, orgId } = await makeApprovedOrg('org4@test.sy');
    const volunteer = await makeUser('volunteer', 'v5@test.sy');
    const opp = createOpportunity(owner, { ...oppInput(orgId), contactRevealPolicy: 'accepted' });
    expect(() => revealContact(volunteer, opp.id)).toThrow(ServiceError);
    const app = applyToOpportunity(volunteer, opp.id);
    setApplicationStatus(owner, app.id, 'accepted');
    expect(revealContact(volunteer, opp.id).channels.whatsapp).toContain('wa.me');
  });

  it('public passport exposes nothing until the owner makes it public, and never email/phone', async () => {
    const volunteer = await makeUser('volunteer', 'v6@test.sy');
    const slug = store.data.volunteerProfiles.find((p) => p.userId === volunteer.id)!.passportSlug;
    expect(getPublicPassport(slug)).toBeNull();
    updateProfile(volunteer, { isPublic: true });
    const pub = getPublicPassport(slug);
    expect(pub?.fullName).toBe('Test User');
    expect(JSON.stringify(pub)).not.toContain('v6@test.sy');
  });

  it('reward redemption is balance- and stock-checked atomically (no negative balances)', async () => {
    const volunteer = await makeUser('volunteer', 'v7@test.sy');
    const reward = store.data.rewards[0]!; // seeded, cost 100
    expect(() => redeemReward(volunteer, reward.id)).toThrow(/Insufficient/);
    store.data.pointsLedger.push({ id: randomUUID(), userId: volunteer.id, delta: 250, reason: 'admin_adjustment', referenceId: null, createdAt: nowIso() });
    const before = reward.stock;
    const { balance } = redeemReward(volunteer, reward.id);
    expect(balance).toBe(150);
    expect(store.data.rewards.find((r) => r.id === reward.id)?.stock).toBe(before - 1);
    redeemReward(volunteer, reward.id); // 150 - 100 = 50 remaining
    expect(() => redeemReward(volunteer, reward.id)).toThrow(/Insufficient/);
    expect(getPointsBalance(volunteer.id)).toBe(50); // never negative; failed redeem changed nothing
  });

  it('messaging threads volunteer <-> org without exposing personal contact details', async () => {
    const { owner, orgId } = await makeApprovedOrg('org5@test.sy');
    const volunteer = await makeUser('volunteer', 'v8@test.sy');
    const opp = createOpportunity(owner, oppInput(orgId));
    const msg = sendMessage(volunteer, { opportunityId: opp.id, body: 'Hello, I can help' });
    expect(msg.recipientOrgId).toBe(orgId);
    expect(msg.volunteerId).toBe(volunteer.id);
    const reply = sendMessage(owner, { opportunityId: opp.id, body: 'Welcome aboard', volunteerId: volunteer.id });
    expect(reply.senderId).toBe(owner.id);
  });

  it('expired opportunities auto-archive and leave the discovery feed', async () => {
    const { owner, orgId } = await makeApprovedOrg('org6@test.sy');
    createOpportunity(owner, { ...oppInput(orgId), startsAt: nowIso(-3), endsAt: nowIso(-1) });
    expect(listOpportunities({}).some((o) => o.titleEn === 'Test opportunity')).toBe(false);
  });
});

describe('auth', () => {
  beforeEach(() => store.resetForTests());

  it('registers organizations as pending with a passport profile, and rejects duplicate emails', async () => {
    const { user } = await registerUser({
      email: 'NewOrg@Test.sy', password: 'password123', fullName: 'Founder', governorate: 'homs',
      accountType: 'organization', orgNameAr: 'ج', orgNameEn: 'New Org',
    });
    expect(user.role).toBe('org_admin');
    expect(store.data.organizations.some((o) => o.nameEn === 'New Org' && o.verificationStatus === 'pending')).toBe(true);
    await expect(registerUser({
      email: 'neworg@test.sy', password: 'password123', fullName: 'Dup', governorate: 'homs', accountType: 'volunteer',
    })).rejects.toThrow(/already registered/i);
  });

  it('locks the account after repeated failed logins', async () => {
    await registerUser({ email: 'lock@test.sy', password: 'password123', fullName: 'Lock Me', governorate: 'hama', accountType: 'volunteer' });
    for (let i = 0; i < 5; i++) await expect(loginUser('lock@test.sy', 'wrong-password')).rejects.toThrow(/Invalid/);
    await expect(loginUser('lock@test.sy', 'password123')).rejects.toThrow(/locked/i);
  });
});
