import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { ServiceError, userBySessionToken } from './services';
import { escapeHtml, SESSION_COOKIE } from './security';
import { formatZodError } from './validation';
import type { User } from './types';

export async function getActorFromRequest(): Promise<User | null> {
  const store = await cookies();
  return userBySessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function parseJsonBody<S extends z.ZodTypeAny>(req: NextRequest, schema: S) {
  let raw: unknown;
  try { raw = await req.json(); } catch { throw new ServiceError(400, 'Invalid JSON body'); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new ServiceError(400, formatZodError(parsed.error as z.ZodError));
  return parsed.data as z.infer<S>;
}

export function jsonError(error: unknown) {
  if (error instanceof ServiceError) {
    return Response.json({ error: escapeHtml(error.message) }, { status: error.status });
  }
  console.error(error);
  return Response.json({ error: 'Internal server error' }, { status: 500 });
}

export function rateLimited() {
  return Response.json({ error: 'Too many requests — slow down and try again shortly.' }, { status: 429 });
}

/** Public-safe user shape: never exposes password hashes, lockout state or emails of others. */
export function serializeCurrentUser(user: User) {
  return { id: user.id, email: user.email, role: user.role, isVerified: user.isVerified, mfaEnabled: user.mfaEnabled };
}
