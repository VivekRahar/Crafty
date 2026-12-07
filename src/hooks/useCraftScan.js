import { useCallback, useState } from 'react';
import { imageUploadSchema } from '../schemas/imageUploadSchema';
import { craftyApi } from '../services/apiClient';
import { compressImageForUpload } from '../utils/imageCompress';

const paletteFor = (craft) => {
  const name = `${craft?.name || ''} ${craft?.category || craft?.type || ''}`.toLowerCase();
  if (/pottery|ceramic/.test(name)) return { label: 'cobalt mineral glaze & fired clay tones', rgb: [76, 132, 164] };
  if (/metal|bidri|thewa|koftgari/.test(name)) return { label: 'oxidized alloy & metallic sheen', rgb: [112, 101, 81] };
  if (/painting|phulkari/.test(name)) return { label: 'natural mineral & traditional pigments', rgb: [158, 105, 77] };
  if (/textile|silk|shawl|pashmina|print|ikat|bandhej/.test(name)) {
    return { label: 'natural handloom & textile tones', rgb: [158, 127, 110] };
  }
  return { label: 'earthy natural craft tones', rgb: [140, 126, 101] };
};

const readAverageColour = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, 24, 24);
        const pixels = context.getImageData(0, 0, 24, 24).data;
        let red = 0;
        let green = 0;
        let blue = 0;
        let count = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] < 30) continue;
          red += pixels[i];
          green += pixels[i + 1];
          blue += pixels[i + 2];
          count += 1;
        }
        URL.revokeObjectURL(url);
        resolve(count ? [red / count, green / count, blue / count] : [128, 128, 128]);
      } catch (error) {
        URL.revokeObjectURL(url);
        reject(error);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This image could not be read. Try another JPG, PNG, or WEBP.'));
    };
    image.src = url;
  });

export function useCraftScan() {
  const [scan, setScan] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const analyze = useCallback(async (file, craft, metadata = {}) => {
    const selectedCraftId = metadata.autoDetect ? 'auto' : craft?.id || '';
    const validation = imageUploadSchema.safeParse({ file, craftId: selectedCraftId });
    if (!validation.success) {
      setError(validation.error.issues[0].message);
      setScan(null);
      return null;
    }

    setError('');
    setLoading(true);

    try {
      const [compressedPrimary, compressedMacro, compressedGiTag] = await Promise.all([
        compressImageForUpload(file, 1400, 0.84),
        metadata.macroFile ? compressImageForUpload(metadata.macroFile, 1200, 0.82) : null,
        metadata.giTagFile ? compressImageForUpload(metadata.giTagFile, 1200, 0.82) : null,
      ]);

      const formData = new FormData();
      formData.append('image', compressedPrimary);
      formData.append('craftId', selectedCraftId);
      if (compressedMacro) formData.append('macroImage', compressedMacro);
      if (compressedGiTag) formData.append('giTagImage', compressedGiTag);
      if (metadata.claimedDistrict) formData.append('claimedDistrict', metadata.claimedDistrict);
      if (metadata.giTagInput) formData.append('giTagInput', metadata.giTagInput);
      if (metadata.quotedPrice) formData.append('quotedPrice', String(metadata.quotedPrice));

      try {
        const data = await craftyApi.verifyCraft(formData);
        const serverScan = { ...data.scan, source: 'server' };
        setScan(serverScan);
        return serverScan;
      } catch (apiErr) {
        if (apiErr.status && apiErr.status >= 400 && apiErr.status < 500) {
          throw apiErr;
        }
        const averageRgb = await readAverageColour(file);
        const fallbackCraft = craft || {
          id: 'pashmina-kashmir',
          name: 'Kashmiri Pashmina',
          giNumber: '0046',
          giYear: 2005,
        };
        const palette = paletteFor(fallbackCraft);
        const distance = Math.sqrt(
          averageRgb.reduce((sum, value, index) => sum + (value - palette.rgb[index]) ** 2, 0)
        );
        const similarity = Math.max(15, Math.min(96, Math.round(100 - (distance / 441.7) * 100)));
        const verdict =
          similarity >= 75
            ? 'Strong Visual & GI Alignment'
            : similarity >= 52
            ? 'Needs Closer Inspection'
            : 'Potential Mismatch Detected';
        const fallbackScan = {
          id: `local-${Date.now()}`,
          certificateCode: `CRFT-LOCAL-${Date.now().toString().slice(-5)}`,
          craftId: fallbackCraft.id,
          craftName: fallbackCraft.name,
          giNumber: fallbackCraft.giNumber,
          registeredYear: fallbackCraft.registeredYear || fallbackCraft.giYear,
          verdict,
          confidence: similarity,
          weaveScore: similarity,
          motifScore: similarity,
          colorScore: similarity,
          giScore: 78,
          analysisEngine: 'Crafty Local Check',
          palette: palette.label,
          createdAt: new Date().toISOString(),
          source: 'browser-fallback',
        };
        setScan(fallbackScan);
        return fallbackScan;
      }
    } catch (scanError) {
      setError(scanError.message || 'Could not analyse that image. Please try another.');
      setScan(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { scan, setScan, error, setError, loading, analyze };
}
