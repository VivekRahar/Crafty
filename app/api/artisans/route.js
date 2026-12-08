import { dbStore } from '../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk } from '../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await ensureBackendReady();
    const { searchParams } = request.nextUrl;
    const craftId = searchParams.get('craftId') || '';
    const state = searchParams.get('state') || '';
    const category = searchParams.get('category') || '';
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || 'approved';

    let artisans = await dbStore.listArtisans({ craftId, state, status });

    if (category && category !== 'All categories') {
      const crafts = await dbStore.listCrafts();
      const craftTypeMap = new Map(crafts.map((c) => [c.id, c.type]));
      artisans = artisans.filter((a) => craftTypeMap.get(a.craftId) === category);
    }

    const q = String(search).trim().toLowerCase();
    if (q) {
      artisans = artisans.filter((a) =>
        `${a.guildName} ${a.craftName} ${a.district} ${a.state} ${a.giAuthorizedNo} ${(a.specialties || []).join(' ')}`
          .toLowerCase()
          .includes(q)
      );
    }

    return jsonOk({ artisans, total: artisans.length });
  } catch (err) {
    console.error('Artisans fetch error:', err);
    return jsonError('Could not load verified artisan guilds.', 500);
  }
}
