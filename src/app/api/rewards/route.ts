import type { NextRequest } from 'next/server';
import { getActorFromRequest, jsonError, parseJsonBody } from '@/lib/api';
import { adminCreateReward, getPointsBalance, listRewards } from '@/lib/services';
import { clientIp } from '@/lib/security';
import { rewardCreateSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await getActorFromRequest();
    return Response.json({ rewards: listRewards(actor?.role === 'platform_admin'), balance: actor ? getPointsBalance(actor.id) : 0 });
  } catch (e) { return jsonError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    const body = await parseJsonBody(req, rewardCreateSchema);
    const reward = adminCreateReward(actor, body as unknown as Record<string, unknown>, clientIp(req));
    return Response.json({ reward }, { status: 201 });
  } catch (e) { return jsonError(e); }
}
