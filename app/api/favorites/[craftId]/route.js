import { dbStore } from '../../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk, requireAuthUser } from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request, { params }) {
  try {
    await ensureBackendReady();
    const { user, error } = requireAuthUser(request);
    if (error) return error;

    const { craftId } = params;
    const craft = await dbStore.findCraftById(craftId);
    if (!craft) {
      return jsonError('Craft not found.', 404);
    }
    const result = await dbStore.toggleFavorite(user.id, craftId);
    return jsonOk(result);
  } catch (err) {
    console.error('Favorite toggle error:', err);
    return jsonError('Could not update saved craft.', 500);
  }
}
