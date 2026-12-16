import { jsonError } from '@/lib/api';
import { getPublicPassport } from '@/lib/services';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Public verification payload: only owner-approved, non-sensitive fields (spec §7). */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const passport = getPublicPassport(slug);
    if (!passport) return Response.json({ error: 'Public passport not found' }, { status: 404 });
    return Response.json({ passport });
  } catch (e) { return jsonError(e); }
}
