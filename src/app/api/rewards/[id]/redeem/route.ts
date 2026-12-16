import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getActorFromRequest, jsonError } from '@/lib/api';
import { redeemReward } from '@/lib/services';
import { clientIp } from '@/lib/security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const emptySchema = z.strictObject({});

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    const raw = (await req.text()).trim();
    if (raw) {
      let parsedJson: unknown;
      try { parsedJson = JSON.parse(raw); } catch { return Response.json({ error: 'Invalid JSON body' }, { status: 400 }); }
      if (!emptySchema.safeParse(parsedJson).success) return Response.json({ error: 'Unexpected fields in request' }, { status: 400 });
    }
    const { id } = await ctx.params;
    const result = redeemReward(actor, id, clientIp(req));
    return Response.json({ ...result, redeemed: true }, { status: 201 });
  } catch (e) { return jsonError(e); }
}
