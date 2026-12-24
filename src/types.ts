export interface CropOverride {
  zoom: number;
  offsetX: number;
  offsetY: number;
  startTime?: number;
  endTime?: number;
}

export interface VideoFile {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  status: 'pending' | 'processing' | 'done' | 'error';
  progress: number;
  outputBlob?: Blob;
  outputUrl?: string;
  error?: string;
  dimensions?: { width: number; height: number };
  duration?: number;
  cropOverride?: CropOverride;
}

export type Ratio = '16:9' | '9:16' | '4:3' | '1:1' | '1920x1080' | '1080x1920' | 'original' | 'custom';

export interface ExportSettings {
  ratio: Ratio;
  customWidth?: number;
  customHeight?: number;
  quality: 'high' | 'medium' | 'low';
  crf: number;
  preset: 'ultrafast' | 'superfast' | 'veryfast' | 'faster' | 'fast' | 'medium' | 'slow';
  copyStreams: boolean;
}
