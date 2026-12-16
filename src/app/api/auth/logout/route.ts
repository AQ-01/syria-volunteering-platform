import { cookies } from 'next/headers';
import { logoutUser } from '@/lib/services';
import { clientIp, SESSION_COOKIE } from '@/lib/security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const jar = await cookies();
  logoutUser(jar.get(SESSION_COOKIE)?.value, clientIp(req as never));
  jar.delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
