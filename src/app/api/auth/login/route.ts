import { cookies } from 'next/headers';
import { jsonError, parseJsonBody, rateLimited, serializeCurrentUser } from '@/lib/api';
import { loginUser } from '@/lib/services';
import { clientIp, rateLimiters, SESSION_COOKIE, SESSION_TTL_MS } from '@/lib/security';
import { loginSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const ip = clientIp(req as never) ?? 'unknown';
    if (!rateLimiters.login.check(`login:${ip}`)) return rateLimited();
    const body = await parseJsonBody(req as never, loginSchema);
    const { user, token } = await loginUser(body.email, body.password, ip);
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: Math.floor(SESSION_TTL_MS / 1000) });
    return Response.json({ user: serializeCurrentUser(user) });
  } catch (e) { return jsonError(e); }
}
