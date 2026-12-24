import type { CropOverride, ExportSettings, VideoFile } from '../types';

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/**
 * Returns the smallest positive even integer pair (stepW, stepH)
 * that satisfies stepW / stepH === ratioW / ratioH exactly.
 */
function getEvenRatioStep(ratioW: number, ratioH: number): { stepW: number; stepH: number } {
  const g = gcd(ratioW, ratioH);
  const rw = Math.round(ratioW) / g;
  const rh = Math.round(ratioH) / g;
  const mult = (rw % 2 !== 0 || rh % 2 !== 0) ? 2 : 1;
  return { stepW: rw * mult, stepH: rh * mult };
}

const PRESET_RATIOS: Record<string, { w: number; h: number }> = {
  '16:9': { w: 16, h: 9 },
  '9:16': { w: 9, h: 16 },
  '4:3': { w: 4, h: 3 },
  '1:1': { w: 1, h: 1 },
  '1920x1080': { w: 16, h: 9 },
  '1080x1920': { w: 9, h: 16 },
};

export function getCropParams(
  originalW: number,
  originalH: number,
  ratio: string,
  customW: number,
  customH: number,
  zoom: number,
  offsetX: number,
  offsetY: number
) {
  const presetRatio = PRESET_RATIOS[ratio];

  // 1. Determine Output Dimensions (outW, outH)
  let outW = originalW;
  let outH = originalH;
  
  if (ratio === '1920x1080') { 
    outW = 1920; outH = 1080; 
  } else if (ratio === '1080x1920') { 
    outW = 1080; outH = 1920; 
  } else if (ratio === 'custom') { 
    outW = customW || originalW; 
    outH = customH || originalH; 
  } else if (presetRatio) {
    const { stepW, stepH } = getEvenRatioStep(presetRatio.w, presetRatio.h);
    const maxScale = Math.min(Math.floor(originalW / stepW), Math.floor(originalH / stepH));
    if (maxScale >= 1) {
      outW = maxScale * stepW;
      outH = maxScale * stepH;
    } else {
      const targetRatio = presetRatio.w / presetRatio.h;
      if (originalW / originalH > targetRatio) {
        outH = originalH;
        outW = Math.round(originalH * targetRatio);
      } else {
        outW = originalW;
        outH = Math.round(originalW / targetRatio);
      }
    }
  }

  // Ensure output dimensions are even and at least 2
  outW = Math.max(2, outW - (outW % 2));
  outH = Math.max(2, outH - (outH % 2));

  // 2. Base Crop (1x zoom) & 3. Apply Zoom
  // Use exact even ratio multiples so cropW:cropH matches the target ratio to the pixel
  const exactStep = presetRatio
    ? getEvenRatioStep(presetRatio.w, presetRatio.h)
    : getEvenRatioStep(outW, outH);

  const maxExactSteps = Math.min(
    Math.floor(originalW / exactStep.stepW),
    Math.floor(originalH / exactStep.stepH)
  );

  let actualCropW: number;
  let actualCropH: number;

  const canUseExactSteps =
    maxExactSteps >= 1 &&
    (Boolean(presetRatio) || zoom === 1 || maxExactSteps >= 10);

  if (canUseExactSteps) {
    const zoomedSteps = Math.max(1, Math.min(maxExactSteps, Math.round(maxExactSteps / zoom)));
    actualCropW = zoomedSteps * exactStep.stepW;
    actualCropH = zoomedSteps * exactStep.stepH;
  } else {
    const targetRatio = outW / outH;
    let baseCropW = originalW;
    let baseCropH = Math.round(originalW / targetRatio);

    if (baseCropH > originalH) {
      baseCropH = originalH;
      baseCropW = Math.round(originalH * targetRatio);
    }

    actualCropW = Math.max(2, Math.round(baseCropW / zoom));
    actualCropH = Math.max(2, Math.round(baseCropH / zoom));

    // Ensure crop dimensions are even and within video boundaries
    actualCropW = Math.min(originalW - (originalW % 2), actualCropW - (actualCropW % 2));
    actualCropH = Math.min(originalH - (originalH % 2), actualCropH - (actualCropH % 2));
    actualCropW = Math.max(2, actualCropW);
    actualCropH = Math.max(2, actualCropH);
  }

  // 4. Apply Offsets and Bounds Checking
  const centerX = (originalW - actualCropW) / 2;
  const centerY = (originalH - actualCropH) / 2;

  let x = centerX + offsetX;
  let y = centerY + offsetY;

  // Clamp to video boundaries
  x = Math.max(0, Math.min(x, originalW - actualCropW));
  y = Math.max(0, Math.min(y, originalH - actualCropH));

  // Ensure coordinates are even
  x = Math.round(x);
  y = Math.round(y);
  x = x - (x % 2);
  y = y - (y % 2);

  return { 
    outW, outH, 
    cropW: actualCropW, cropH: actualCropH, 
    x, y 
  };
}

export function hasSpatialChanges(
  originalW: number,
  originalH: number,
  settings: ExportSettings,
  cropOverride: CropOverride
): boolean {
  if (cropOverride.zoom !== 1) {
    return true;
  }

  if (settings.ratio === 'original') {
    return false;
  }

  const params = getCropParams(
    originalW,
    originalH,
    settings.ratio,
    settings.customWidth || 1920,
    settings.customHeight || 1080,
    cropOverride.zoom,
    cropOverride.offsetX,
    cropOverride.offsetY
  );

  return !(
    params.cropW === originalW &&
    params.cropH === originalH &&
    params.outW === originalW &&
    params.outH === originalH &&
    params.x === 0 &&
    params.y === 0
  );
}

export function hasTimeChanges(
  duration: number | undefined,
  cropOverride: CropOverride
): boolean {
  if (duration === undefined || duration <= 0) {
    return false;
  }

  const start = cropOverride.startTime ?? 0;
  const end = cropOverride.endTime ?? duration;
  if (end <= start) {
    return false;
  }

  const defaultEnd = parseFloat(duration.toFixed(1));
  const maxUnchangedEnd = Math.min(duration, defaultEnd);

  const startChanged = start > 0;
  const endChanged = cropOverride.endTime !== undefined && cropOverride.endTime < maxUnchangedEnd;

  return startChanged || endChanged;
}

export function isTrimOnlyVideo(
  video: Pick<VideoFile, 'dimensions' | 'duration' | 'cropOverride'>,
  settings: ExportSettings
): boolean {
  if (!video.dimensions || video.duration === undefined) {
    return false;
  }

  const crop = video.cropOverride || { zoom: 1, offsetX: 0, offsetY: 0 };

  return (
    !hasSpatialChanges(video.dimensions.width, video.dimensions.height, settings, crop) &&
    hasTimeChanges(video.duration, crop)
  );
}
