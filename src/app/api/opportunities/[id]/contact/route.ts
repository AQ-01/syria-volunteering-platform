import type { NextRequest } from 'next/server';
import { getActorFromRequest, jsonError, rateLimited } from '@/lib/api';
import { revealContact } from '@/lib/services';
import { rateLimiters } from '@/lib/security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Contact channels: authenticated-only (or accepted applicants), rate-limited against scraping. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    if (!rateLimiters.contactReveal.check(`contact:${actor.id}`)) return rateLimited();
    const { id } = await ctx.params;
    return Response.json(revealContact(actor, id));
  } catch (e) { return jsonError(e); }
}
