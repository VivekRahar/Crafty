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
    const { user, error } = requireExpertOrAdminUser(request);
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const reviewStatus = String(body?.reviewStatus || '').trim();
    const expertNotes = String(body?.expertNotes || '').trim();

    if (!['expert_verified', 'expert_flagged'].includes(reviewStatus)) {
      return jsonError('Review status must be expert_verified or expert_flagged.', 400);
    }

    const scan = await dbStore.reviewEscalatedScan(params.id, {
      reviewStatus,
      expertNotes,
      reviewedBy: user.name || user.email,
    });
    if (!scan) {
      return jsonError('Scan record not found.', 404);
    }
    return jsonOk({ scan });
  } catch (err) {
    console.error('Review scan error:', err);
    return jsonError('Could not save expert review.', 500);
  }
}
