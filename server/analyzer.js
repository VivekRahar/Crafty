import crypto from 'node:crypto';
import {
  extractImageCvSignals,
  getCraftBenchmark,
  pickClosestCraftFromCv,
} from './cvEngine.js';
import { isGeminiVisionEnabled, runGeminiVisionAnalysis } from './visionAi.js';

export function generateCertificateCode(craftId) {
  const year = new Date().getFullYear();
  const code = (craftId || 'CRF').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'CRF';
  const rand = crypto.randomInt(10000, 99999);
  return `CRFT-${code}-${year}-${rand}`;
}

function defaultPhotoLimitsForCraft(craft) {
  const type = `${craft.type || ''} ${craft.name || ''}`.toLowerCase();
  if (/shell|stone|marble|wood|bamboo|cane|coir|toy/.test(type)) {
    return [
      'Material origin, legal ethical sourcing, and internal wood/shell density cannot be confirmed from a photograph alone.',
      'Artisan guild membership and physical GI authorization require verification with the official IP India GI Registry.',
    ];
  }
  if (/pottery|ceramic|clay/.test(type)) {
    return [
      'Clay mineral composition, firing temperature, and lead-free glaze safety require laboratory testing.',
      'Potter cluster origin and GI authorization require verification with the official IP India GI Registry.',
    ];
  }
  if (/painting|art/.test(type)) {
    return [
      'Natural mineral vs. synthetic pigment chemistry and paper/canvas age cannot be verified from a photo alone.',
      'Artist attribution and GI authorization require verification with the official IP India GI Registry.',
    ];
  }
  if (/metal|brass|bidri|dhokra|koftgari|thewa|kannadi/.test(type)) {
    return [
      'Exact metal alloy purity (copper/zinc/silver ratio) cannot be measured from an RGB photo alone.',
      'Artisan workshop provenance and GI authorization require verification with the official IP India GI Registry.',
    ];
  }
  return [
    'Microscopic fibre diameter, thread twist, or dye chemical composition cannot be measured from an RGB photo alone.',
    'Artisan guild membership and physical GI hologram authenticity require verification with the official IP India GI Registry.',
  ];
}
function clampScore(value, fallback = 70) {
  const n = Number(value);
  if (Number.isNaN(n)) return fallback;
  return Math.max(10, Math.min(98, Math.round(n)));
}

function evaluatePriceSanity(quotedPrice, benchmark) {
  if (!quotedPrice || Number.isNaN(Number(quotedPrice)) || Number(quotedPrice) <= 0) {
    return null;
  }
  const price = Number(quotedPrice);
  if (price < benchmark.priceMin * 0.45) {
    return {
      status: 'high-risk',
      quotedPrice: price,
      expectedMin: benchmark.priceMin,
      expectedMax: benchmark.priceMax,
      message: `Quoted price (₹${price.toLocaleString('en-IN')}) is well below authentic floor (₹${benchmark.priceMin.toLocaleString('en-IN')}+), suggesting machine-made or synthetic imitation risk.`,
    };
  }
  if (price < benchmark.priceMin) {
    return {
      status: 'caution',
      quotedPrice: price,
      expectedMin: benchmark.priceMin,
      expectedMax: benchmark.priceMax,
      message: `Quoted price (₹${price.toLocaleString('en-IN')}) is slightly below typical artisan range (₹${benchmark.priceMin.toLocaleString('en-IN')}–₹${benchmark.priceMax.toLocaleString('en-IN')}). Ask for GI guild documentation.`,
    };
  }
  return {
    status: 'consistent',
    quotedPrice: price,
    expectedMin: benchmark.priceMin,
    expectedMax: benchmark.priceMax,
    message: `Quoted price (₹${price.toLocaleString('en-IN')}) aligns with typical authentic artisan pricing (₹${benchmark.priceMin.toLocaleString('en-IN')}–₹${benchmark.priceMax.toLocaleString('en-IN')}).`,
  };
}

export async function buildPhase2VerificationReport({
  requestedCraft,
  allCrafts,
  autoDetect = false,
  primaryFile,
  macroFile = null,
  giTagFile = null,
  primaryImageUrl,
  macroImageUrl = null,
  giTagImageUrl = null,
  claimedDistrict = '',
  giTagInput = '',
  quotedPrice = null,
}) {
  const cvSignals = await extractImageCvSignals(primaryFile.buffer);
  const macroSignals = macroFile?.buffer ? await extractImageCvSignals(macroFile.buffer) : null;

  let visionResult = null;
  let analysisEngine = 'Crafty Visual Check';
  let visionError = null;

  if (isGeminiVisionEnabled()) {
    try {
      visionResult = await runGeminiVisionAnalysis({
        primaryFile,
        macroFile,
        giTagFile,
        craft: requestedCraft,
        allCrafts,
        cvSignals,
        autoDetect,
      });
      if (visionResult) {
        analysisEngine = 'Crafty Visual & GI Match';
      }
    } catch (err) {
      console.error('Vision fallback reason:', err?.message || err);
      visionError = null;
    }
  }

  // Resolve target craft (auto-detect or user-selected)
  let resolvedCraft = requestedCraft;
  if (autoDetect) {
    const aiMatch = visionResult?.detectedCraftId
      ? allCrafts.find((c) => c.id === visionResult.detectedCraftId)
      : null;
    resolvedCraft = aiMatch || (await pickClosestCraftFromCv(allCrafts, cvSignals));
  }

  const benchmark = getCraftBenchmark(resolvedCraft);
  const sha256 = crypto.createHash('sha256').update(primaryFile.buffer).digest('hex').slice(0, 16);

  // 1. Chromatic & Dye score (from pixel average + saturation + Vision AI)
  const colorDistance = Math.sqrt(
    cvSignals.avgRgb.reduce((sum, val, idx) => sum + (val - benchmark.paletteRgb[idx]) ** 2, 0)
  );
  const cvColorScore = clampScore(100 - (colorDistance / 441.7) * 100, 68);
  const colorScore = visionResult
    ? clampScore(visionResult.chromaticDyeScore * 0.7 + cvColorScore * 0.3, cvColorScore)
    : cvColorScore;

  // 2. Weave & Surface Texture score (from pixel edge density + macro bonus + Vision AI)
  const activeTextureSignals = macroSignals || cvSignals;
  const [minEdge, maxEdge] = benchmark.expectedEdgeRange;
  const midEdge = (minEdge + maxEdge) / 2;
  const edgeDeviation = Math.abs(activeTextureSignals.meanEdgeMagnitude - midEdge);
  const cvWeaveBase = 88 - edgeDeviation * 1.4 + (macroSignals ? 6 : 0);
  const weaveScore = visionResult
    ? clampScore(visionResult.weaveAndTextureScore * 0.75 + cvWeaveBase * 0.25, cvWeaveBase)
    : clampScore(cvWeaveBase, 72);

  // 3. Motif Geometry score
  const resolutionBonus =
    cvSignals.width && cvSignals.width >= 600 && cvSignals.height >= 600 ? 6 : -4;
  const cvMotifBase =
    Math.round(cvSignals.textureComplexityScore * 0.6 + cvColorScore * 0.4) + resolutionBonus;
  const motifScore = visionResult
    ? clampScore(visionResult.motifGeometryScore, cvMotifBase)
    : clampScore(cvMotifBase, 70);

  // 4. GI Registry & Origin Metadata score
  const normalizedClaim = claimedDistrict.trim().toLowerCase();
  const districtMatched =
    !normalizedClaim ||
    resolvedCraft.district.toLowerCase().includes(normalizedClaim) ||
    normalizedClaim.includes(resolvedCraft.district.toLowerCase()) ||
    resolvedCraft.state.toLowerCase().includes(normalizedClaim);

  const effectiveGiText = (giTagInput || visionResult?.extractedGiText || '').trim().toLowerCase();
  const giMatched =
    Boolean(effectiveGiText) &&
    (effectiveGiText.includes(String(resolvedCraft.giNumber).toLowerCase()) ||
      effectiveGiText.includes(String(resolvedCraft.giYear)) ||
      /^gi-[a-z]{2}-\d{3,5}/i.test(effectiveGiText));

  let giScore = districtMatched ? 78 : 35;
  if (effectiveGiText) {
    giScore = giMatched ? (districtMatched ? 95 : 70) : 30;
  } else if (visionResult?.giTagVisible) {
    giScore = Math.max(giScore, 86);
  }

  // Price sanity check
  const priceAssessment = evaluatePriceSanity(quotedPrice, benchmark);
  let pricePenalty = 0;
  if (priceAssessment?.status === 'high-risk') pricePenalty = 12;
  else if (priceAssessment?.status === 'caution') pricePenalty = 5;

  const overallScore = clampScore(
    weaveScore * 0.35 + motifScore * 0.25 + colorScore * 0.2 + giScore * 0.2 - pricePenalty,
    70
  );

  const verdict =
    overallScore >= 75
      ? 'Strong Visual & GI Alignment'
      : overallScore >= 52
      ? 'Needs Closer Inspection'
      : 'Potential Mismatch Detected';

  const certificateCode = generateCertificateCode(resolvedCraft.id);
  const timestamp = new Date().toISOString();

  const defaultFindings = [
    `Colour check scored ${colorScore}% across ${cvSignals.dominantSwatches.length} dominant tones (${cvSignals.meanSaturation}% saturation) compared with ${benchmark.paletteLabel}.`,
    `Surface texture check scored ${weaveScore}% (${macroSignals ? 'close-up photo included' : 'primary photo'}).`,
    districtMatched
      ? `Origin check aligns with registered ODOP cluster: ${resolvedCraft.district}, ${resolvedCraft.state}.`
      : `Origin mismatch: claimed location "${claimedDistrict}" differs from registered ODOP hub (${resolvedCraft.district}, ${resolvedCraft.state}).`,
    effectiveGiText
      ? giMatched
        ? `GI reference "${effectiveGiText}" matches GI #${resolvedCraft.giNumber} (${resolvedCraft.giYear}).`
        : `GI warning: entered/detected tag "${effectiveGiText}" does not match GI #${resolvedCraft.giNumber}.`
      : `Official GI record #${resolvedCraft.giNumber} (${resolvedCraft.giYear}) linked from Crafty database.`,
  ];

  const findings =
    Array.isArray(visionResult?.findings) && visionResult.findings.length > 0
      ? [...visionResult.findings, defaultFindings[2]]
      : defaultFindings;

  const redFlags = [
    ...(Array.isArray(visionResult?.redFlags) ? visionResult.redFlags : []),
    ...(!districtMatched
      ? [`Claimed district "${claimedDistrict}" does not match ${resolvedCraft.district}.`]
      : []),
    ...(priceAssessment?.status === 'high-risk' ? [priceAssessment.message] : []),
  ];

  const whatCannotBeVerifiedFromPhoto =
    Array.isArray(visionResult?.whatCannotBeVerifiedFromPhoto) &&
    visionResult.whatCannotBeVerifiedFromPhoto.length > 0
      ? visionResult.whatCannotBeVerifiedFromPhoto
      : defaultPhotoLimitsForCraft(resolvedCraft);

  return {
    certificateCode,
    timestamp,
    autoDetected: autoDetect,
    analysisEngine,
    craft: {
      id: resolvedCraft.id,
      name: resolvedCraft.name,
      district: resolvedCraft.district,
      state: resolvedCraft.state,
      type: resolvedCraft.type,
      giNumber: resolvedCraft.giNumber,
      giYear: resolvedCraft.giYear,
      imageUrl: resolvedCraft.imageUrl || resolvedCraft.heroImage,
      registrySource: resolvedCraft.registrySource,
      keyFeatures: resolvedCraft.keyFeatures,
      priceRange: { min: benchmark.priceMin, max: benchmark.priceMax },
    },
    imageMeta: {
      fileName: primaryFile.originalname,
      mimeType: primaryFile.mimetype,
      sizeBytes: primaryFile.size,
      width: cvSignals.width,
      height: cvSignals.height,
      megapixels: cvSignals.megapixels,
      fingerprint: sha256,
      imageUrl: primaryImageUrl,
      macroImageUrl,
      giTagImageUrl,
    },
    cvMetrics: {
      dominantSwatches: cvSignals.dominantSwatches,
      avgRgb: cvSignals.avgRgb,
      meanSaturation: cvSignals.meanSaturation,
      meanEdgeMagnitude: activeTextureSignals.meanEdgeMagnitude,
      textureComplexityScore: activeTextureSignals.textureComplexityScore,
      usedMacroImage: Boolean(macroSignals),
    },
    scores: {
      overall: overallScore,
      weaveTexture: weaveScore,
      motifGeometry: motifScore,
      colorCue: colorScore,
      giRegistry: giScore,
    },
    verdict,
    paletteLabel: benchmark.paletteLabel,
    priceAssessment,
    findings,
    redFlags,
    whatCannotBeVerifiedFromPhoto,
    limitations:
      'Crafty compares uploaded image colours, surface texture cues, price benchmarks, and ODOP GI records. It provides educational guidance and is not an official GI certificate.',
  };
}
