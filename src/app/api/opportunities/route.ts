import type { NextRequest } from 'next/server';
import { getActorFromRequest, jsonError, parseJsonBody } from '@/lib/api';
import { createOpportunity, listOpportunities } from '@/lib/services';
import { store } from '@/lib/store';
import { clientIp } from '@/lib/security';
import { opportunityCreateSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function withOrg(opp: (typeof store.data.opportunities)[number]) {
  const org = store.data.organizations.find((o) => o.id === opp.orgId);
  const accepted = store.data.applications.filter((a) => a.opportunityId === opp.id && a.status === 'accepted').length;
  return {
    ...opp,
    organization: org ? { id: org.id, nameAr: org.nameAr, nameEn: org.nameEn, verificationStatus: org.verificationStatus } : null,
    spotsLeft: Math.max(0, opp.capacity - accepted),
  };
}

export async function GET(req: NextRequest) {
  try {
    const p = req.nextUrl.searchParams;
    const opps = listOpportunities({
      q: p.get('q') ?? undefined, governorate: p.get('governorate') ?? undefined,
      category: p.get('category') ?? undefined, commitment: p.get('commitment') ?? undefined,
      verifiedOnly: p.get('verifiedOnly') === '1', remoteOnly: p.get('remote') === '1',
      from: p.get('from') ?? undefined, to: p.get('to') ?? undefined,
    });
    return Response.json({ opportunities: opps.map(withOrg) });
  } catch (e) { return jsonError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    const body = await parseJsonBody(req, opportunityCreateSchema);
    const opp = createOpportunity(actor, body as unknown as Record<string, unknown>, clientIp(req));
    return Response.json({ opportunity: withOrg(opp) }, { status: 201 });
  } catch (e) { return jsonError(e); }
}
