import { dbStore } from '../../../../server/db.js';
import {
  ensureBackendReady,
  getOptionalUser,
  jsonError,
  jsonOk,
  parseUploadedImage,
  saveUploadedFile,
} from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    await ensureBackendReady();
    const user = getOptionalUser(request);
    const contentType = request.headers.get('content-type') || '';

    let payload = {};
    let uploadedFile = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      payload = {
        guildName: formData.get('guildName'),
        craftId: formData.get('craftId'),
        giAuthorizedNo: formData.get('giAuthorizedNo'),
        workshopAddress: formData.get('workshopAddress'),
        contactEmail: formData.get('contactEmail'),
        specialties: formData.get('specialties'),
        state: formData.get('state'),
        district: formData.get('district'),
      };
      try {
        uploadedFile = await parseUploadedImage(formData.get('productImage'));
      } catch (uploadErr) {
        return jsonError(uploadErr.message || 'Invalid product photo.', 400);
      }
    } else {
      payload = await request.json().catch(() => ({}));
    }

    const guildName = String(payload.guildName || '').trim();
    const craftId = String(payload.craftId || '').trim();
    const giAuthorizedNo = String(payload.giAuthorizedNo || '').trim();
    const workshopAddress = String(payload.workshopAddress || '').trim();
    const contactEmail = String(payload.contactEmail || '').trim();
    const specialtiesRaw = payload.specialties;

    if (guildName.length < 3 || !craftId || !giAuthorizedNo || !workshopAddress) {
      return jsonError(
        'Guild name, craft category, GI authorized number, and workshop address are required.',
        400
      );
    }

    const craft = await dbStore.findCraftById(craftId);
    if (!craft) {
      return jsonError('Selected ODOP craft does not exist.', 404);
    }

    const specialties = Array.isArray(specialtiesRaw)
      ? specialtiesRaw.map((s) => String(s).trim()).filter(Boolean)
      : String(specialtiesRaw || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const productImageUrl = await saveUploadedFile(uploadedFile);

    const artisan = await dbStore.createArtisanApplication({
      guildName,
      craftId: craft.id,
      craftName: craft.name,
      state: String(payload.state || craft.state).trim(),
      district: String(payload.district || craft.district).trim(),
      giAuthorizedNo,
      workshopAddress,
      contactEmail,
      specialties,
      productImageUrl: productImageUrl || '',
      submittedBy: user?.id || null,
    });

    return jsonOk({ artisan }, 201);
  } catch (err) {
    console.error('Artisan apply error:', err);
    return jsonError('Failed to submit artisan guild application.', 500);
  }
}
