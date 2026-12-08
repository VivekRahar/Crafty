import { dbStore } from '../../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk, requireAuthUser } from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(request, { params }) {
  try {
    await ensureBackendReady();
    const { user, error } = requireAuthUser(request);
    if (error) return error;

    await dbStore.deleteScan(params.id, user.id);
    return jsonOk({ deleted: true });
  } catch (err) {
    console.error('Delete scan error:', err);
    return jsonError('Could not delete scan record.', 500);
  }
}
