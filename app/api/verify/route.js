import { dbStore } from '../../../server/db.js';
import { buildPhase2VerificationReport } from '../../../server/analyzer.js';
import {
  ensureBackendReady,
  getOptionalUser,
  jsonError,
  jsonOk,
  parseUploadedImage,
  saveUploadedFile,
} from '../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request) {
  try {
    await ensureBackendReady();
    const user = getOptionalUser(request);
    const formData = await request.formData();

    const craftId = String(formData.get('craftId') || 'auto').trim();
    const claimedDistrict = String(formData.get('claimedDistrict') || '').trim();
    const giTagInput = String(formData.get('giTagInput') || '').trim();
    const rawQuoted = formData.get('quotedPrice');
    const quotedPriceRaw = rawQuoted ? Number(rawQuoted) : null;
    const quotedPrice = quotedPriceRaw && !Number.isNaN(quotedPriceRaw) ? quotedPriceRaw : null;

    let primaryFile = null;
    let macroFile = null;
    let giTagFile = null;
    try {
      primaryFile = await parseUploadedImage(formData.get('image'));
      macroFile = await parseUploadedImage(formData.get('macroImage'));
      giTagFile = await parseUploadedImage(formData.get('giTagImage'));
    } catch (uploadErr) {
      return jsonError(uploadErr.message || 'Invalid image upload.', 400);
    }

    if (!primaryFile) {
      return jsonError('Please upload a primary craft image (JPG, PNG, or WEBP).', 400);
    }

    const allCrafts = await dbStore.listCrafts();
    if (!allCrafts.length) {
      return jsonError('No crafts found in Crafty database.', 500);
    }

    const autoDetect = craftId === 'auto' || !craftId;
    const requestedCraft = autoDetect ? allCrafts[0] : allCrafts.find((c) => c.id === craftId);
    if (!requestedCraft) {
      return jsonError('Selected craft was not found in the Crafty database.', 404);
    }

    const primaryImageUrl = await saveUploadedFile(primaryFile);
    const macroImageUrl = await saveUploadedFile(macroFile);
    const giTagImageUrl = await saveUploadedFile(giTagFile);

    const report = await buildPhase2VerificationReport({
      requestedCraft,
      allCrafts,
      autoDetect,
      primaryFile,
      macroFile,
      giTagFile,
      primaryImageUrl,
      macroImageUrl,
      giTagImageUrl,
      claimedDistrict,
      giTagInput,
      quotedPrice,
    });

    const resolvedCraft = report.craft;

    let recommendedArtisans = await dbStore.listArtisans({
      craftId: resolvedCraft.id,
      status: 'approved',
    });
    if (recommendedArtisans.length === 0) {
      recommendedArtisans = await dbStore.listArtisans({
        state: resolvedCraft.state,
        status: 'approved',
      });
    }

    const scanId = await dbStore.createScan({
      certificateCode: report.certificateCode,
      userId: user?.id || null,
      craftId: resolvedCraft.id,
      craftName: resolvedCraft.name,
      giNumber: resolvedCraft.giNumber,
      registeredYear: resolvedCraft.giYear,
      district: resolvedCraft.district,
      state: resolvedCraft.state,
      uploadedImageUrl: primaryImageUrl,
      macroImageUrl,
      giTagImageUrl,
      uploadedFileName: primaryFile.originalname,
      claimedDistrict: claimedDistrict || null,
      enteredGiTag: giTagInput || null,
      quotedPrice,
      analysisEngine: report.analysisEngine,
      overallScore: report.scores.overall,
      weaveScore: report.scores.weaveTexture,
      motifScore: report.scores.motifGeometry,
      colorScore: report.scores.colorCue,
      giScore: report.scores.giRegistry,
      verdict: report.verdict,
      paletteLabel: report.paletteLabel,
      report,
    });

    return jsonOk(
      {
        scan: {
          id: scanId,
          certificateCode: report.certificateCode,
          craftId: resolvedCraft.id,
          craftName: resolvedCraft.name,
          giNumber: resolvedCraft.giNumber,
          registeredYear: resolvedCraft.giYear,
          district: resolvedCraft.district,
          state: resolvedCraft.state,
          verdict: report.verdict,
          confidence: report.scores.overall,
          weaveScore: report.scores.weaveTexture,
          motifScore: report.scores.motifGeometry,
          colorScore: report.scores.colorCue,
          giScore: report.scores.giRegistry,
          analysisEngine: report.analysisEngine,
          autoDetected: report.autoDetected,
          palette: report.paletteLabel,
          uploadedImageUrl: primaryImageUrl,
          macroImageUrl,
          giTagImageUrl,
          recommendedArtisans,
          reviewStatus: 'none',
          createdAt: report.timestamp,
          report,
        },
      },
      201
    );
  } catch (err) {
    console.error('Verify error:', err);
    return jsonError(err.message || 'Verification failed on Crafty server.', 500);
  }
}
