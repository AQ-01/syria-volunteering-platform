import type { NextRequest } from 'next/server';
import { getActorFromRequest, jsonError, parseJsonBody } from '@/lib/api';
import { getOpportunity, updateOpportunityStatus } from '@/lib/services';
import { store } from '@/lib/store';
import { clientIp } from '@/lib/security';
import { opportunityStatusSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const actor = await getActorFromRequest();
    const opp = getOpportunity(id, actor);
    const org = store.data.organizations.find((o) => o.id === opp.orgId);
    const accepted = store.data.applications.filter((a) => a.opportunityId === opp.id && a.status === 'accepted').length;
    const myApplication = actor ? store.data.applications.find((a) => a.opportunityId === opp.id && a.volunteerId === actor.id) ?? null : null;
    return Response.json({
      opportunity: { ...opp, spotsLeft: Math.max(0, opp.capacity - accepted) },
      organization: org ? { id: org.id, nameAr: org.nameAr, nameEn: org.nameEn, governorate: org.governorate, verificationStatus: org.verificationStatus } : null,
      myApplication,
    });
  } catch (e) { return jsonError(e); }
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    const { id } = await ctx.params;
    const body = await parseJsonBody(req, opportunityStatusSchema);
    const opp = updateOpportunityStatus(actor, id, body.status, clientIp(req));
    return Response.json({ opportunity: opp });
  } catch (e) { return jsonError(e); }
}
