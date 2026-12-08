import { dbStore } from '../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk } from '../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await ensureBackendReady();
    const { searchParams } = request.nextUrl;
    const search = searchParams.get('search') || '';
    const state = searchParams.get('state') || '';
    const district = searchParams.get('district') || '';
    const type = searchParams.get('type') || '';
    const giOnly = searchParams.get('giOnly') || '';

    let crafts = await dbStore.listCrafts();

    const q = String(search).trim().toLowerCase();
    if (q) {
      crafts = crafts.filter((c) =>
        `${c.name} ${c.state} ${c.district} ${c.type} ${c.giNumber}`.toLowerCase().includes(q)
      );
    }
    if (state && state !== 'All states') {
      crafts = crafts.filter((c) => c.state === state);
    }
    if (district && district !== 'All districts') {
      crafts = crafts.filter((c) => c.district === district);
    }
    if (type && type !== 'All types') {
      crafts = crafts.filter((c) => c.type === type);
    }
    if (giOnly === 'true') {
      crafts = crafts.filter((c) => Boolean(c.giNumber));
    }

    return jsonOk({ crafts, total: crafts.length });
  } catch (err) {
    console.error('Crafts list error:', err);
    return jsonError('Could not load ODOP craft catalog.', 500);
  }
}
