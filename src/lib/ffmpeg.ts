import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { ExportSettings, CropOverride } from '../types';
import { getCropParams } from './cropMath';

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

export const processVideo = async (
  file: File,
  settings: ExportSettings,
  originalDimensions: { width: number, height: number },
  cropOverride: CropOverride,
  onProgress: (progress: number) => void
): Promise<Blob> => {
  const instance = await getFFmpeg();
  
  const { ratio, crf, preset } = settings;
  const inputName = `input_${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`;
  const outputName = `output_${file.name.replace(/[^a-zA-Z0-9.]/g, '')}.mp4`;
  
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

  instance.on('progress', ({ progress }) => {
    onProgress(progress);
  });

  const filterComplex = `crop=${cropW}:${cropH}:${x}:${y},scale=${outW}:${outH}`;

  const ffmpegArgs: string[] = [];

  if (cropOverride.startTime && cropOverride.startTime > 0) {
    ffmpegArgs.push('-ss', cropOverride.startTime.toString());
  }

  ffmpegArgs.push('-i', inputName);

  if (cropOverride.endTime && cropOverride.endTime > (cropOverride.startTime || 0)) {
    // If we specify -to after -i, it's relative to the original file in some versions, 
    // or we can just specify -to before -i as an input option.
    // Let's use -to as an output option, or -t for duration.
    const duration = cropOverride.endTime - (cropOverride.startTime || 0);
    ffmpegArgs.push('-t', duration.toString());
  }

  ffmpegArgs.push(
    '-vf', filterComplex,
    '-c:v', 'libx264',
    '-preset', preset,
    '-crf', crf.toString(),
    '-c:a', 'aac',
    '-b:a', '128k',
    outputName
  );

  await instance.exec(ffmpegArgs);

  const data = await instance.readFile(outputName);
  
  // cleanup
  await instance.deleteFile(inputName);
  await instance.deleteFile(outputName);
  
  instance.off('progress', () => {}); // Reset listeners just in case

  return new Blob([data], { type: 'video/mp4' });
};