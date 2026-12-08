import { dbStore } from '../../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk } from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  try {
    await ensureBackendReady();
    const craft = await dbStore.findCraftById(params.id);
    if (!craft) {
      return jsonError('Craft not found in Crafty registry.', 404);
    }
    const artisans = await dbStore.listArtisans({ craftId: craft.id, status: 'approved' });
    return jsonOk({ craft, artisans });
  } catch (err) {
    console.error('Craft detail error:', err);
    return jsonError('Could not fetch craft details.', 500);
  }
}
