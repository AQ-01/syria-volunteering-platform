import type { NextRequest } from 'next/server';
import { getActorFromRequest, jsonError, parseJsonBody, rateLimited } from '@/lib/api';
import { listMessages, sendMessage } from '@/lib/services';
import { clientIp, rateLimiters } from '@/lib/security';
import { messageCreateSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    const opportunityId = req.nextUrl.searchParams.get('opportunityId') ?? undefined;
    return Response.json({ messages: listMessages(actor, opportunityId) });
  } catch (e) { return jsonError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    if (!rateLimiters.messages.check(`messages:${actor.id}`)) return rateLimited();
    const body = await parseJsonBody(req, messageCreateSchema);
    const message = sendMessage(actor, body, clientIp(req));
    return Response.json({ message }, { status: 201 });
  } catch (e) { return jsonError(e); }
}
