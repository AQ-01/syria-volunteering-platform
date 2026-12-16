import type { NextRequest } from 'next/server';
import { getActorFromRequest, jsonError, parseJsonBody } from '@/lib/api';
import { verifyAttendance } from '@/lib/services';
import { clientIp } from '@/lib/security';
import { attendanceSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Attendance verification is the ONLY path that awards hours/points.
 * The strict schema rejects any client-supplied `points`, `role`, `user_id` etc.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    const { id } = await ctx.params;
    const body = await parseJsonBody(req, attendanceSchema);
    const attendance = verifyAttendance(actor, id, body.verifiedHours, body.outcome ?? 'completed', clientIp(req));
    return Response.json({ attendance, pointsAwarded: attendance.pointsAwarded }, { status: 201 });
  } catch (e) { return jsonError(e); }
}
