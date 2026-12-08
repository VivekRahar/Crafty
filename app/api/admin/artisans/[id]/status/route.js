import { dbStore } from '../../../../../../server/db.js';
import {
  ensureBackendReady,
  jsonError,
  jsonOk,
  requireExpertOrAdminUser,
} from '../../../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    await ensureBackendReady();
    const { error } = requireExpertOrAdminUser(request);
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const status = String(body?.status || '').trim();
    const reviewNotes = String(body?.reviewNotes || '').trim();

    if (!['approved', 'rejected'].includes(status)) {
      return jsonError('Status must be approved or rejected.', 400);
    }

    const artisan = await dbStore.updateArtisanStatus(params.id, status, reviewNotes);
    if (!artisan) {
      return jsonError('Artisan application not found.', 404);
    }
    return jsonOk({ artisan });
  } catch (err) {
    console.error('Artisan moderation error:', err);
    return jsonError('Could not update artisan application.', 500);
  }
}
