import { dbStore } from '../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk, requireAuthUser } from '../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await ensureBackendReady();
    const { user, error } = requireAuthUser(request);
    if (error) return error;

    const scans = await dbStore.listUserScans(user.id);
    return jsonOk({ scans });
  } catch (err) {
    console.error('Scans fetch error:', err);
    return jsonError('Could not load scan history.', 500);
  }
}

export async function DELETE(request) {
  try {
    await ensureBackendReady();
    const { user, error } = requireAuthUser(request);
    if (error) return error;

    await dbStore.clearUserScans(user.id);
    return jsonOk({ cleared: true });
  } catch (err) {
    console.error('Clear scans error:', err);
    return jsonError('Could not clear scan history.', 500);
  }
}
