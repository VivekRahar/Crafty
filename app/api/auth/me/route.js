import { dbStore } from '../../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk, requireAuthUser } from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await ensureBackendReady();
    const { user: sessionUser, error } = requireAuthUser(request);
    if (error) return error;

    const user = await dbStore.findUserById(sessionUser.id);
    if (!user) {
      return jsonError('Account not found.', 404);
    }
    return jsonOk({ user });
  } catch (err) {
    console.error('Profile fetch error:', err);
    return jsonError('Could not load Crafty profile.', 500);
  }
}
