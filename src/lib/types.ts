import type { Category, Commitment, Governorate } from './constants';

export type Role = 'volunteer' | 'org_admin' | 'platform_admin';
export type OrgVerificationStatus = 'pending' | 'approved' | 'suspended';
export type OpportunityStatus = 'draft' | 'open' | 'filled' | 'closed' | 'archived';
export type ApplicationStatus = 'pending' | 'accepted' | 'waitlisted' | 'rejected' | 'withdrawn';
export type AttendanceStatus = 'completed' | 'no_show';
export type LedgerReason = 'shift_completed' | 'reward_redeemed' | 'admin_adjustment';
export type RedemptionStatus = 'pending' | 'fulfilled' | 'cancelled';
export type ReportStatus = 'open' | 'reviewed' | 'dismissed';

export interface User {
  id: string; email: string; passwordHash: string; role: Role;
  isVerified: boolean; mfaEnabled: boolean; failedLoginAttempts: number;
  lockedUntil: string | null; createdAt: string; updatedAt: string;
}
export interface VolunteerProfile {
  userId: string; fullName: string; governorate: Governorate | string; bio: string;
  skills: string[]; passportSlug: string; isPublic: boolean; totalVerifiedHours: number;
}
export interface ContactChannels { whatsapp?: string; telegram?: string; email?: string }
export interface Organization {
  id: string; nameAr: string; nameEn: string; governorate: string;
  registrationDocUrl: string; verificationStatus: OrgVerificationStatus;
  contactChannels: ContactChannels; createdAt: string; updatedAt: string;
}
export interface OrganizationMember { orgId: string; userId: string; memberRole: 'owner' | 'coordinator' }
export interface Opportunity {
  id: string; orgId: string; titleAr: string; titleEn: string;
  descriptionAr: string; descriptionEn: string; locationDetail: string;
  governorate: Governorate | string; isRemote: boolean; category: Category | string;
  commitment: Commitment | string; requiredSkills: string[]; capacity: number;
  startsAt: string; endsAt: string; status: OpportunityStatus;
  /** 'authenticated' = any logged-in user may reveal contact; 'accepted' = accepted applicants only */
  contactRevealPolicy: 'authenticated' | 'accepted';
  createdAt: string; updatedAt: string;
}
export interface Application {
  id: string; opportunityId: string; volunteerId: string; status: ApplicationStatus;
  note: string; createdAt: string; updatedAt: string;
}
export interface AttendanceLog {
  id: string; applicationId: string; verifiedBy: string; verifiedHours: number;
  status: AttendanceStatus; verifiedAt: string; pointsAwarded: number;
}
export interface PointsLedgerEntry {
  id: string; userId: string; delta: number; reason: LedgerReason;
  referenceId: string | null; createdAt: string;
}
export interface Reward {
  id: string; titleAr: string; titleEn: string; descriptionAr?: string; descriptionEn?: string;
  costPoints: number; stock: number; isActive: boolean;
}
export interface RewardRedemption {
  id: string; userId: string; rewardId: string; status: RedemptionStatus; createdAt: string;
}
export interface Message {
  id: string; opportunityId: string; senderId: string; recipientOrgId: string;
  /** Volunteer taking part in the thread (extension beyond spec §5 so orgs can reply to a volunteer). */
  volunteerId: string; body: string; isRead: boolean; createdAt: string;
}
export interface Report {
  id: string; reporterId: string; targetType: 'opportunity' | 'message' | 'user' | 'organization';
  targetId: string; reason: string; status: ReportStatus; createdAt: string;
}
export interface AuditLog {
  id: string; actorId: string | null; action: string; targetTable: string;
  targetId: string | null; metadata: Record<string, unknown>; ipHash: string | null; createdAt: string;
}
export interface SessionRecord { id: string; userId: string; expiresAt: string; createdAt: string }

export interface StoreData {
  users: User[]; volunteerProfiles: VolunteerProfile[]; organizations: Organization[];
  organizationMembers: OrganizationMember[]; opportunities: Opportunity[];
  applications: Application[]; attendanceLogs: AttendanceLog[]; pointsLedger: PointsLedgerEntry[];
  rewards: Reward[]; rewardRedemptions: RewardRedemption[]; messages: Message[];
  reports: Report[]; auditLogs: AuditLog[]; sessions: SessionRecord[];
}
