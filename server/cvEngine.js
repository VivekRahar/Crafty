import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '..', 'public');

const CRAFT_PROFILES = [
  {
    match: /shell|andaman|nacre|cowrie/,
    paletteRgb: [194, 186, 172],
    paletteLabel: 'natural ivory, cream & pearlescent shell tones',
    expectedEdgeRange: [22, 48],
    priceMin: 400,
    priceMax: 12000,
  },
  {
    match: /pashmina|kashmir|shawl/,
    paletteRgb: [164, 134, 116],
    paletteLabel: 'natural undyed & soft vegetal shawl tones',
    expectedEdgeRange: [12, 40],
    priceMin: 4500,
    priceMax: 85000,
  },
  {
    match: /banarasi|silk|brocade|kanjeevaram|chanderi|patola|muga|ikat|bandhej|phulkari/,
    paletteRgb: [158, 112, 88],
    paletteLabel: 'rich silk & metallic zari handloom spectrum',
    expectedEdgeRange: [16, 55],
    priceMin: 3500,
    priceMax: 120000,
  },
  {
    match: /pottery|ceramic|terracotta/,
    paletteRgb: [76, 132, 164],
    paletteLabel: 'cobalt mineral glaze & fired clay tones',
    expectedEdgeRange: [10, 38],
    priceMin: 450,
    priceMax: 15000,
  },
  {
    match: /metal|bidri|thewa|koftgari|brass|dhokra|moradabad|kannadi/,
    paletteRgb: [112, 101, 81],
    paletteLabel: 'oxidized alloy, silver inlay & metallic sheen',
    expectedEdgeRange: [14, 48],
    priceMin: 900,
    priceMax: 45000,
  },
  {
    match: /painting|madhubani|warli|kalamkari|pattachitra|tanjore|thanjavur|gond|kangra|rogan|sohrai|thangka|cheriyal|aipan|patachitra/,
    paletteRgb: [162, 108, 76],
    paletteLabel: 'natural mineral & traditional pigment contrast',
    expectedEdgeRange: [18, 60],
    priceMin: 800,
    priceMax: 35000,
  },
  {
    match: /wood|toy|kondapalli|channapatna|walnut|bamboo|cane|ringaal|korai|coir/,
    paletteRgb: [134, 102, 72],
    paletteLabel: 'natural seasoned wood, bamboo & organic fibre tones',
    expectedEdgeRange: [14, 46],
    priceMin: 500,
    priceMax: 28000,
  },
];

export function getCraftBenchmark(craft) {
  const haystack = `${craft.id || ''} ${craft.name || ''} ${craft.type || ''}`.toLowerCase();
  const profile = CRAFT_PROFILES.find((p) => p.match.test(haystack));
  return (
    profile || {
      paletteRgb: [140, 126, 101],
      paletteLabel: 'earthy natural craft tones',
      expectedEdgeRange: [12, 45],
      priceMin: 600,
      priceMax: 25000,
    }
  );
}

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbSaturation(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  if (max === min) return 0;
  const l = (max + min) / 2;
  return l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
}

export async function extractImageCvSignals(buffer) {
  if (!buffer || buffer.length === 0) {
    throw new Error('Empty image buffer provided for visual inspection.');
  }

  const image = sharp(buffer, { failOn: 'none' });
  const meta = await image.metadata();

  // Sample 64x64 RGB pixels for dominant palette, 4x4 grid, & saturation
  const rgbSize = 64;
  const { data: rgbPixels } = await sharp(buffer, { failOn: 'none' })
    .resize(rgbSize, rgbSize, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumSat = 0;
  const buckets = new Map();
  const totalPixels = rgbSize * rgbSize;

  // Coarse 27-bin RGB histogram (3x3x3) for reference similarity
  const hist = new Array(27).fill(0);

  for (let i = 0; i < rgbPixels.length; i += 3) {
    const r = rgbPixels[i];
    const g = rgbPixels[i + 1];
    const b = rgbPixels[i + 2];
    sumR += r;
    sumG += g;
    sumB += b;
    sumSat += rgbSaturation(r, g, b);

    const br = Math.min(2, Math.floor(r / 86));
    const bg = Math.min(2, Math.floor(g / 86));
    const bb = Math.min(2, Math.floor(b / 86));
    hist[br * 9 + bg * 3 + bb] += 1 / totalPixels;

    const qr = Math.round(r / 32) * 32;
    const qg = Math.round(g / 32) * 32;
    const qb = Math.round(b / 32) * 32;
    const key = `${qr},${qg},${qb}`;
    const entry = buckets.get(key) || { r: 0, g: 0, b: 0, count: 0 };
    entry.r += r;
    entry.g += g;
    entry.b += b;
    entry.count += 1;
    buckets.set(key, entry);
  }

  const avgRgb = [
    Math.round(sumR / totalPixels),
    Math.round(sumG / totalPixels),
    Math.round(sumB / totalPixels),
  ];
  const meanSaturation = Math.round((sumSat / totalPixels) * 100);

  const dominantSwatches = [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
    .map((b) => {
      const r = b.r / b.count;
      const g = b.g / b.count;
      const bVal = b.b / b.count;
      return {
        hex: rgbToHex(r, g, bVal),
        rgb: [Math.round(r), Math.round(g), Math.round(bVal)],
        sharePct: Math.max(1, Math.round((b.count / totalPixels) * 100)),
      };
    });

  // Compute grayscale gradient / edge-density score on 96x96 patch
  const graySize = 96;
  const { data: gray } = await sharp(buffer, { failOn: 'none' })
    .resize(graySize, graySize, { fit: 'cover' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let gradientSum = 0;
  let gradientCount = 0;
  for (let y = 1; y < graySize - 1; y++) {
    for (let x = 1; x < graySize - 1; x++) {
      const idx = y * graySize + x;
      const gx = Math.abs(gray[idx + 1] - gray[idx - 1]);
      const gy = Math.abs(gray[idx + graySize] - gray[idx - graySize]);
      gradientSum += (gx + gy) * 0.5;
      gradientCount += 1;
    }
  }

  const meanEdgeMagnitude = gradientCount ? gradientSum / gradientCount : 15;
  const textureComplexityScore = Math.max(
    18,
    Math.min(96, Math.round((meanEdgeMagnitude / 42) * 100))
  );

  return {
    width: meta.width || null,
    height: meta.height || null,
    format: meta.format || 'jpeg',
    megapixels:
      meta.width && meta.height ? Number(((meta.width * meta.height) / 1_000_000).toFixed(2)) : null,
    avgRgb,
    meanSaturation,
    dominantSwatches,
    hist,
    meanEdgeMagnitude: Number(meanEdgeMagnitude.toFixed(1)),
    textureComplexityScore,
  };
}

const referenceSigCache = new Map();

async function getReferenceSignature(craft) {
  if (referenceSigCache.has(craft.id)) {
    return referenceSigCache.get(craft.id);
  }
  const rel = craft.imageUrl || craft.heroImage || '';
  if (!rel.startsWith('/')) {
    referenceSigCache.set(craft.id, null);
    return null;
  }
  const cleanRel = rel.replace(/^\//, '');
  const candidates = [
    path.join(publicDir, cleanRel),
    path.join(process.cwd(), 'public', cleanRel),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    referenceSigCache.set(craft.id, null);
    return null;
  }
  try {
    const buf = fs.readFileSync(filePath);
    const sig = await extractImageCvSignals(buf);
    referenceSigCache.set(craft.id, sig);
    return sig;
  } catch {
    referenceSigCache.set(craft.id, null);
    return null;
  }
}

export async function pickClosestCraftFromCv(crafts, cvSignals) {
  let bestCraft = crafts[0];
  let bestScore = -Infinity;

  for (const craft of crafts) {
    const refSig = await getReferenceSignature(craft);
    let score = 0;

    if (refSig && Array.isArray(refSig.hist) && Array.isArray(cvSignals.hist)) {
      // Histogram intersection (0..1) + RGB proximity + saturation + edge similarity
      let histOverlap = 0;
      for (let i = 0; i < 27; i++) {
        histOverlap += Math.min(cvSignals.hist[i], refSig.hist[i]);
      }
      const rgbDist = Math.sqrt(
        cvSignals.avgRgb.reduce((s, v, i) => s + (v - refSig.avgRgb[i]) ** 2, 0)
      );
      const rgbSim = 1 - rgbDist / 441.7;
      const satSim = 1 - Math.min(1, Math.abs(cvSignals.meanSaturation - refSig.meanSaturation) / 100);
      const edgeSim = 1 - Math.min(1, Math.abs(cvSignals.meanEdgeMagnitude - refSig.meanEdgeMagnitude) / 50);

      score = histOverlap * 48 + rgbSim * 24 + satSim * 14 + edgeSim * 14;
    } else {
      const bench = getCraftBenchmark(craft);
      const dist = Math.sqrt(
        cvSignals.avgRgb.reduce((sum, val, idx) => sum + (val - bench.paletteRgb[idx]) ** 2, 0)
      );
      const colorScore = 100 - (dist / 441.7) * 100;
      const [minEdge, maxEdge] = bench.expectedEdgeRange;
      const midEdge = (minEdge + maxEdge) / 2;
      const edgeScore = 100 - Math.min(80, Math.abs(cvSignals.meanEdgeMagnitude - midEdge) * 2.2);
      score = colorScore * 0.65 + edgeScore * 0.35;
    }

    if (score > bestScore) {
      bestScore = score;
      bestCraft = craft;
    }
  }

  return bestCraft;
}
