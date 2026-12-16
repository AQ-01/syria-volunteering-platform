import { boolean, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid, doublePrecision } from 'drizzle-orm/pg-core';

/**
 * PostgreSQL schema (Drizzle) — mirrors spec §5 plus operational tables
 * (`sessions`, `reports`). Migration SQL with RLS: drizzle/0000_init.sql.
 * The server sets `app.user_id` / `app.role` per-request transaction so the
 * RLS policies below act as defense-in-depth behind service-layer RBAC.
 */
export const userRole = pgEnum('user_role', ['volunteer', 'org_admin', 'platform_admin']);
export const orgVerification = pgEnum('org_verification_status', ['pending', 'approved', 'suspended']);
export const opportunityStatus = pgEnum('opportunity_status', ['draft', 'open', 'filled', 'closed', 'archived']);
export const applicationStatus = pgEnum('application_status', ['pending', 'accepted', 'waitlisted', 'rejected', 'withdrawn']);
export const attendanceStatus = pgEnum('attendance_status', ['completed', 'no_show']);
export const ledgerReason = pgEnum('ledger_reason', ['shift_completed', 'reward_redeemed', 'admin_adjustment']);
export const redemptionStatus = pgEnum('redemption_status', ['pending', 'fulfilled', 'cancelled']);
export const memberRole = pgEnum('member_role', ['owner', 'coordinator']);
export const reportStatus = pgEnum('report_status', ['open', 'reviewed', 'dismissed']);

const ts = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: userRole('role').notNull(),
  isVerified: boolean('is_verified').notNull().default(false),
  mfaEnabled: boolean('mfa_enabled').notNull().default(false),
  failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  createdAt: ts(), updatedAt: ts(),
});
export const volunteerProfiles = pgTable('volunteer_profiles', {
  userId: uuid('user_id').primaryKey().references(() => users.id),
  fullName: text('full_name').notNull(), governorate: text('governorate').notNull(),
  bio: text('bio').default(''), skills: text('skills').array().notNull().default([]),
  passportSlug: text('passport_slug').notNull().unique(), isPublic: boolean('is_public').notNull().default(false),
  totalVerifiedHours: doublePrecision('total_verified_hours').notNull().default(0),
});
export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(), nameAr: text('name_ar').notNull(), nameEn: text('name_en').notNull(),
  governorate: text('governorate').notNull(), registrationDocUrl: text('registration_doc_url').default(''),
  verificationStatus: orgVerification('verification_status').notNull().default('pending'),
  contactChannels: jsonb('contact_channels').notNull().default({}), createdAt: ts(), updatedAt: ts(),
});
export const organizationMembers = pgTable('organization_members', {
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  memberRole: memberRole('member_role').notNull(),
});
export const opportunities = pgTable('opportunities', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  titleAr: text('title_ar').notNull(), titleEn: text('title_en').notNull(),
  descriptionAr: text('description_ar').notNull(), descriptionEn: text('description_en').notNull(),
  locationDetail: text('location_detail').default(''), governorate: text('governorate').notNull(),
  isRemote: boolean('is_remote').notNull().default(false), category: text('category').notNull(),
  commitment: text('commitment').notNull(), requiredSkills: text('required_skills').array().notNull().default([]),
  capacity: integer('capacity').notNull(), startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  status: opportunityStatus('status').notNull().default('draft'),
  contactRevealPolicy: text('contact_reveal_policy').notNull().default('authenticated'),
  createdAt: ts(), updatedAt: ts(),
});
export const applications = pgTable('applications', {
  id: uuid('id').primaryKey().defaultRandom(),
  opportunityId: uuid('opportunity_id').notNull().references(() => opportunities.id),
  volunteerId: uuid('volunteer_id').notNull().references(() => users.id),
  status: applicationStatus('status').notNull().default('pending'), note: text('note').default(''),
  createdAt: ts(), updatedAt: ts(),
});
export const attendanceLogs = pgTable('attendance_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  applicationId: uuid('application_id').notNull().references(() => applications.id),
  verifiedBy: uuid('verified_by').notNull().references(() => users.id),
  verifiedHours: doublePrecision('verified_hours').notNull(),
  status: attendanceStatus('status').notNull(),
  verifiedAt: timestamp('verified_at', { withTimezone: true }).notNull().defaultNow(),
});
export const pointsLedger = pgTable('points_ledger', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  delta: integer('delta').notNull(), reason: ledgerReason('reason').notNull(),
  referenceId: uuid('reference_id'), createdAt: ts(),
});
export const rewards = pgTable('rewards', {
  id: uuid('id').primaryKey().defaultRandom(), titleAr: text('title_ar').notNull(), titleEn: text('title_en').notNull(),
  descriptionAr: text('description_ar').default(''), descriptionEn: text('description_en').default(''),
  costPoints: integer('cost_points').notNull(), stock: integer('stock').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});
export const rewardRedemptions = pgTable('reward_redemptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  rewardId: uuid('reward_id').notNull().references(() => rewards.id),
  status: redemptionStatus('status').notNull().default('pending'), createdAt: ts(),
});
export const messages = pgTable('messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  opportunityId: uuid('opportunity_id').notNull().references(() => opportunities.id),
  senderId: uuid('sender_id').notNull().references(() => users.id),
  recipientOrgId: uuid('recipient_org_id').notNull().references(() => organizations.id),
  volunteerId: uuid('volunteer_id').notNull().references(() => users.id),
  body: text('body').notNull(), isRead: boolean('is_read').notNull().default(false), createdAt: ts(),
});
export const reports = pgTable('reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  reporterId: uuid('reporter_id').notNull().references(() => users.id),
  targetType: text('target_type').notNull(), targetId: uuid('target_id').notNull(),
  reason: text('reason').notNull(), status: reportStatus('status').notNull().default('open'), createdAt: ts(),
});
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(), actorId: uuid('actor_id'),
  action: text('action').notNull(), targetTable: text('target_table').notNull(), targetId: uuid('target_id'),
  metadata: jsonb('metadata').notNull().default({}), ipHash: text('ip_hash'), createdAt: ts(),
});
export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(), userId: uuid('user_id').notNull().references(() => users.id),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(), createdAt: ts(),
});
