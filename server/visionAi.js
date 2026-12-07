import { GoogleGenAI } from '@google/genai';

const VISION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    detectedCraftId: { type: 'string' },
    weaveAndTextureScore: { type: 'integer' },
    motifGeometryScore: { type: 'integer' },
    chromaticDyeScore: { type: 'integer' },
    giTagVisible: { type: 'boolean' },
    extractedGiText: { type: 'string' },
    findings: {
      type: 'array',
      items: { type: 'string' },
    },
    redFlags: {
      type: 'array',
      items: { type: 'string' },
    },
    whatCannotBeVerifiedFromPhoto: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'detectedCraftId',
    'weaveAndTextureScore',
    'motifGeometryScore',
    'chromaticDyeScore',
    'giTagVisible',
    'extractedGiText',
    'findings',
    'redFlags',
    'whatCannotBeVerifiedFromPhoto',
  ],
};

export function isGeminiVisionEnabled() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export async function runGeminiVisionAnalysis({
  primaryFile,
  macroFile,
  giTagFile,
  craft,
  allCrafts,
  cvSignals,
  autoDetect,
}) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const client = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });

  const craftListSummary = allCrafts
    .map((c) => `${c.id}: ${c.name} (${c.district}, ${c.state}; GI #${c.giNumber}; ${c.type})`)
    .join('\n');

  const selectedContext = autoDetect
    ? `Identify the closest matching craft ID from this registry list. Look closely at the actual object/material in the photo (e.g., sea shells, pottery, wood carving, metalwork, painting, or textile) and return its exact ID in detectedCraftId:\n${craftListSummary}`
    : `Target ODOP craft: ${craft.name} (ID: ${craft.id}, District: ${craft.district}, State: ${craft.state}, GI #${craft.giNumber}).\nExpected visual features:\n${(craft.keyFeatures || [])
        .map((f) => `- ${f.name}: ${f.expected}`)
        .join('\n')}`;

  const prompt = [
    'You are Crafty, an Indian ODOP & GI handicraft visual analyst.',
    'Inspect the uploaded craft photo(s) carefully and return strictly structured JSON.',
    selectedContext,
    `Measured image signals: average RGB=[${cvSignals.avgRgb.join(',')}], saturation=${cvSignals.meanSaturation}%, edgeDetail=${cvSignals.meanEdgeMagnitude}, resolution=${cvSignals.width}x${cvSignals.height}.`,
    'Rules:',
    '- Base your craft identification and scores strictly on what is actually visible in the image (material, craft technique, motifs, colours).',
    '- If a photo shows a completely different item than the target craft, score motifGeometryScore and weaveAndTextureScore low and note the mismatch in redFlags.',
    '- If a GI tag/hologram image is provided, read any visible GI number into extractedGiText.',
    '- Populate whatCannotBeVerifiedFromPhoto with 2 concise points specific to this material.',
  ].join('\n\n');

  const inputBlocks = [{ type: 'text', text: prompt }];

  if (primaryFile?.buffer) {
    inputBlocks.push({
      type: 'image',
      data: primaryFile.buffer.toString('base64'),
      mime_type: primaryFile.mimetype || 'image/jpeg',
    });
  }
  if (macroFile?.buffer) {
    inputBlocks.push({ type: 'text', text: 'Close-up detail photo:' });
    inputBlocks.push({
      type: 'image',
      data: macroFile.buffer.toString('base64'),
      mime_type: macroFile.mimetype || 'image/jpeg',
    });
  }
  if (giTagFile?.buffer) {
    inputBlocks.push({ type: 'text', text: 'GI tag / label photo:' });
    inputBlocks.push({
      type: 'image',
      data: giTagFile.buffer.toString('base64'),
      mime_type: giTagFile.mimetype || 'image/jpeg',
    });
  }

  // Prefer fast, reliable multimodal models first with fallback
  const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-4-carbon'];
  let lastError = null;

  for (const modelName of modelsToTry) {
    try {
      const interaction = await Promise.race([
        client.interactions.create({
          model: modelName,
          input: inputBlocks,
          response_format: VISION_RESPONSE_SCHEMA,
          response_mime_type: 'application/json',
          store: false,
        }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`${modelName} request timed out`)), 25000)
        ),
      ]);

      if (interaction?.output_text) {
        const parsed = JSON.parse(interaction.output_text);
        return {
          model: modelName,
          ...parsed,
        };
      }
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || '');
      if (!/503|429|404|timed out|overloaded|high demand|unavailable|no longer available/i.test(msg)) {
        throw err;
      }
    }
  }

  if (lastError) throw lastError;
  return null;
}
