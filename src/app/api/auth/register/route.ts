import { cookies } from 'next/headers';
import { jsonError, parseJsonBody, rateLimited, serializeCurrentUser } from '@/lib/api';
import { registerUser } from '@/lib/services';
import { clientIp, rateLimiters, SESSION_COOKIE, SESSION_TTL_MS } from '@/lib/security';
import { registerSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const ip = clientIp(req as never) ?? 'unknown';
    if (!rateLimiters.register.check(`register:${ip}`)) return rateLimited();
    const body = await parseJsonBody(req as never, registerSchema);
    const { user, token } = await registerUser(body, ip);
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: Math.floor(SESSION_TTL_MS / 1000) });
    return Response.json({ user: serializeCurrentUser(user) }, { status: 201 });
  } catch (e) { return jsonError(e); }
}
