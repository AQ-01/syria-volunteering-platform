import type { NextRequest } from 'next/server';
import { getActorFromRequest, jsonError, parseJsonBody } from '@/lib/api';
import { resolveReport } from '@/lib/services';
import { clientIp } from '@/lib/security';
import { reportResolveSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    const { id } = await ctx.params;
    const body = await parseJsonBody(req, reportResolveSchema);
    return Response.json({ report: resolveReport(actor, id, body.status, clientIp(req)) });
  } catch (e) { return jsonError(e); }
}
