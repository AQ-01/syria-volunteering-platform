import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { StoreData } from './types';

/**
 * Data-access boundary.
 *
 * Production target is PostgreSQL via Drizzle (`src/db/schema.ts` +
 * `drizzle/0000_init.sql`, incl. RLS) — see `src/db/client.ts`. For local /
 * demo / CI runs without a database server, this adapter persists the same
 * tables to a JSON file (`.data/db.json`, git-ignored) or memory, behind the
 * service layer in `services.ts`, so RBAC/ledger logic is identical either way.
 * Swap this class for a Drizzle repository without touching services/routes.
 */
class Store {
  data: StoreData;
  private memoryOnly: boolean;
  private filePath: string;

  constructor() {
    this.memoryOnly = process.env.STORE_MEMORY === '1' || process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
    this.filePath = process.env.DATA_FILE ?? join(process.cwd(), '.data', 'db.json');
    this.data = this.load();
  }

  private load(): StoreData {
    if (!this.memoryOnly && existsSync(this.filePath)) {
      try { return JSON.parse(readFileSync(this.filePath, 'utf8')) as StoreData; } catch { /* fall through to seed */ }
    }
    const seeded = seedData();
    if (!this.memoryOnly) this.write(seeded);
    return seeded;
  }

  private write(data: StoreData) {
    try { mkdirSync(dirname(this.filePath), { recursive: true }); writeFileSync(this.filePath, JSON.stringify(data, null, 2)); }
    catch { /* read-only fs (serverless): in-memory state still works for the request */ }
  }

  save() { if (!this.memoryOnly) this.write(this.data); }

  /** All-or-nothing execution: state is restored if `fn` throws (simulates a DB transaction). */
  transaction<T>(fn: (data: StoreData) => T): T {
    const snapshot = structuredClone(this.data);
    try {
      const result = fn(this.data);
      this.save();
      return result;
    } catch (e) {
      this.data = snapshot;
      throw e;
    }
  }

  resetForTests() {
    this.memoryOnly = true;
    this.data = seedData();
  }
}

export const store = new Store();

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function seedData(): StoreData {
  const now = new Date().toISOString();
  const orgHealth = '11111111-1111-4111-8111-111111111111';
  const orgEdu = '22222222-2222-4222-8222-222222222222';
  const orgPending = '33333333-3333-4333-8333-333333333333';
  return {
    users: [], volunteerProfiles: [], sessions: [],
    organizations: [
      { id: orgHealth, nameAr: 'مبادرة الصحة للجميع', nameEn: 'Health for All Initiative', governorate: 'aleppo', registrationDocUrl: '', verificationStatus: 'approved', contactChannels: { whatsapp: 'https://wa.me/963900000000', email: 'hello@healthforall.example.org' }, createdAt: now, updatedAt: now },
      { id: orgEdu, nameAr: 'منصة التعليم المفتوح', nameEn: 'Open Learning Platform', governorate: 'remote', registrationDocUrl: '', verificationStatus: 'approved', contactChannels: { telegram: 'https://t.me/example_learning', email: 'team@openlearning.example.org' }, createdAt: now, updatedAt: now },
      { id: orgPending, nameAr: 'جمعية البيئة الجديدة', nameEn: 'New Environment Association', governorate: 'latakia', registrationDocUrl: '', verificationStatus: 'pending', contactChannels: {}, createdAt: now, updatedAt: now },
    ],
    organizationMembers: [],
    opportunities: [
      { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', orgId: orgHealth, titleAr: 'متطوعو عيادة متنقلة في حلب', titleEn: 'Mobile clinic volunteers in Aleppo', descriptionAr: 'مساعدة الفريق الطبي في العيادة المتنقلة وتسجيل المستفيدين.', descriptionEn: 'Support the medical team at the mobile clinic and register beneficiaries.', locationDetail: 'Aleppo city', governorate: 'aleppo', isRemote: false, category: 'medical', commitment: 'recurring', requiredSkills: ['first_aid', 'arabic'], capacity: 12, startsAt: daysFromNow(7), endsAt: daysFromNow(90), status: 'open', contactRevealPolicy: 'authenticated', createdAt: now, updatedAt: now },
      { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', orgId: orgEdu, titleAr: 'تدريس رياضيات عن بُعد لطلاب الثانوية', titleEn: 'Remote maths tutoring for secondary students', descriptionAr: 'حصص أسبوعية عبر الإنترنت لطلاب البكالوريا.', descriptionEn: 'Weekly online sessions for baccalaureate students.', locationDetail: 'Online', governorate: 'remote', isRemote: true, category: 'education', commitment: 'remote', requiredSkills: ['maths', 'teaching'], capacity: 30, startsAt: daysFromNow(3), endsAt: daysFromNow(60), status: 'open', contactRevealPolicy: 'authenticated', createdAt: now, updatedAt: now },
      { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', orgId: orgHealth, titleAr: 'توزيع سلال إغاثية في دمشق', titleEn: 'Relief basket distribution in Damascus', descriptionAr: 'فرز وتوزيع السلال الغذائية على العائلات المستحقة.', descriptionEn: 'Sort and distribute food baskets to eligible families.', locationDetail: 'Damascus', governorate: 'damascus', isRemote: false, category: 'relief', commitment: 'one_time', requiredSkills: ['logistics'], capacity: 20, startsAt: daysFromNow(5), endsAt: daysFromNow(6), status: 'open', contactRevealPolicy: 'accepted', createdAt: now, updatedAt: now },
      { id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', orgId: orgEdu, titleAr: 'ترميم مكتبة مدرسية في حمص', titleEn: 'School library restoration in Homs', descriptionAr: 'ترميم الأرفف وتصنيف الكتب بعد الضرر.', descriptionEn: 'Repair shelves and catalogue books after damage.', locationDetail: 'Homs', governorate: 'homs', isRemote: false, category: 'reconstruction', commitment: 'one_time', requiredSkills: ['carpentry'], capacity: 8, startsAt: daysFromNow(10), endsAt: daysFromNow(11), status: 'open', contactRevealPolicy: 'authenticated', createdAt: now, updatedAt: now },
      { id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', orgId: orgHealth, titleAr: 'حملة تطعيم أطفال في إدلب', titleEn: 'Child vaccination campaign in Idlib', descriptionAr: 'دعم فرق التطعيم في تنظيم الأدوار والتوعية.', descriptionEn: 'Support vaccination teams with queue management and outreach.', locationDetail: 'Idlib', governorate: 'idlib', isRemote: false, category: 'medical', commitment: 'one_time', requiredSkills: ['community_outreach'], capacity: 15, startsAt: daysFromNow(14), endsAt: daysFromNow(15), status: 'open', contactRevealPolicy: 'authenticated', createdAt: now, updatedAt: now },
      { id: 'ffffffff-ffff-4fff-8fff-ffffffffffff', orgId: orgEdu, titleAr: 'مترجمون متطوعون — محتوى تعليمي', titleEn: 'Volunteer translators — educational content', descriptionAr: 'ترجمة الدروس من الإنجليزية إلى العربية.', descriptionEn: 'Translate lessons from English to Arabic.', locationDetail: 'Online', governorate: 'remote', isRemote: true, category: 'tech', commitment: 'remote', requiredSkills: ['translation', 'arabic', 'english'], capacity: 10, startsAt: daysFromNow(2), endsAt: daysFromNow(45), status: 'open', contactRevealPolicy: 'authenticated', createdAt: now, updatedAt: now },
    ],
    applications: [], attendanceLogs: [], pointsLedger: [],
    rewards: [
      { id: '99999999-9999-4999-8999-999999999991', titleAr: 'شارة المتطوع الموثّق', titleEn: 'Verified Volunteer Badge', descriptionAr: 'شارة رقمية في جواز التطوع.', descriptionEn: 'Digital badge on your Volunteer Passport.', costPoints: 100, stock: 1000, isActive: true },
      { id: '99999999-9999-4999-8999-999999999992', titleAr: 'قسيمة دورة إسعافات أولية', titleEn: 'First-aid course voucher', descriptionAr: 'دورة مجانية مع شريك تدريبي.', descriptionEn: 'Free course with a training partner.', costPoints: 500, stock: 50, isActive: true },
      { id: '99999999-9999-4999-8999-999999999993', titleAr: 'قسيمة دورة لغة إنجليزية', titleEn: 'English course voucher', descriptionAr: 'قسيمة شهر واحد.', descriptionEn: 'One-month voucher.', costPoints: 800, stock: 25, isActive: true },
      { id: '99999999-9999-4999-8999-999999999994', titleAr: 'شهادة تقدير ذهبية', titleEn: 'Gold certificate of appreciation', descriptionAr: 'شهادة قابلة للطباعة.', descriptionEn: 'Printable certificate.', costPoints: 300, stock: 200, isActive: true },
    ],
    rewardRedemptions: [], messages: [], reports: [], auditLogs: [],
  };
}
