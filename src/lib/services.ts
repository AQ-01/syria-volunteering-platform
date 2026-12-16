import { randomBytes, randomUUID } from 'node:crypto';
import { store } from './store';
import { balanceFromLedger, computeEarnedPoints, dailyHoursRemaining } from './points';
import { generateSessionToken, hashIp, hashPassword, hashSessionToken, sanitizeText, SESSION_TTL_MS, verifyPassword } from './security';
import type {
  Application, ApplicationStatus, AttendanceLog, Message, Opportunity, OpportunityStatus,
  Organization, OrgVerificationStatus, Report, Reward, Role, User,
} from './types';

export class ServiceError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const notFound = (what = 'Resource') => new ServiceError(404, `${what} not found`);
const forbidden = (msg = 'Forbidden') => new ServiceError(403, msg);

const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 15 * 60 * 1000;

function audit(data: typeof store.data, actorId: string | null, action: string, targetTable: string, targetId: string | null, metadata: Record<string, unknown> = {}, ip?: string | null) {
  data.auditLogs.push({ id: randomUUID(), actorId, action, targetTable, targetId, metadata, ipHash: hashIp(ip), createdAt: new Date().toISOString() });
}
function nowIso() { return new Date().toISOString(); }
function slugify(text: string): string {
  const s = text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return (s || 'volunteer').slice(0, 40);
}
export function isOrgMember(userId: string, orgId: string): boolean {
  return store.data.organizationMembers.some((m) => m.userId === userId && m.orgId === orgId);
}
export function orgsForUser(userId: string): string[] {
  return store.data.organizationMembers.filter((m) => m.userId === userId).map((m) => m.orgId);
}
function orgOfOpportunity(opp: Opportunity) { return store.data.organizations.find((o) => o.id === opp.orgId); }

/** Anti-stale: expire / fill opportunities deterministically on read (spec §4.1). */
export function archiveStaleOpportunities() {
  const now = Date.now(); let changed = false;
  for (const opp of store.data.opportunities) {
    if (opp.status === 'open' && new Date(opp.endsAt).getTime() < now) { opp.status = 'archived'; changed = true; }
    if (opp.status === 'open') {
      const accepted = store.data.applications.filter((a) => a.opportunityId === opp.id && a.status === 'accepted').length;
      if (accepted >= opp.capacity) { opp.status = 'filled'; changed = true; }
    }
  }
  if (changed) store.save();
}

// ---------------- Auth ----------------
export interface RegisterInput {
  email: string; password: string; fullName: string; governorate: string;
  bio?: string; skills?: string[]; accountType: 'volunteer' | 'organization';
  orgNameAr?: string; orgNameEn?: string; registrationDocUrl?: string;
}

export async function registerUser(input: RegisterInput, ip?: string | null): Promise<{ user: User; token: string }> {
  const email = input.email.toLowerCase().trim();
  if (store.data.users.some((u) => u.email === email)) throw new ServiceError(409, 'Email already registered');
  const passwordHash = await hashPassword(input.password);
  const userId = randomUUID();
  const user: User = {
    id: userId, email, passwordHash,
    role: input.accountType === 'organization' ? 'org_admin' : 'volunteer',
    isVerified: false, mfaEnabled: false, failedLoginAttempts: 0, lockedUntil: null,
    createdAt: nowIso(), updatedAt: nowIso(),
  };
  const token = generateSessionToken();
  store.transaction((data) => {
    data.users.push(user);
    data.volunteerProfiles.push({
      userId, fullName: sanitizeText(input.fullName, 120), governorate: input.governorate,
      bio: sanitizeText(input.bio ?? '', 600), skills: (input.skills ?? []).map((s) => sanitizeText(s, 40)),
      passportSlug: `${slugify(input.fullName)}-${randomBytes(3).toString('hex')}`,
      isPublic: false, totalVerifiedHours: 0,
    });
    if (input.accountType === 'organization') {
      const orgId = randomUUID();
      data.organizations.push({
        id: orgId, nameAr: sanitizeText(input.orgNameAr ?? '', 160), nameEn: sanitizeText(input.orgNameEn ?? '', 160),
        governorate: input.governorate, registrationDocUrl: input.registrationDocUrl ?? '',
        verificationStatus: 'pending', contactChannels: {}, createdAt: nowIso(), updatedAt: nowIso(),
      });
      data.organizationMembers.push({ orgId, userId, memberRole: 'owner' });
    }
    data.sessions.push({ id: hashSessionToken(token), userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(), createdAt: nowIso() });
    audit(data, userId, 'auth.register', 'users', userId, { accountType: input.accountType }, ip);
  });
  return { user, token };
}

export async function loginUser(emailRaw: string, password: string, ip?: string | null): Promise<{ user: User; token: string }> {
  const email = emailRaw.toLowerCase().trim();
  const user = store.data.users.find((u) => u.email === email);
  if (!user) throw new ServiceError(401, 'Invalid email or password');
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    throw new ServiceError(423, 'Account temporarily locked due to repeated failed logins');
  }
  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) {
    store.transaction((data) => {
      const u = data.users.find((x) => x.id === user.id)!;
      u.failedLoginAttempts += 1;
      if (u.failedLoginAttempts >= MAX_FAILED_LOGINS) u.lockedUntil = new Date(Date.now() + LOCK_MS).toISOString();
      u.updatedAt = nowIso();
      audit(data, u.id, 'auth.login_failed', 'users', u.id, { attempts: u.failedLoginAttempts }, ip);
    });
    throw new ServiceError(401, 'Invalid email or password');
  }
  const token = generateSessionToken();
  store.transaction((data) => {
    const u = data.users.find((x) => x.id === user.id)!;
    u.failedLoginAttempts = 0; u.lockedUntil = null; u.updatedAt = nowIso();
    data.sessions.push({ id: hashSessionToken(token), userId: u.id, expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(), createdAt: nowIso() });
    audit(data, u.id, 'auth.login', 'users', u.id, {}, ip);
  });
  return { user, token };
}

export function userBySessionToken(token: string | undefined): User | null {
  if (!token) return null;
  const hashed = hashSessionToken(token);
  const session = store.data.sessions.find((s) => s.id === hashed);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) {
    store.data.sessions = store.data.sessions.filter((s) => s.id !== hashed); store.save(); return null;
  }
  return store.data.users.find((u) => u.id === session.userId) ?? null;
}

export function logoutUser(token: string | undefined, ip?: string | null) {
  if (!token) return;
  const hashed = hashSessionToken(token);
  const session = store.data.sessions.find((s) => s.id === hashed);
  store.transaction((data) => {
    data.sessions = data.sessions.filter((s) => s.id !== hashed);
    if (session) audit(data, session.userId, 'auth.logout', 'users', session.userId, {}, ip);
  });
}

export function requireRole(actor: User | null, ...roles: Role[]): User {
  if (!actor) throw new ServiceError(401, 'Authentication required');
  if (!roles.includes(actor.role)) throw forbidden('Insufficient permissions');
  return actor;
}

// ---------------- Opportunities ----------------
export interface OpportunityFilters {
  q?: string; governorate?: string; category?: string; commitment?: string;
  verifiedOnly?: boolean; from?: string; to?: string; remoteOnly?: boolean;
}

export function listOpportunities(filters: OpportunityFilters = {}): Opportunity[] {
  archiveStaleOpportunities();
  const q = filters.q?.toLowerCase().trim();
  return store.data.opportunities
    .filter((o) => o.status === 'open')
    .filter((o) => !filters.governorate || o.governorate === filters.governorate)
    .filter((o) => !filters.category || o.category === filters.category)
    .filter((o) => !filters.commitment || o.commitment === filters.commitment)
    .filter((o) => !filters.remoteOnly || o.isRemote)
    .filter((o) => !filters.from || new Date(o.endsAt) >= new Date(filters.from))
    .filter((o) => !filters.to || new Date(o.startsAt) <= new Date(filters.to))
    .filter((o) => !filters.verifiedOnly || orgOfOpportunity(o)?.verificationStatus === 'approved')
    .filter((o) => !q || [o.titleAr, o.titleEn, o.descriptionAr, o.descriptionEn, o.locationDetail, ...o.requiredSkills].join(' ').toLowerCase().includes(q))
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
}

export function getOpportunity(id: string, actor: User | null): Opportunity {
  archiveStaleOpportunities();
  const opp = store.data.opportunities.find((o) => o.id === id);
  if (!opp) throw notFound('Opportunity');
  if (opp.status === 'draft') {
    if (!actor || !(actor.role === 'platform_admin' || isOrgMember(actor.id, opp.orgId))) throw notFound('Opportunity');
  }
  return opp;
}

export function createOpportunity(actor: User, input: Record<string, unknown>, ip?: string | null): Opportunity {
  requireRole(actor, 'org_admin', 'platform_admin');
  const orgId = typeof input.orgId === 'string' ? input.orgId : orgsForUser(actor.id)[0];
  if (!orgId || (actor.role !== 'platform_admin' && !isOrgMember(actor.id, orgId))) throw forbidden('You do not belong to this organization');
  const org = store.data.organizations.find((o) => o.id === orgId);
  if (!org) throw notFound('Organization');
  if (org.verificationStatus !== 'approved') throw forbidden('Organization must be approved by a platform admin before publishing');
  const opp: Opportunity = {
    id: randomUUID(), orgId,
    titleAr: sanitizeText(String(input.titleAr ?? ''), 200), titleEn: sanitizeText(String(input.titleEn ?? ''), 200),
    descriptionAr: sanitizeText(String(input.descriptionAr ?? ''), 4000), descriptionEn: sanitizeText(String(input.descriptionEn ?? ''), 4000),
    locationDetail: sanitizeText(String(input.locationDetail ?? ''), 300),
    governorate: String(input.governorate ?? ''), isRemote: Boolean(input.isRemote),
    category: String(input.category ?? ''), commitment: String(input.commitment ?? 'one_time'),
    requiredSkills: Array.isArray(input.requiredSkills) ? (input.requiredSkills as string[]).map((s) => sanitizeText(String(s), 40)) : [],
    capacity: Number(input.capacity), startsAt: String(input.startsAt), endsAt: String(input.endsAt),
    status: (input.status === 'draft' ? 'draft' : 'open') as OpportunityStatus,
    contactRevealPolicy: input.contactRevealPolicy === 'accepted' ? 'accepted' : 'authenticated',
    createdAt: nowIso(), updatedAt: nowIso(),
  };
  if (!opp.titleAr || !opp.titleEn || !opp.governorate || !opp.category) throw new ServiceError(400, 'Missing required opportunity fields');
  if (new Date(opp.endsAt) <= new Date(opp.startsAt)) throw new ServiceError(400, 'endsAt must be after startsAt');
  store.transaction((data) => { data.opportunities.push(opp); audit(data, actor.id, 'opportunity.create', 'opportunities', opp.id, { orgId }, ip); });
  return opp;
}

export function updateOpportunityStatus(actor: User, id: string, status: OpportunityStatus, ip?: string | null): Opportunity {
  const opp = getOpportunity(id, actor);
  if (actor.role !== 'platform_admin' && !isOrgMember(actor.id, opp.orgId)) throw forbidden();
  return store.transaction((data) => {
    const o = data.opportunities.find((x) => x.id === id)!;
    o.status = status; o.updatedAt = nowIso();
    audit(data, actor.id, 'opportunity.status', 'opportunities', id, { status }, ip);
    return o;
  });
}

export function orgOpportunities(actor: User): Opportunity[] {
  requireRole(actor, 'org_admin', 'platform_admin');
  const ids = actor.role === 'platform_admin' ? null : orgsForUser(actor.id);
  return store.data.opportunities.filter((o) => !ids || ids.includes(o.orgId));
}

// ---------------- Applications & attendance ----------------
export function applyToOpportunity(actor: User, opportunityId: string, note = '', ip?: string | null): Application {
  requireRole(actor, 'volunteer');
  const opp = getOpportunity(opportunityId, actor);
  if (opp.status !== 'open') throw new ServiceError(409, 'Opportunity is not open for applications');
  if (store.data.applications.some((a) => a.opportunityId === opportunityId && a.volunteerId === actor.id)) {
    throw new ServiceError(409, 'You have already applied to this opportunity');
  }
  const app: Application = { id: randomUUID(), opportunityId, volunteerId: actor.id, status: 'pending', note: sanitizeText(note, 1000), createdAt: nowIso(), updatedAt: nowIso() };
  store.transaction((data) => { data.applications.push(app); audit(data, actor.id, 'application.create', 'applications', app.id, { opportunityId }, ip); });
  return app;
}

export function listApplicationsForOpportunity(actor: User, opportunityId: string): Application[] {
  const opp = getOpportunity(opportunityId, actor);
  if (actor.role !== 'platform_admin' && !isOrgMember(actor.id, opp.orgId)) throw forbidden();
  return store.data.applications.filter((a) => a.opportunityId === opportunityId);
}

export function setApplicationStatus(actor: User, applicationId: string, status: ApplicationStatus, ip?: string | null): Application {
  const app = store.data.applications.find((a) => a.id === applicationId);
  if (!app) throw notFound('Application');
  const opp = getOpportunity(app.opportunityId, actor);
  if (status === 'withdrawn') {
    if (app.volunteerId !== actor.id) throw forbidden('Only the applicant can withdraw');
  } else if (actor.role !== 'platform_admin' && !isOrgMember(actor.id, opp.orgId)) {
    throw forbidden('Only organization members can change application status');
  }
  return store.transaction((data) => {
    const a = data.applications.find((x) => x.id === applicationId)!;
    a.status = status; a.updatedAt = nowIso();
    audit(data, actor.id, 'application.status', 'applications', applicationId, { status }, ip);
    return a;
  });
}

export function applicationsForVolunteer(actor: User): Application[] {
  requireRole(actor, 'volunteer');
  return store.data.applications.filter((a) => a.volunteerId === actor.id);
}
export function pendingApplicationsForOrg(actor: User): (Application & { opportunity?: Opportunity })[] {
  requireRole(actor, 'org_admin', 'platform_admin');
  const orgIds = actor.role === 'platform_admin' ? null : orgsForUser(actor.id);
  return store.data.applications
    .filter((a) => { const o = store.data.opportunities.find((x) => x.id === a.opportunityId); return o && (!orgIds || orgIds.includes(o.orgId)); })
    .map((a) => ({ ...a, opportunity: store.data.opportunities.find((o) => o.id === a.opportunityId) }));
}

/**
 * Attendance verification → passport hours + points ledger, atomically (spec §6.1.3).
 * Points/hours are computed ONLY here, server-side; any client-supplied values are ignored by the route schema.
 */
export function verifyAttendance(actor: User, applicationId: string, verifiedHours: number, outcome: 'completed' | 'no_show' = 'completed', ip?: string | null): AttendanceLog {
  const app = store.data.applications.find((a) => a.id === applicationId);
  if (!app) throw notFound('Application');
  const opp = getOpportunity(app.opportunityId, actor);
  if (actor.role !== 'platform_admin' && !isOrgMember(actor.id, opp.orgId)) throw forbidden('Only members of the owning organization can verify attendance');
  if (app.status !== 'accepted') throw new ServiceError(409, 'Application must be accepted before attendance verification');
  if (store.data.attendanceLogs.some((l) => l.applicationId === applicationId && l.status === 'completed')) {
    throw new ServiceError(409, 'Attendance already verified for this application (duplicate check-in prevented)');
  }
  let points = 0;
  if (outcome === 'completed') {
    const today = nowIso().slice(0, 10);
    const hoursToday = store.data.attendanceLogs
      .filter((l) => l.status === 'completed' && l.verifiedAt.slice(0, 10) === today)
      .filter((l) => store.data.applications.find((a) => a.id === l.applicationId)?.volunteerId === app.volunteerId)
      .reduce((s, l) => s + l.verifiedHours, 0);
    if (verifiedHours > dailyHoursRemaining(hoursToday)) throw new ServiceError(400, `Exceeds daily verified-hours cap (${dailyHoursRemaining(hoursToday)}h remaining today)`);
    points = computeEarnedPoints(verifiedHours); // throws if > per-shift cap
  }
  const log: AttendanceLog = {
    id: randomUUID(), applicationId, verifiedBy: actor.id,
    verifiedHours: outcome === 'completed' ? verifiedHours : 0,
    status: outcome, verifiedAt: nowIso(), pointsAwarded: points,
  };
  return store.transaction((data) => {
    data.attendanceLogs.push(log);
    if (outcome === 'completed') {
      data.pointsLedger.push({ id: randomUUID(), userId: app.volunteerId, delta: points, reason: 'shift_completed', referenceId: log.id, createdAt: nowIso() });
      const profile = data.volunteerProfiles.find((p) => p.userId === app.volunteerId);
      if (profile) profile.totalVerifiedHours = Math.round((profile.totalVerifiedHours + verifiedHours) * 10) / 10;
    }
    audit(data, actor.id, 'attendance.verify', 'attendance_logs', log.id, { applicationId, verifiedHours: log.verifiedHours, points }, ip);
    return log;
  });
}

// ---------------- Messaging & contact reveal ----------------
export function sendMessage(actor: User, input: { opportunityId: string; body: string; volunteerId?: string }, ip?: string | null): Message {
  const opp = getOpportunity(input.opportunityId, actor);
  let volunteerId: string;
  if (actor.role === 'volunteer') volunteerId = actor.id;
  else if (actor.role === 'org_admin' || actor.role === 'platform_admin') {
    if (actor.role !== 'platform_admin' && !isOrgMember(actor.id, opp.orgId)) throw forbidden();
    if (!input.volunteerId) throw new ServiceError(400, 'volunteerId is required when messaging as an organization');
    volunteerId = input.volunteerId;
  } else throw forbidden();
  const msg: Message = {
    id: randomUUID(), opportunityId: opp.id, senderId: actor.id, recipientOrgId: opp.orgId,
    volunteerId, body: sanitizeText(input.body, 2000), isRead: false, createdAt: nowIso(),
  };
  if (!msg.body) throw new ServiceError(400, 'Message body is required');
  store.transaction((data) => { data.messages.push(msg); audit(data, actor.id, 'message.send', 'messages', msg.id, { opportunityId: opp.id }, ip); });
  return msg;
}

export function listMessages(actor: User, opportunityId?: string): Message[] {
  requireRole(actor, 'volunteer', 'org_admin', 'platform_admin');
  let msgs = store.data.messages;
  if (actor.role === 'volunteer') msgs = msgs.filter((m) => m.volunteerId === actor.id);
  else if (actor.role === 'org_admin') { const ids = orgsForUser(actor.id); msgs = msgs.filter((m) => ids.includes(m.recipientOrgId)); }
  if (opportunityId) msgs = msgs.filter((m) => m.opportunityId === opportunityId);
  // Mark messages from the other side as read.
  store.transaction((data) => {
    for (const m of data.messages) if (m.senderId !== actor.id && msgs.some((x) => x.id === m.id)) m.isRead = true;
  });
  return [...msgs].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
}

/** Contact channels are revealed only to authenticated users (or accepted applicants), never in public payloads. */
export function revealContact(actor: User, opportunityId: string) {
  requireRole(actor, 'volunteer', 'org_admin', 'platform_admin');
  const opp = getOpportunity(opportunityId, actor);
  const org = orgOfOpportunity(opp);
  if (!org) throw notFound('Organization');
  if (actor.role === 'volunteer' && opp.contactRevealPolicy === 'accepted') {
    const accepted = store.data.applications.some((a) => a.opportunityId === opp.id && a.volunteerId === actor.id && a.status === 'accepted');
    if (!accepted) throw forbidden('Contact details are revealed to accepted applicants for this listing');
  }
  return { organization: { nameAr: org.nameAr, nameEn: org.nameEn }, channels: org.contactChannels };
}

// ---------------- Reports / moderation ----------------
export function createReport(actor: User, targetType: Report['targetType'], targetId: string, reason: string, ip?: string | null): Report {
  requireRole(actor, 'volunteer', 'org_admin', 'platform_admin');
  const exists =
    targetType === 'opportunity' ? store.data.opportunities.some((o) => o.id === targetId) :
    targetType === 'message' ? store.data.messages.some((m) => m.id === targetId) :
    targetType === 'organization' ? store.data.organizations.some((o) => o.id === targetId) :
    store.data.users.some((u) => u.id === targetId);
  if (!exists) throw notFound('Target');
  const report: Report = { id: randomUUID(), reporterId: actor.id, targetType, targetId, reason: sanitizeText(reason, 1000), status: 'open', createdAt: nowIso() };
  store.transaction((data) => { data.reports.push(report); audit(data, actor.id, 'report.create', 'reports', report.id, { targetType, targetId }, ip); });
  return report;
}
export function listReports(actor: User): Report[] { requireRole(actor, 'platform_admin'); return [...store.data.reports].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)); }
export function resolveReport(actor: User, reportId: string, status: 'reviewed' | 'dismissed', ip?: string | null): Report {
  requireRole(actor, 'platform_admin');
  return store.transaction((data) => {
    const r = data.reports.find((x) => x.id === reportId); if (!r) throw notFound('Report');
    r.status = status; audit(data, actor.id, 'report.resolve', 'reports', reportId, { status }, ip); return r;
  });
}

// ---------------- Points balance, rewards, passport ----------------
export function getPointsBalance(userId: string): number { return balanceFromLedger(store.data.pointsLedger, userId); }

export function listRewards(includeInactive = false): Reward[] {
  return store.data.rewards.filter((r) => includeInactive || r.isActive);
}

export function redeemReward(actor: User, rewardId: string, ip?: string | null): { redemptionId: string; balance: number } {
  requireRole(actor, 'volunteer');
  return store.transaction((data) => {
    const reward = data.rewards.find((r) => r.id === rewardId);
    if (!reward || !reward.isActive) throw notFound('Reward');
    if (reward.stock <= 0) throw new ServiceError(409, 'Reward is out of stock');
    const balance = balanceFromLedger(data.pointsLedger, actor.id);
    if (balance < reward.costPoints) throw new ServiceError(400, 'Insufficient points balance');
    reward.stock -= 1;
    const redemptionId = randomUUID();
    data.rewardRedemptions.push({ id: redemptionId, userId: actor.id, rewardId, status: 'pending', createdAt: nowIso() });
    data.pointsLedger.push({ id: randomUUID(), userId: actor.id, delta: -reward.costPoints, reason: 'reward_redeemed', referenceId: redemptionId, createdAt: nowIso() });
    audit(data, actor.id, 'reward.redeem', 'reward_redemptions', redemptionId, { rewardId, cost: reward.costPoints }, ip);
    return { redemptionId, balance: balance - reward.costPoints };
  });
}

export function adminCreateReward(actor: User, input: Record<string, unknown>, ip?: string | null): Reward {
  requireRole(actor, 'platform_admin');
  const reward: Reward = {
    id: randomUUID(), titleAr: sanitizeText(String(input.titleAr ?? ''), 160), titleEn: sanitizeText(String(input.titleEn ?? ''), 160),
    descriptionAr: sanitizeText(String(input.descriptionAr ?? ''), 600), descriptionEn: sanitizeText(String(input.descriptionEn ?? ''), 600),
    costPoints: Number(input.costPoints), stock: Number(input.stock), isActive: input.isActive !== false,
  };
  if (!reward.titleAr || !reward.titleEn || reward.costPoints <= 0) throw new ServiceError(400, 'Invalid reward');
  store.transaction((data) => { data.rewards.push(reward); audit(data, actor.id, 'reward.create', 'rewards', reward.id, {}, ip); });
  return reward;
}

export function adminSetOrgVerification(actor: User, orgId: string, status: OrgVerificationStatus, ip?: string | null): Organization {
  requireRole(actor, 'platform_admin');
  return store.transaction((data) => {
    const org = data.organizations.find((o) => o.id === orgId); if (!org) throw notFound('Organization');
    org.verificationStatus = status; org.updatedAt = nowIso();
    audit(data, actor.id, 'organization.verification', 'organizations', orgId, { status }, ip);
    return org;
  });
}

export function listOrganizations(actor: User | null): Organization[] {
  // Public listing exposes only approved orgs & public fields; members/admins see their own/all.
  if (actor?.role === 'platform_admin') return store.data.organizations;
  if (actor) { const ids = orgsForUser(actor.id); return store.data.organizations.filter((o) => ids.includes(o.id) || o.verificationStatus === 'approved'); }
  return store.data.organizations.filter((o) => o.verificationStatus === 'approved');
}

export function updateProfile(actor: User, patch: { fullName?: string; bio?: string; skills?: string[]; governorate?: string; isPublic?: boolean }, ip?: string | null) {
  requireRole(actor, 'volunteer', 'org_admin', 'platform_admin');
  return store.transaction((data) => {
    const p = data.volunteerProfiles.find((x) => x.userId === actor.id); if (!p) throw notFound('Profile');
    if (patch.fullName !== undefined) p.fullName = sanitizeText(patch.fullName, 120);
    if (patch.bio !== undefined) p.bio = sanitizeText(patch.bio, 600);
    if (patch.skills !== undefined) p.skills = patch.skills.map((s) => sanitizeText(s, 40)).slice(0, 20);
    if (patch.governorate !== undefined) p.governorate = patch.governorate;
    if (patch.isPublic !== undefined) p.isPublic = Boolean(patch.isPublic);
    audit(data, actor.id, 'profile.update', 'volunteer_profiles', actor.id, { isPublic: p.isPublic }, ip);
    return p;
  });
}

export interface PublicPassport {
  fullName: string; governorate: string; bio: string; skills: string[];
  totalVerifiedHours: number; completedOpportunities: number; endorsements: string[]; passportSlug: string;
}
export function getPublicPassport(slug: string): PublicPassport | null {
  const p = store.data.volunteerProfiles.find((x) => x.passportSlug === slug);
  if (!p || !p.isPublic) return null;
  const myAppIds = store.data.applications.filter((a) => a.volunteerId === p.userId).map((a) => a.id);
  const completed = store.data.attendanceLogs.filter((l) => myAppIds.includes(l.applicationId) && l.status === 'completed');
  const endorsements = [...new Set(completed.map((l) => {
    const app = store.data.applications.find((a) => a.id === l.applicationId);
    const opp = store.data.opportunities.find((o) => o.id === app?.opportunityId);
    return opp ? store.data.organizations.find((o) => o.id === opp.orgId)?.nameEn : undefined;
  }).filter((x): x is string => Boolean(x)))];
  return {
    fullName: p.fullName, governorate: String(p.governorate), bio: p.bio, skills: p.skills,
    totalVerifiedHours: p.totalVerifiedHours, completedOpportunities: completed.length,
    endorsements, passportSlug: p.passportSlug,
  };
}

export function getOwnPassport(actor: User) {
  requireRole(actor, 'volunteer', 'org_admin', 'platform_admin');
  const profile = store.data.volunteerProfiles.find((p) => p.userId === actor.id) ?? null;
  const myAppIds = store.data.applications.filter((a) => a.volunteerId === actor.id).map((a) => a.id);
  return {
    profile,
    balance: getPointsBalance(actor.id),
    ledger: store.data.pointsLedger.filter((e) => e.userId === actor.id).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    redemptions: store.data.rewardRedemptions.filter((r) => r.userId === actor.id),
    attendances: store.data.attendanceLogs.filter((l) => myAppIds.includes(l.applicationId)),
  };
}

export function listAuditLogs(actor: User, limit = 100) {
  requireRole(actor, 'platform_admin');
  return [...store.data.auditLogs].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, limit);
}
export function getStats() {
  archiveStaleOpportunities();
  return {
    openOpportunities: store.data.opportunities.filter((o) => o.status === 'open').length,
    approvedOrganizations: store.data.organizations.filter((o) => o.verificationStatus === 'approved').length,
    volunteers: store.data.volunteerProfiles.length,
    verifiedHours: Math.round(store.data.volunteerProfiles.reduce((s, p) => s + p.totalVerifiedHours, 0) * 10) / 10,
  };
}
export type { AttendanceLog, Message, Opportunity, Reward };
