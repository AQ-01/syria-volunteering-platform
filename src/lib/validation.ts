import { z } from 'zod';
import { CATEGORIES, COMMITMENTS, GOVERNORATES } from './constants';

const governorate = z.enum(GOVERNORATES);
const shortText = (max: number) => z.string().trim().min(1).max(max);
const urlOrEmpty = z.string().trim().max(500).optional();

/** Strict schemas: unknown fields are rejected (spec §6.2 step 4, §7 zero client trust). */
export const registerSchema = z.strictObject({
  email: z.email().max(254),
  password: z.string().min(8).max(128),
  fullName: shortText(120),
  governorate,
  bio: z.string().trim().max(600).optional(),
  skills: z.array(shortText(40)).max(20).optional(),
  accountType: z.enum(['volunteer', 'organization']),
  orgNameAr: shortText(160).optional(),
  orgNameEn: shortText(160).optional(),
  registrationDocUrl: urlOrEmpty,
}).superRefine((v, ctx) => {
  if (v.accountType === 'organization' && (!v.orgNameAr || !v.orgNameEn)) {
    ctx.addIssue({ code: 'custom', message: 'orgNameAr and orgNameEn are required for organization accounts' });
  }
});

export const loginSchema = z.strictObject({
  email: z.email().max(254),
  password: z.string().min(1).max(128),
});

export const opportunityCreateSchema = z.strictObject({
  titleAr: shortText(200), titleEn: shortText(200),
  descriptionAr: shortText(4000), descriptionEn: shortText(4000),
  locationDetail: z.string().trim().max(300).optional(),
  governorate, isRemote: z.boolean().optional(),
  category: z.enum(CATEGORIES),
  commitment: z.enum(COMMITMENTS),
  requiredSkills: z.array(shortText(40)).max(20).optional(),
  capacity: z.number().int().min(1).max(10000),
  startsAt: z.iso.datetime(), endsAt: z.iso.datetime(),
  contactRevealPolicy: z.enum(['authenticated', 'accepted']).optional(),
  status: z.enum(['draft', 'open']).optional(),
}).superRefine((v, ctx) => {
  if (new Date(v.endsAt) <= new Date(v.startsAt)) ctx.addIssue({ code: 'custom', message: 'endsAt must be after startsAt' });
});

export const opportunityStatusSchema = z.strictObject({
  status: z.enum(['draft', 'open', 'closed', 'archived']),
});

export const applicationCreateSchema = z.strictObject({
  note: z.string().trim().max(1000).optional(),
});

export const applicationStatusSchema = z.strictObject({
  status: z.enum(['accepted', 'waitlisted', 'rejected', 'withdrawn', 'pending']),
});

export const attendanceSchema = z.strictObject({
  verifiedHours: z.number().positive().max(12),
  outcome: z.enum(['completed', 'no_show']).optional(),
});

export const messageCreateSchema = z.strictObject({
  opportunityId: z.uuid(),
  body: z.string().trim().min(1).max(2000),
  /** Only honoured when the sender is an org member replying to an applicant. */
  volunteerId: z.uuid().optional(),
});

export const reportCreateSchema = z.strictObject({
  targetType: z.enum(['opportunity', 'message', 'user', 'organization']),
  targetId: z.uuid(),
  reason: shortText(1000),
});

export const rewardCreateSchema = z.strictObject({
  titleAr: shortText(160), titleEn: shortText(160),
  descriptionAr: z.string().trim().max(600).optional(),
  descriptionEn: z.string().trim().max(600).optional(),
  costPoints: z.number().int().min(1).max(1000000),
  stock: z.number().int().min(0).max(100000),
  isActive: z.boolean().optional(),
});

export const orgVerificationSchema = z.strictObject({
  verificationStatus: z.enum(['approved', 'suspended', 'pending']),
});

export const reportResolveSchema = z.strictObject({
  status: z.enum(['reviewed', 'dismissed']),
});

export function formatZodError(error: z.ZodError): string {
  return error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
}
