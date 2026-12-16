import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getActorFromRequest, jsonError, parseJsonBody } from '@/lib/api';
import { updateProfile } from '@/lib/services';
import { clientIp } from '@/lib/security';
import { GOVERNORATES } from '@/lib/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.strictObject({
  fullName: z.string().trim().min(1).max(120).optional(),
  bio: z.string().trim().max(600).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  governorate: z.enum(GOVERNORATES).optional(),
  isPublic: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const actor = await getActorFromRequest();
    if (!actor) return Response.json({ error: 'Authentication required' }, { status: 401 });
    const body = await parseJsonBody(req, patchSchema);
    return Response.json({ profile: updateProfile(actor, body, clientIp(req)) });
  } catch (e) { return jsonError(e); }
}
