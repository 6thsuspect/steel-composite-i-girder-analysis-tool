import React from 'react';
import { useStore } from '../store/useStore';
import { DEFAULT_FIGURE_SETTINGS, type FigureSettings as FS } from '../types';
import { Toggle } from './ui';

const TOGGLES: { key: keyof FS; label: string }[] = [
  { key: 'wheelZoom', label: 'Mouse wheel zoom' },
  { key: 'pan', label: 'Mouse pan' },
  { key: 'zoomButtons', label: 'Zoom buttons' },
  { key: 'autoFit', label: 'Automatic fit to screen' },
  { key: 'dimensionLabels', label: 'Dimension labels' },
  { key: 'coordinateAxes', label: 'Coordinate axes' },
  { key: 'neutralAxis', label: 'Neutral axis display' },
  { key: 'centroids', label: 'Centroid display' },
  { key: 'stressDistribution', label: 'Stress distribution' },
  { key: 'tooltips', label: 'Tooltips' },
];

export const FigureSettings: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const fs = useStore((s) => s.figureSettings);
  const set = useStore((s) => s.setFigureSetting);
  const appSettings = useStore((s) => s.appSettings);
  const setAppSetting = useStore((s) => s.setAppSetting);

  return (
    <div className="absolute right-0 top-8 z-50 w-64 rounded-lg border border-slate-300 bg-white p-3 shadow-xl dark:border-slate-600 dark:bg-slate-800">
      <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-1.5 dark:border-slate-700">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">Figure Settings</span>
        <button
          type="button"
          className="text-[10px] text-brand-600 hover:underline"
          onClick={() => Object.entries(DEFAULT_FIGURE_SETTINGS).forEach(([k, v]) => set(k as keyof FS, v as never))}
        >
          Defaults
        </button>
      </div>
      <div className="max-h-72 overflow-y-auto pr-1">
        <Toggle label="Background grid" checked={appSettings.showGrid} onChange={(v) => setAppSetting('showGrid', v)} />
        {TOGGLES.map((t) => (
          <Toggle key={t.key} label={t.label} checked={Boolean(fs[t.key])} onChange={(v) => set(t.key, v as never)} />
        ))}
      </div>
      <div className="mt-2 space-y-2 border-t border-slate-200 pt-2 dark:border-slate-700">
        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-200">
          <span>Background colour</span>
          <input type="color" value={fs.backgroundColor} onChange={(e) => set('backgroundColor', e.target.value)}
            className="h-6 w-9 cursor-pointer rounded border border-slate-300 bg-transparent" />
        </label>
        <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-200">
          <span>Line colour</span>
          <input type="color" value={fs.lineColor} onChange={(e) => set('lineColor', e.target.value)}
            className="h-6 w-9 cursor-pointer rounded border border-slate-300 bg-transparent" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-700 dark:text-slate-200">
          <span>Dimension text size: {fs.dimensionTextSize} px</span>
          <input type="range" min={8} max={18} step={1} value={fs.dimensionTextSize}
            onChange={(e) => set('dimensionTextSize', Number(e.target.value))} className="w-full accent-brand-600" />
        </label>
      </div>
      <button type="button" onClick={onClose}
        className="mt-3 w-full rounded bg-brand-600 py-1 text-xs font-semibold text-white hover:bg-brand-700">Done</button>
    </div>
  );
};
