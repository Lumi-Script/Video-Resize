import React, { useState, useCallback, useEffect } from 'react';
import { Dropzone } from './components/Dropzone';
import { VideoList } from './components/VideoList';
import { SettingsPanel } from './components/SettingsPanel';
import { VideoFile, ExportSettings, CropOverride } from './types';
import { getFFmpeg, processVideo } from './lib/ffmpeg';
import { Scissors, X } from 'lucide-react';
import { cn } from './lib/utils';

export default function App() {
  const [videos, setVideos] = useState<VideoFile[]>([]);
  const [settings, setSettings] = useState<ExportSettings>({
    ratio: '16:9',
    customWidth: 1080,
    customHeight: 1080,
    quality: 'medium',
    crf: 23,
    preset: 'medium',
    copyStreams: false
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [ffmpegLoaded, setFfmpegLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showDocs, setShowDocs] = useState(false);

  useEffect(() => {
    getFFmpeg()
      .then(() => setFfmpegLoaded(true))
      .catch((e) => setLoadError(e.message));
  }, []);

  const handleDrop = useCallback((acceptedFiles: File[]) => {
    const newVideos: VideoFile[] = acceptedFiles.map(file => ({
      id: Math.random().toString(36).substring(7),
      file,
      name: file.name,
      size: file.size,
      type: file.type,
      status: 'pending',
      progress: 0
    }));
    setVideos(prev => [...prev, ...newVideos]);
  }, []);

  const handleRemove = (id: string) => {
    setVideos(prev => {
      const vid = prev.find(v => v.id === id);
      if (vid?.outputUrl) {
        URL.revokeObjectURL(vid.outputUrl);
      }
      return prev.filter(v => v.id !== id);
    });
  };

  const handleUpdateMetadata = (id: string, metadata: { width: number, height: number, duration: number }) => {
    setVideos(prev => prev.map(v => v.id === id ? { 
      ...v, 
      dimensions: { width: metadata.width, height: metadata.height },
      duration: metadata.duration 
    } : v));
  };

  const handleUpdateCrop = (id: string, cropOverride: CropOverride) => {
    setVideos(prev => prev.map(v => v.id === id ? { ...v, cropOverride } : v));
  };

  const handleProcessAll = async () => {
    if (!ffmpegLoaded) return;
    setIsProcessing(true);

    const pendingVideos = videos.filter(v => v.status === 'pending' || v.status === 'error');

    for (const video of pendingVideos) {
      if (!video.dimensions) continue;

      setVideos(prev => prev.map(v => v.id === video.id ? { ...v, status: 'processing', progress: 0 } : v));

      try {
        const outputBlob = await processVideo(
          video.file, 
          settings, 
          video.dimensions,
          video.cropOverride || { zoom: 1, offsetX: 0, offsetY: 0 },
          (progress) => {
            setVideos(prev => prev.map(v => v.id === video.id ? { ...v, progress } : v));
          },
          video.duration
        );
        
        const outputUrl = URL.createObjectURL(outputBlob);
        
        setVideos(prev => prev.map(v => v.id === video.id ? { 
          ...v, 
          status: 'done', 
          progress: 1,
          outputBlob,
          outputUrl
        } : v));
      } catch (err: any) {
        console.error('Process error:', err);
        setVideos(prev => prev.map(v => v.id === video.id ? { 
          ...v, 
          status: 'error', 
          error: err.message || 'Processing failed'
        } : v));
      }
    }

    setIsProcessing(false);
  };

  const allDone = videos.length > 0 && videos.every(v => v.status === 'done');
  const canProcess = videos.some(v => (v.status === 'pending' || v.status === 'error') && v.dimensions);
  
  // Calculate total progress
  const totalProcessingProgress = videos.length > 0 
    ? videos.reduce((acc, v) => acc + (v.progress || 0), 0) / videos.length 
    : 0;

  return (
    <div className="flex flex-col h-screen w-full bg-[#0A0A0A] text-neutral-200 font-sans overflow-hidden">
      <header className="flex items-center justify-between px-6 py-3 border-b border-neutral-800 bg-[#0F0F0F] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Scissors className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-lg font-bold tracking-tight">VIDEOCROP <span className="text-indigo-500">PRO</span></h1>
        </div>
        <div className="flex items-center gap-6 text-xs font-medium">
          {ffmpegLoaded ? (
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              <span>FFmpeg.wasm Loaded</span>
            </div>
          ) : loadError ? (
            <div className="flex items-center gap-2 text-red-400">
              <span className="w-2 h-2 bg-red-500 rounded-full"></span>
              <span>Error: {loadError}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-neutral-400">
              <div className="w-3 h-3 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
              <span>Loading Engine...</span>
            </div>
          )}
          <div className="h-4 w-[1px] bg-neutral-800"></div>
          <button 
            onClick={() => setShowDocs(true)}
            className="text-neutral-400 hover:text-white transition-colors"
          >
            Documentation
          </button>
        </div>
      </header>

      <main className="flex flex-1 overflow-hidden">
        <section className="flex-1 bg-[#050505] flex flex-col relative overflow-y-auto">
          <div className="p-6 lg:p-8 max-w-4xl mx-auto w-full space-y-8 pb-24">
            <Dropzone onDrop={handleDrop} />
            <VideoList 
              videos={videos} 
              onRemove={handleRemove} 
              onUpdateMetadata={handleUpdateMetadata}
              onUpdateCrop={handleUpdateCrop}
              settings={settings}
            />
          </div>
        </section>

        <aside className="w-72 lg:w-80 border-l border-neutral-800 bg-[#0F0F0F] flex flex-col shrink-0 overflow-y-auto">
          <SettingsPanel settings={settings} onChange={setSettings} videos={videos} />
        </aside>
      </main>

      <footer className="h-16 bg-[#0F0F0F] border-t border-neutral-800 flex items-center justify-between px-6 gap-6 shrink-0 z-10">
        <div className="flex-1 max-w-md">
          {isProcessing ? (
            <>
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-[11px] font-medium text-neutral-400">Processing Batch</span>
                <span className="text-[11px] font-mono text-indigo-400">{Math.round(totalProcessingProgress * 100)}%</span>
              </div>
              <div className="h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)] transition-all duration-300"
                  style={{ width: `${totalProcessingProgress * 100}%` }}
                ></div>
              </div>
            </>
          ) : (
            <div className="text-[11px] font-medium text-neutral-500">
              {videos.length} file(s) in queue • {videos.filter(v => v.status === 'done').length} completed
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-3">
          {isProcessing && (
            <button className="px-4 py-2 text-xs font-bold border border-neutral-800 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded transition-colors">
              CANCEL
            </button>
          )}
          <button
            onClick={handleProcessAll}
            disabled={!canProcess || isProcessing || !ffmpegLoaded}
            className={cn(
              "px-8 py-2 text-xs font-bold rounded shadow-lg transition-all flex items-center gap-2",
              isProcessing ? "bg-neutral-800 text-neutral-500 shadow-none cursor-not-allowed" :
              canProcess && ffmpegLoaded ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-900/20" :
              allDone ? "bg-green-600/20 text-green-500 shadow-none cursor-default" :
              "bg-neutral-800 text-neutral-500 shadow-none cursor-not-allowed"
            )}
          >
            {isProcessing ? (
              <>
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                PROCESSING...
              </>
            ) : allDone ? (
              "ALL DONE"
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                EXPORT ALL
              </>
            )}
          </button>
        </div>
      </footer>

      {/* Documentation Modal */}
      {showDocs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#0F0F0F] border border-neutral-800 rounded-xl shadow-2xl max-w-2xl w-full flex flex-col overflow-hidden max-h-[80vh]">
            <div className="p-4 border-b border-neutral-800 flex items-center justify-between bg-[#141414]">
              <h2 className="text-sm font-bold text-white uppercase tracking-widest">Documentation & Usage</h2>
              <button 
                onClick={() => setShowDocs(false)}
                className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-6 text-neutral-300 text-sm leading-relaxed">
              <section>
                <h3 className="text-indigo-400 font-bold mb-2 tracking-wide uppercase text-xs">How it Works</h3>
                <p>
                  VideoCrop Pro uses <strong>FFmpeg.wasm</strong> to transcode and crop your videos directly in your browser. 
                  This means your files are never uploaded to any server, ensuring total privacy and leveraging your machine's processing power.
                </p>
              </section>
              <section>
                <h3 className="text-indigo-400 font-bold mb-2 tracking-wide uppercase text-xs">Precision Cropping</h3>
                <p className="mb-2">
                  Once a video is loaded, you can adjust the exact crop window using the controls beneath the preview:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-neutral-400 marker:text-indigo-500">
                  <li><strong>Zoom:</strong> Scales the crop window. 2.0x means the window is half the size, effectively zooming in.</li>
                  <li><strong>X & Y Offset:</strong> Shifts the crop window horizontally and vertically. The overlay preview reflects these changes in real-time.</li>
                </ul>
              </section>
              <section>
                <h3 className="text-indigo-400 font-bold mb-2 tracking-wide uppercase text-xs">Export Settings</h3>
                <ul className="list-disc pl-5 space-y-1 text-neutral-400 marker:text-indigo-500">
                  <li><strong>Copy Video &amp; Audio:</strong> Available when only trimming start/end times without cropping, zooming, or resizing. Copies streams directly without re-encoding for instant, lossless exports.</li>
                  <li><strong>CRF (Compression):</strong> Constant Rate Factor determines quality. A lower value (e.g., 18) yields higher quality and larger files. A higher value (e.g., 28) shrinks file size but reduces quality.</li>
                  <li><strong>Preset:</strong> Determines how fast the encoder runs. "Ultrafast" is great for quick previews but produces larger files for the same quality. "Slow" compresses better but takes longer.</li>
                </ul>
              </section>
            </div>
            <div className="p-4 border-t border-neutral-800 bg-[#141414] flex justify-end">
              <button 
                onClick={() => setShowDocs(false)}
                className="px-6 py-2 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold rounded transition-colors"
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
