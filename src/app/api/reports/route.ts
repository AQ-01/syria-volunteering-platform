import type { NextRequest } from 'next/server';
import { getActorFromRequest, jsonError, parseJsonBody } from '@/lib/api';
import { createReport } from '@/lib/services';
import { clientIp } from '@/lib/security';
import { reportCreateSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    const body = await parseJsonBody(req, reportCreateSchema);
    const report = createReport(actor, body.targetType, body.targetId, body.reason, clientIp(req));
    return Response.json({ report }, { status: 201 });
  } catch (e) { return jsonError(e); }
}
