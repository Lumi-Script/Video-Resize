import React from 'react';
import { ExportSettings, Ratio } from '../types';
import { cn } from '../lib/utils';

interface SettingsPanelProps {
  settings: ExportSettings;
  onChange: (settings: ExportSettings) => void;
}

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const ratios: { label: string; value: Ratio; short: string }[] = [
    { label: 'Original', value: 'original', short: 'ORIG' },
    { label: '16:9 Landscape', value: '16:9', short: '16:9' },
    { label: '9:16 Social', value: '9:16', short: '9:16' },
    { label: '4:3 Classic', value: '4:3', short: '4:3' },
    { label: '1:1 Square', value: '1:1', short: '1:1' },
    { label: '1920x1080 (FHD)', value: '1920x1080', short: 'FHD' },
    { label: '1080x1920 (FHD Vertical)', value: '1080x1920', short: 'VERT' },
    { label: 'Custom', value: 'custom', short: 'CUST' },
  ];

  return (
    <div className="p-5 space-y-8">
      <div>
        <h3 className="text-xs font-bold text-neutral-500 uppercase tracking-widest mb-3">Aspect Ratio</h3>
        <div className="grid grid-cols-2 gap-2">
          {ratios.map((r) => {
            const isActive = settings.ratio === r.value;
            return (
              <button 
                key={r.value}
                onClick={() => onChange({ ...settings, ratio: r.value })}
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded border transition-all group",
                  isActive 
                    ? "border-indigo-500 bg-indigo-500/10 text-white" 
                    : "border-neutral-800 hover:border-indigo-500/50 hover:bg-indigo-500/5 text-neutral-400"
                )}
              >
                <span className="text-[10px] font-medium">{r.short}</span>
              </button>
            );
          })}
        </div>

        {settings.ratio === 'custom' && (
          <div className="flex gap-3 mt-4">
            <div className="flex-1">
              <label className="block text-[9px] uppercase font-bold text-neutral-500 mb-1">Width (px)</label>
              <input 
                type="number" 
                value={settings.customWidth || 1920}
                onChange={(e) => onChange({ ...settings, customWidth: parseInt(e.target.value) || 0 })}
                className="w-full bg-[#1A1A1A] border border-neutral-800 text-white rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div className="flex-1">
              <label className="block text-[9px] uppercase font-bold text-neutral-500 mb-1">Height (px)</label>
              <input 
                type="number" 
                value={settings.customHeight || 1080}
                onChange={(e) => onChange({ ...settings, customHeight: parseInt(e.target.value) || 0 })}
                className="w-full bg-[#1A1A1A] border border-neutral-800 text-white rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>
        )}
      </div>

      <div>
        <h3 className="text-xs font-bold text-neutral-500 uppercase tracking-widest mb-3">Output Preset</h3>
        <select 
          value={settings.preset}
          onChange={(e) => onChange({ ...settings, preset: e.target.value as ExportSettings['preset'] })}
          className="w-full bg-[#1A1A1A] border border-neutral-800 text-neutral-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all appearance-none"
        >
          <option value="ultrafast">Ultrafast (Largest File, Fastest)</option>
          <option value="superfast">Superfast</option>
          <option value="veryfast">Veryfast</option>
          <option value="faster">Faster</option>
          <option value="fast">Fast</option>
          <option value="medium">Medium (Balanced)</option>
          <option value="slow">Slow (Smallest File, Slowest)</option>
        </select>
      </div>

      <div>
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-xs font-bold text-neutral-500 uppercase tracking-widest">Compression (CRF)</h3>
          <span className="text-[10px] text-indigo-400 font-mono">Value: {settings.crf}</span>
        </div>
        <div className="space-y-4">
          <input 
            type="range" 
            min="0" 
            max="51" 
            value={settings.crf}
            onChange={(e) => onChange({ ...settings, crf: parseInt(e.target.value) })}
            className="w-full h-1.5 bg-neutral-800 rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-indigo-500 [&::-webkit-slider-thumb]:rounded-full cursor-pointer transition-all"
          />
          <div className="flex justify-between text-[10px] text-neutral-500 font-medium">
            <span>High Quality (0)</span>
            <span>Small Size (51)</span>
          </div>
        </div>
      </div>
      
      <div className="mt-auto border-t border-neutral-800 pt-5 space-y-3">
        <div className="bg-neutral-900 rounded p-3 border border-neutral-800">
          <div className="flex justify-between items-center mb-2">
             <span className="text-[10px] text-neutral-400 uppercase font-bold">FFmpeg Info</span>
             <span className="text-xs font-mono text-white">libx264</span>
          </div>
          <div className="text-[9px] text-neutral-500 italic leading-tight">
             Videos are processed entirely in the browser using WebAssembly.
          </div>
        </div>
      </div>
    </div>
  );
}
