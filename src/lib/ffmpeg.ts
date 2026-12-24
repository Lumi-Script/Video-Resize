import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { ExportSettings, CropOverride } from '../types';
import { getCropParams, hasSpatialChanges, hasTimeChanges } from './cropMath';

let ffmpeg: FFmpeg | null = null;

export const getFFmpeg = async (): Promise<FFmpeg> => {
  if (ffmpeg) {
    return ffmpeg;
  }

  ffmpeg = new FFmpeg();
  
  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
  
  ffmpeg.on('log', ({ message }) => {
    console.log('[FFmpeg]', message);
  });

  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });

  return ffmpeg;
};

const COPY_SUPPORTED_EXTS: Record<string, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
};

export const processVideo = async (
  file: File,
  settings: ExportSettings,
  originalDimensions: { width: number, height: number },
  cropOverride: CropOverride,
  onProgress: (progress: number) => void,
  duration?: number
): Promise<Blob> => {
  const instance = await getFFmpeg();
  
  const { ratio, crf, preset } = settings;
  const useStreamCopy =
    settings.copyStreams &&
    !hasSpatialChanges(originalDimensions.width, originalDimensions.height, settings, cropOverride) &&
    hasTimeChanges(duration, cropOverride);

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '');
  const extMatch = safeName.match(/\.([a-zA-Z0-9]+)$/);
  const inputExt = extMatch ? extMatch[1].toLowerCase() : 'mp4';
  const outputExt = useStreamCopy && COPY_SUPPORTED_EXTS[inputExt] ? inputExt : 'mp4';
  const outputMime = useStreamCopy && COPY_SUPPORTED_EXTS[inputExt] ? COPY_SUPPORTED_EXTS[inputExt] : 'video/mp4';

  const inputName = `input_${safeName}`;
  const outputName = `output_${safeName}.${outputExt}`;
  
  await instance.writeFile(inputName, await fetchFile(file));

  const { outW, outH, cropW, cropH, x, y } = getCropParams(
    originalDimensions.width,
    originalDimensions.height,
    ratio,
    settings.customWidth || 1920,
    settings.customHeight || 1080,
    cropOverride.zoom,
    cropOverride.offsetX,
    cropOverride.offsetY
  );

  const handleProgress = ({ progress }: { progress: number }) => {
    onProgress(progress);
  };

  instance.on('progress', handleProgress);

  const ffmpegArgs: string[] = [];

  if (cropOverride.startTime && cropOverride.startTime > 0) {
    ffmpegArgs.push('-ss', cropOverride.startTime.toString());
  }

  ffmpegArgs.push('-i', inputName);

  if (cropOverride.endTime && cropOverride.endTime > (cropOverride.startTime || 0)) {
    const clipDuration = Number((cropOverride.endTime - (cropOverride.startTime || 0)).toFixed(3));
    ffmpegArgs.push('-t', clipDuration.toString());
  }

  if (useStreamCopy) {
    ffmpegArgs.push(
      '-c:v', 'copy',
      '-c:a', 'copy',
      '-avoid_negative_ts', 'make_zero',
      outputName
    );
  } else {
    const filterComplex = `crop=${cropW}:${cropH}:${x}:${y},scale=${outW}:${outH}`;
    ffmpegArgs.push(
      '-vf', filterComplex,
      '-c:v', 'libx264',
      '-preset', preset,
      '-crf', crf.toString(),
      '-c:a', 'aac',
      '-b:a', '128k',
      outputName
    );
  }

  try {
    const exitCode = await instance.exec(ffmpegArgs);
    if (exitCode !== 0) {
      throw new Error(`FFmpeg exited with code ${exitCode}`);
    }

    const data = await instance.readFile(outputName);
    return new Blob([data as BlobPart], { type: outputMime });
  } finally {
    instance.off('progress', handleProgress);
    await instance.deleteFile(inputName).catch(() => {});
    await instance.deleteFile(outputName).catch(() => {});
  }
};