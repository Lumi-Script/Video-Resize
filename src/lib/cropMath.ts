import type { CropOverride, ExportSettings, VideoFile } from '../types';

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
  } else if (ratio !== 'original') {
    let targetRatio = 1;
    if (ratio === '16:9') targetRatio = 16 / 9;
    if (ratio === '9:16') targetRatio = 9 / 16;
    if (ratio === '4:3') targetRatio = 4 / 3;

    if (originalW / originalH > targetRatio) {
      outH = originalH;
      outW = Math.round(originalH * targetRatio);
    } else {
      outW = originalW;
      outH = Math.round(originalW / targetRatio);
    }
  }

  // Ensure output dimensions are even
  outW = outW - (outW % 2);
  outH = outH - (outH % 2);

  // 2. Base Crop (1x zoom) - largest area of outW:outH that fits in original
  const targetRatio = outW / outH;
  let baseCropW = originalW;
  let baseCropH = Math.round(originalW / targetRatio);
  
  if (baseCropH > originalH) {
    baseCropH = originalH;
    baseCropW = Math.round(originalH * targetRatio);
  }

  // 3. Apply Zoom
  let actualCropW = Math.max(2, Math.round(baseCropW / zoom));
  let actualCropH = Math.max(2, Math.round(baseCropH / zoom));

  // Ensure crop dimensions are even
  actualCropW = actualCropW - (actualCropW % 2);
  actualCropH = actualCropH - (actualCropH % 2);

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
