import { getActorFromRequest, serializeCurrentUser } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const actor = await getActorFromRequest();
  if (!actor) return Response.json({ user: null });
  return Response.json({ user: serializeCurrentUser(actor) });
}
