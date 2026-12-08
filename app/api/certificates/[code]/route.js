import { dbStore } from '../../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk } from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  try {
    await ensureBackendReady();
    const certificate = await dbStore.findCertificateByCode(String(params.code || '').trim());
    if (!certificate) {
      return jsonError('Crafty verification certificate not found.', 404);
    }
    return jsonOk({ certificate });
  } catch (err) {
    console.error('Certificate lookup error:', err);
    return jsonError('Failed to verify certificate code.', 500);
  }
}
