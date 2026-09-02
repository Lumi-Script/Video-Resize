import React, { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload } from 'lucide-react';
import { cn } from '../lib/utils';

interface DropzoneProps {
  onDrop: (acceptedFiles: File[]) => void;
}

export function Dropzone({ onDrop }: DropzoneProps) {
  const handleDrop = useCallback((acceptedFiles: File[]) => {
    onDrop(acceptedFiles);
  }, [onDrop]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleDrop,
    accept: {
      'video/*': ['.mp4', '.mov', '.webm', '.avi', '.mkv']
    }
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center text-center transition-all cursor-pointer h-40",
        isDragActive ? "border-indigo-500 bg-indigo-500/10" : "border-neutral-800 bg-neutral-900/30 hover:bg-neutral-800/50 hover:border-neutral-700"
      )}
    >
      <input {...getInputProps()} />
      <Upload className="w-6 h-6 text-neutral-600 mb-3" />
      <p className="text-xs uppercase font-bold tracking-widest text-neutral-500 mb-1">Drag & Drop Videos</p>
      <p className="text-[10px] text-neutral-600">MP4, MOV, WEBM, AVI supported</p>
    </div>
  );
}
