import { dbStore } from '../../../../server/db.js';
import {
  ensureBackendReady,
  jsonError,
  jsonOk,
  requireExpertOrAdminUser,
} from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await ensureBackendReady();
    const { error } = requireExpertOrAdminUser(request);
    if (error) return error;

    const overview = await dbStore.getAdminOverview();
    return jsonOk(overview);
  } catch (err) {
    console.error('Admin overview error:', err);
    return jsonError('Could not load Crafty Expert & Admin dashboard.', 500);
  }
}
