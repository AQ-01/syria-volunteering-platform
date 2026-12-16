import type { NextRequest } from 'next/server';
import { getActorFromRequest, jsonError, parseJsonBody } from '@/lib/api';
import { adminSetOrgVerification } from '@/lib/services';
import { clientIp } from '@/lib/security';
import { orgVerificationSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    const { id } = await ctx.params;
    const body = await parseJsonBody(req, orgVerificationSchema);
    const organization = adminSetOrgVerification(actor, id, body.verificationStatus, clientIp(req));
    return Response.json({ organization });
  } catch (e) { return jsonError(e); }
}
