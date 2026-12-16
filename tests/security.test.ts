import { describe, expect, it } from 'vitest';
import { escapeHtml, hashIp, hashPassword, RateLimiter, sanitizeText, verifyPassword } from '../src/lib/security';
import { attendanceSchema, messageCreateSchema, opportunityCreateSchema, registerSchema } from '../src/lib/validation';

describe('password hashing', () => {
  it('hashes and verifies (Argon2id or scrypt fallback), rejects wrong password', async () => {
    const hash = await hashPassword('correct horse battery staple');
    expect(hash).not.toContain('correct horse');
    expect(await verifyPassword(hash, 'correct horse battery staple')).toBe(true);
    expect(await verifyPassword(hash, 'wrong')).toBe(false);
  });
});

describe('sanitisation & IP hashing', () => {
  it('strips markup from user text and escapes HTML', () => {
    expect(sanitizeText('<script>alert(1)</script> hello')).not.toMatch(/<|>/);
    expect(escapeHtml('<b>&"\'')).toBe('&lt;b&gt;&amp;&quot;&#39;');
  });
  it('hashes IPs deterministically without storing the raw address', () => {
    const h = hashIp('203.0.113.7');
    expect(h).toMatch(/^[0-9a-f]{32}$/);
    expect(h).not.toContain('203.0.113.7');
    expect(hashIp('203.0.113.7')).toBe(h);
    expect(hashIp(null)).toBeNull();
  });
});

describe('rate limiter', () => {
  it('allows up to the limit then blocks within the window', () => {
    const rl = new RateLimiter(3, 60_000);
    expect([rl.check('k'), rl.check('k'), rl.check('k'), rl.check('k')]).toEqual([true, true, true, false]);
    expect(rl.check('other')).toBe(true);
  });
});

describe('strict zod schemas (zero client trust)', () => {
  const baseOpp = {
    titleAr: 'فرصة', titleEn: 'Opportunity', descriptionAr: 'وصف', descriptionEn: 'Description',
    governorate: 'aleppo', category: 'relief', commitment: 'one_time', capacity: 5,
    startsAt: new Date(Date.now() + 86400000).toISOString(), endsAt: new Date(Date.now() + 172800000).toISOString(),
  };
  it('rejects client-supplied points/role/status escalation fields', () => {
    expect(attendanceSchema.safeParse({ verifiedHours: 4, points: 9999 }).success).toBe(false);
    expect(registerSchema.safeParse({ email: 'a@b.sy', password: 'password123', fullName: 'X', governorate: 'homs', accountType: 'volunteer', role: 'platform_admin' }).success).toBe(false);
    expect(opportunityCreateSchema.safeParse({ ...baseOpp, orgId: 'spoofed', verificationStatus: 'approved' }).success).toBe(false);
    expect(messageCreateSchema.safeParse({ opportunityId: 'not-a-uuid', body: 'hi' }).success).toBe(false);
  });
  it('accepts valid payloads and rejects endsAt <= startsAt', () => {
    expect(opportunityCreateSchema.safeParse(baseOpp).success).toBe(true);
    expect(opportunityCreateSchema.safeParse({ ...baseOpp, endsAt: baseOpp.startsAt }).success).toBe(false);
  });
});
