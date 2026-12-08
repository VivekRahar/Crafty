import { dbStore } from '../../../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk } from '../../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request, { params }) {
  try {
    await ensureBackendReady();
    const body = await request.json().catch(() => ({}));
    const escalationNotes = String(body?.escalationNotes || '').trim();
    const sellerReference = String(body?.sellerReference || '').trim();

    const updated = await dbStore.escalateScan(params.id, {
      escalationNotes: escalationNotes || 'Requested manual GI specialist inspection.',
      sellerReference,
    });
    if (!updated) {
      return jsonError('Scan record not found for escalation.', 404);
    }
    return jsonOk({ scan: updated });
  } catch (err) {
    console.error('Escalate error:', err);
    return jsonError('Failed to escalate scan to GI Expert queue.', 500);
  }
}
