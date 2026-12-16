import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'sv_session';
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days, rotatable on login

/** Argon2id (via @node-rs/argon2 prebuilt) with a scrypt fallback for exotic platforms. */
export async function hashPassword(password: string): Promise<string> {
  try {
    const argon2 = await import('@node-rs/argon2');
    return argon2.hash(password, { algorithm: 2 /* Argon2id */, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  } catch {
    const salt = randomBytes(16).toString('hex');
    const derived = scryptSync(password, salt, 64).toString('hex');
    return `scrypt$${salt}$${derived}`;
  }
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    if (hash.startsWith('$argon2')) {
      const argon2 = await import('@node-rs/argon2');
      return await argon2.verify(hash, password);
    }
    if (hash.startsWith('scrypt$')) {
      const [, salt, expected] = hash.split('$');
      const actual = scryptSync(password, salt!, 64);
      const exp = Buffer.from(expected!, 'hex');
      return actual.length === exp.length && timingSafeEqual(actual, exp);
    }
    return false;
  } catch { return false; }
}

/** Opaque session token: only its SHA-256 hash is stored server-side. */
export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Store a salted hash of the IP in audit_logs — never the raw address (spec §7 PII). */
export function hashIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const salt = process.env.IP_HASH_SALT ?? '';
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}

export function clientIp(req: Request): string | null {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]!.trim();
  return req.headers.get('x-real-ip');
}

/**
 * Plain-text sanitisation for user-generated content. React escapes on render;
 * this additionally strips markup/control chars at write time (defense in depth).
 * We never use dangerouslySetInnerHTML anywhere in the app.
 */
export function sanitizeText(input: string, maxLength = 2000): string {
  return input.replace(/[<>"']/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function escapeHtml(input: string): string {
  return input.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** In-memory sliding-window rate limiter (swap for Redis in production — see README). */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private limit: number, private windowMs: number) {}
  /** Returns true if allowed. */
  check(key: string): boolean {
    const now = Date.now();
    const arr = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (arr.length >= this.limit) { this.hits.set(key, arr); return false; }
    arr.push(now); this.hits.set(key, arr); return true;
  }
  reset(key?: string) { if (key) this.hits.delete(key); else this.hits.clear(); }
}

export const rateLimiters = {
  login: new RateLimiter(10, 15 * 60 * 1000),
  register: new RateLimiter(5, 60 * 60 * 1000),
  messages: new RateLimiter(30, 60 * 1000),
  apply: new RateLimiter(20, 60 * 1000),
  contactReveal: new RateLimiter(10, 60 * 1000),
  general: new RateLimiter(300, 60 * 1000),
};
