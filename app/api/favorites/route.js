import { dbStore } from '../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk, requireAuthUser } from '../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await ensureBackendReady();
    const { user, error } = requireAuthUser(request);
    if (error) return error;

    const favoriteIds = await dbStore.listFavoriteIds(user.id);
    return jsonOk({ favoriteIds });
  } catch (err) {
    console.error('Favorites fetch error:', err);
    return jsonError('Could not load saved crafts.', 500);
  }
}
