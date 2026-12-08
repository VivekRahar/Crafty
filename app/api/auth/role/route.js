import { dbStore } from '../../../../server/db.js';
import { signToken } from '../../../../server/auth.js';
import {
  ensureBackendReady,
  jsonError,
  jsonOk,
  requireAuthUser,
  setAuthCookie,
} from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request) {
  try {
    await ensureBackendReady();
    const { user, error } = requireAuthUser(request);
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const requestedRole = String(body?.role || '').trim();
    if (!['buyer', 'artisan', 'expert'].includes(requestedRole)) {
      return jsonError('Invalid role selected.', 400);
    }

    const updatedUser = await dbStore.updateUserRole(user.id, requestedRole);
    if (!updatedUser) {
      return jsonError('Account not found.', 404);
    }

    const token = signToken(updatedUser);
    return setAuthCookie(jsonOk({ user: updatedUser, token }), token);
  } catch (err) {
    console.error('Role update error:', err);
    return jsonError('Could not update role.', 500);
  }
}
