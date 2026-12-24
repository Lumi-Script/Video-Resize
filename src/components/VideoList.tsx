import React, { useRef, useState, useEffect } from 'react';
import { VideoFile, ExportSettings, CropOverride } from '../types';
import { Trash2, Download, Play, Pause, Maximize, Target, Scissors } from 'lucide-react';
import { cn } from '../lib/utils';
import { getCropParams, isTrimOnlyVideo } from '../lib/cropMath';

interface VideoListProps {
  videos: VideoFile[];
  onRemove: (id: string) => void;
  onUpdateMetadata: (id: string, metadata: { width: number, height: number, duration: number }) => void;
  onUpdateCrop: (id: string, crop: CropOverride) => void;
  settings: ExportSettings;
}

export function VideoList({ videos, onRemove, onUpdateMetadata, onUpdateCrop, settings }: VideoListProps) {
  return (
    <div className="space-y-6">
      {videos.map((video) => (
        <VideoItem 
          key={video.id} 
          video={video} 
          onRemove={() => onRemove(video.id)} 
          onUpdateMetadata={(metadata) => onUpdateMetadata(video.id, metadata)}
          onUpdateCrop={(crop) => onUpdateCrop(video.id, crop)}
          settings={settings}
        />
      ))}
      {videos.length === 0 && (
        <div className="text-center py-16 text-neutral-600 font-mono text-[10px] uppercase tracking-widest">
          No files in batch queue.
        </div>
      )}
    </div>
  );
}

function VideoItem({ 
  video, 
  onRemove, 
  onUpdateMetadata, 
  onUpdateCrop, 
  settings 
}: { 
  video: VideoFile, 
  onRemove: () => void, 
  onUpdateMetadata: (metadata: {width: number, height: number, duration: number}) => void,
  onUpdateCrop: (crop: CropOverride) => void,
  settings: ExportSettings
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [url, setUrl] = useState<string>('');

  const crop = video.cropOverride || { zoom: 1, offsetX: 0, offsetY: 0 };

  useEffect(() => {
    const objectUrl = URL.createObjectURL(video.file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [video.file]);

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      onUpdateMetadata({
        width: videoRef.current.videoWidth,
        height: videoRef.current.videoHeight,
        duration: videoRef.current.duration
      });
    }
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const cropParams = video.dimensions ? getCropParams(
    video.dimensions.width,
    video.dimensions.height,
    settings.ratio,
    settings.customWidth || 1920,
    settings.customHeight || 1080,
    crop.zoom,
    crop.offsetX,
    crop.offsetY
  ) : null;

  const isUsingStreamCopy = settings.copyStreams && isTrimOnlyVideo(video, settings);

  const boxStyle = cropParams && video.dimensions ? {
    width: `${(cropParams.cropW / video.dimensions.width) * 100}%`,
    height: `${(cropParams.cropH / video.dimensions.height) * 100}%`,
    left: `${(cropParams.x / video.dimensions.width) * 100}%`,
    top: `${(cropParams.y / video.dimensions.height) * 100}%`,
  } : {};

  return (
    <div className="bg-[#0A0A0A] border border-neutral-800 rounded shadow-2xl overflow-hidden flex flex-col ring-1 ring-neutral-800/50">
      <div className="bg-[#050505] relative w-full h-80 flex items-center justify-center overflow-hidden border-b border-neutral-800 group p-4">
        {video.outputUrl ? (
          <video 
            src={video.outputUrl} 
            className="w-full h-full object-contain" 
            controls
          />
        ) : (
          <div 
            className="relative flex items-center justify-center" 
            style={{ 
              aspectRatio: video.dimensions ? `${video.dimensions.width}/${video.dimensions.height}` : '16/9',
              maxHeight: '100%',
              maxWidth: '100%'
            }}
          >
            {url && (
              <video 
                ref={videoRef}
                src={url} 
                className="w-full h-full object-contain" 
                onLoadedMetadata={handleLoadedMetadata}
                muted
                loop
              />
            )}
            
            {/* Exact Crop Preview Box using Box-Shadow Dimming */}
            {url && video.dimensions && cropParams && (
              <div 
                className="absolute border border-indigo-500/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.65)] pointer-events-none transition-all duration-75" 
                style={boxStyle}
              >
                <div className="absolute top-0 left-0 bg-indigo-500 text-white text-[8px] px-1 py-0.5 font-bold tracking-widest shadow-lg">
                  {isUsingStreamCopy
                    ? `STREAM COPY (${video.dimensions.width}x${video.dimensions.height})`
                    : `CROP (${cropParams.outW}x${cropParams.outH})`}
                </div>
                <div className="absolute inset-0 border border-white/20"></div>
                {/* Rule of thirds grid subtle overlay */}
                <div className="absolute inset-0 flex flex-col justify-evenly">
                  <div className="w-full h-[1px] bg-white/10"></div>
                  <div className="w-full h-[1px] bg-white/10"></div>
                </div>
                <div className="absolute inset-0 flex justify-evenly">
                  <div className="w-[1px] h-full bg-white/10"></div>
                  <div className="w-[1px] h-full bg-white/10"></div>
                </div>
              </div>
            )}
            
            <button 
              onClick={togglePlay}
              className={cn(
                "absolute m-auto w-14 h-14 flex items-center justify-center bg-black/60 hover:bg-indigo-600 transition-colors rounded-full text-white backdrop-blur-md z-10 border border-neutral-700 hover:border-indigo-500 shadow-xl",
                isPlaying ? "opacity-0 group-hover:opacity-100" : "opacity-100"
              )}
            >
              {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-1" />}
            </button>
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#0F0F0F]">
        <div className="flex-1 w-full">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-neutral-200 truncate max-w-[300px]" title={video.name}>
              {video.name}
            </h3>
            <p className="text-[10px] text-neutral-500 uppercase tracking-widest font-mono">
              {(video.size / 1024 / 1024).toFixed(2)} MB 
              {video.dimensions && ` • ${video.dimensions.width}x${video.dimensions.height}`}
            </p>
          </div>
          
          {/* Fine-tune Controls */}
          {!video.outputUrl && video.dimensions && (
            <div className="flex flex-col gap-2 mt-2">
              <div className="flex flex-wrap items-center gap-3 bg-neutral-900/50 p-2.5 rounded border border-neutral-800">
                <div className="flex items-center gap-2 text-neutral-500 w-16">
                  <Target className="w-4 h-4" />
                  <span className="text-[9px] uppercase font-bold tracking-widest">Crop</span>
                </div>
                <div className="h-4 w-[1px] bg-neutral-800"></div>
                
                <div className="flex-1 min-w-[120px] flex items-center gap-2">
                  <label className="text-[9px] uppercase text-neutral-500 font-bold whitespace-nowrap">Zoom <span className="text-indigo-400">{crop.zoom.toFixed(2)}x</span></label>
                  <input 
                    type="range" 
                    min="1" max="5" step="0.05" 
                    value={crop.zoom}
                    onChange={(e) => onUpdateCrop({ ...crop, zoom: parseFloat(e.target.value) })}
                    className="w-full h-1 bg-neutral-800 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:bg-indigo-500 [&::-webkit-slider-thumb]:rounded-full cursor-pointer"
                  />
                </div>
                
                <div className="flex gap-2">
                  <div className="flex items-center gap-1.5 bg-[#1A1A1A] border border-neutral-800 rounded px-2 py-1">
                    <label className="text-[9px] uppercase text-neutral-500 font-bold">X</label>
                    <input 
                      type="number" 
                      value={crop.offsetX}
                      onChange={(e) => onUpdateCrop({ ...crop, offsetX: parseInt(e.target.value) || 0 })}
                      className="w-12 bg-transparent text-white text-xs outline-none font-mono text-right"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 bg-[#1A1A1A] border border-neutral-800 rounded px-2 py-1">
                    <label className="text-[9px] uppercase text-neutral-500 font-bold">Y</label>
                    <input 
                      type="number" 
                      value={crop.offsetY}
                      onChange={(e) => onUpdateCrop({ ...crop, offsetY: parseInt(e.target.value) || 0 })}
                      className="w-12 bg-transparent text-white text-xs outline-none font-mono text-right"
                    />
                  </div>
                </div>
              </div>

              {video.duration !== undefined && (
                <div className="flex flex-wrap items-center gap-3 bg-neutral-900/50 p-2.5 rounded border border-neutral-800">
                  <div className="flex items-center gap-2 text-neutral-500 w-16">
                    <Scissors className="w-4 h-4" />
                    <span className="text-[9px] uppercase font-bold tracking-widest">Trim</span>
                  </div>
                  <div className="h-4 w-[1px] bg-neutral-800"></div>
                  
                  <div className="flex gap-4 items-center">
                    <div className="flex items-center gap-2 bg-[#1A1A1A] border border-neutral-800 rounded px-2 py-1">
                      <label className="text-[9px] uppercase text-neutral-500 font-bold">Start (s)</label>
                      <input 
                        type="number"
                        min="0"
                        max={crop.endTime ?? video.duration}
                        step="0.1"
                        value={crop.startTime ?? 0}
                        onChange={(e) => onUpdateCrop({ ...crop, startTime: Math.max(0, parseFloat(e.target.value) || 0) })}
                        className="w-16 bg-transparent text-white text-xs outline-none font-mono text-right"
                      />
                    </div>
                    <div className="text-neutral-600 text-xs">-</div>
                    <div className="flex items-center gap-2 bg-[#1A1A1A] border border-neutral-800 rounded px-2 py-1">
                      <label className="text-[9px] uppercase text-neutral-500 font-bold">End (s)</label>
                      <input 
                        type="number" 
                        min={crop.startTime ?? 0}
                        max={video.duration}
                        step="0.1"
                        value={crop.endTime ?? parseFloat(video.duration.toFixed(1))}
                        onChange={(e) => onUpdateCrop({ ...crop, endTime: Math.min(video.duration!, parseFloat(e.target.value) || video.duration!) })}
                        className="w-16 bg-transparent text-white text-xs outline-none font-mono text-right"
                      />
                    </div>
                    <div className="text-[10px] text-neutral-500 font-mono ml-2">
                      Total: {video.duration.toFixed(1)}s
                    </div>
                  </div>
                  {isUsingStreamCopy && (
                    <span className="ml-auto text-[9px] font-bold uppercase tracking-widest text-indigo-400 bg-indigo-500/10 border border-indigo-500/30 px-2 py-0.5 rounded">
                      Copy Video &amp; Audio
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        
        <div className="flex flex-col items-end gap-3 w-full sm:w-auto">
          <div className="flex gap-2">
            {video.outputUrl && (
              <a 
                href={video.outputUrl} 
                download={`cropped_${video.name}`}
                className="p-2 text-indigo-400 hover:text-white hover:bg-indigo-500 rounded transition-colors border border-indigo-500/30 hover:border-indigo-500"
                title="Download"
              >
                <Download className="w-4 h-4" />
              </a>
            )}
            <button 
              onClick={onRemove}
              className="p-2 text-neutral-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors border border-transparent hover:border-red-500/30"
              title="Remove"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <div className="w-full flex items-center justify-end">
            {video.status === 'processing' && (
              <div className="w-32 flex items-center gap-3">
                 <div className="h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden">
                   <div 
                     className="bg-indigo-500 h-full transition-all duration-300 shadow-[0_0_8px_rgba(99,102,241,0.5)]"
                     style={{ width: `${video.progress * 100}%` }}
                   />
                 </div>
                 <span className="text-[10px] text-indigo-400 font-mono">{Math.round(video.progress * 100)}%</span>
              </div>
            )}
            {video.status === 'done' && (
              <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20">
                Completed
              </span>
            )}
            {video.status === 'error' && (
              <span className="text-[10px] font-bold uppercase tracking-widest text-red-400 bg-red-500/10 px-2 py-1 rounded border border-red-500/20 truncate max-w-[150px]" title={video.error}>
                Error
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
