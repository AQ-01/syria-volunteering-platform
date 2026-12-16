import type { NextRequest } from 'next/server';
import { getActorFromRequest, jsonError, parseJsonBody, rateLimited } from '@/lib/api';
import { applyToOpportunity } from '@/lib/services';
import { clientIp, rateLimiters } from '@/lib/security';
import { applicationCreateSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    if (!rateLimiters.apply.check(`apply:${actor.id}`)) return rateLimited();
    const { id } = await ctx.params;
    const body = await parseJsonBody(req, applicationCreateSchema);
    const application = applyToOpportunity(actor, id, body.note ?? '', clientIp(req));
    return Response.json({ application }, { status: 201 });
  } catch (e) { return jsonError(e); }
}
