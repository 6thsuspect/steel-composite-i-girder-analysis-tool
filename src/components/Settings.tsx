import React from 'react';
import { Download, Upload } from 'lucide-react';
import { useStore } from '../store/useStore';
import { DEFAULT_APP_SETTINGS, DEFAULT_FIGURE_SETTINGS } from '../types';
import { Toggle } from './ui';
import { useProjectFileActions } from '../utils/projectFile';

export const Settings: React.FC = () => {
  const app = useStore((s) => s.appSettings);
  const setApp = useStore((s) => s.setAppSetting);
  const fs = useStore((s) => s.figureSettings);
  const setFs = useStore((s) => s.setFigureSetting);
  const { msg, fileRef, handleExport, handleImport, pickFile } = useProjectFileActions();

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Settings</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Appearance, stress colour scale, numerical display and calculation conventions.</p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">Appearance</h3>
        <div className="flex items-center justify-between gap-4 py-1.5 text-xs">
          <span className="text-slate-700 dark:text-slate-200">Theme</span>
          <div className="flex gap-1 rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
            {(['light', 'dark'] as const).map((t) => (
              <button key={t} type="button" onClick={() => setApp('theme', t)}
                className={`rounded px-3 py-1 font-medium capitalize ${app.theme === t ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-300' : 'text-slate-500'}`}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <Toggle label="Diagram background grid" checked={app.showGrid} onChange={(v) => setApp('showGrid', v)} />
        <div className="flex items-center justify-between gap-4 py-1.5 text-xs">
          <span className="text-slate-700 dark:text-slate-200">Result decimal places</span>
          <select value={app.decimals} onChange={(e) => setApp('decimals', Number(e.target.value))}
            className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-800">
            {[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">Stress Colour Scale</h3>
        <div className="grid grid-cols-3 gap-3">
          {([
            ['compressionColor', 'Compression (−)'],
            ['zeroColor', 'Zero stress'],
            ['tensionColor', 'Tension (+)'],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex flex-col items-center gap-1.5 rounded border border-slate-200 p-2 text-xs dark:border-slate-700">
              <span>{label}</span>
              <input type="color" value={app[key]} onChange={(e) => setApp(key, e.target.value)}
                className="h-8 w-12 cursor-pointer rounded border border-slate-300" />
              <span className="font-mono text-[10px] text-slate-500">{app[key]}</span>
            </label>
          ))}
        </div>
        <button type="button" onClick={() => Object.entries(DEFAULT_APP_SETTINGS).forEach(([k, v]) => setApp(k as keyof typeof app, v as never))}
          className="mt-3 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800">
          Restore default colours
        </button>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">Figure Defaults</h3>
        <Toggle label="Automatic fit to screen" checked={fs.autoFit} onChange={(v) => setFs('autoFit', v)} />
        <Toggle label="Dimension labels" checked={fs.dimensionLabels} onChange={(v) => setFs('dimensionLabels', v)} />
        <Toggle label="Coordinate axes" checked={fs.coordinateAxes} onChange={(v) => setFs('coordinateAxes', v)} />
        <Toggle label="Neutral axis display" checked={fs.neutralAxis} onChange={(v) => setFs('neutralAxis', v)} />
        <Toggle label="Centroid display" checked={fs.centroids} onChange={(v) => setFs('centroids', v)} />
        <Toggle label="Stress distribution" checked={fs.stressDistribution} onChange={(v) => setFs('stressDistribution', v)} />
        <Toggle label="Tooltips" checked={fs.tooltips} onChange={(v) => setFs('tooltips', v)} />
        <button type="button" onClick={() => Object.entries(DEFAULT_FIGURE_SETTINGS).forEach(([k, v]) => setFs(k as keyof typeof fs, v as never))}
          className="mt-3 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800">
          Restore default figure settings
        </button>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">Project File (JSON)</h3>
        <p className="mb-3 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          Export or import the complete project as a single JSON file — all sectional/material/load inputs,
          shrinkage parameters, display settings and panel layout. The same controls are in the header.
          Imported files are validated and merged over defaults; Ec and the modular ratio are kept coherent.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">
            <Download className="h-3.5 w-3.5" /> Export Project JSON
          </button>
          <button type="button" onClick={pickFile}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
            <Upload className="h-3.5 w-3.5" /> Import Project JSON
          </button>
          {msg && (
            <span className={`text-[11px] font-medium ${msg.kind === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {msg.text}
            </span>
          )}
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImport} />
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">Calculation Conventions &amp; Engine</h3>
        <ul className="list-disc space-y-1 pl-4">
          <li>All structural calculations run in the Rust engine compiled to WebAssembly — no backend server required.</li>
          <li>Units: mm, N, MPa internally; kN and kN·m for applied loads; stresses reported in MPa (N/mm²).</li>
          <li>Sign convention: tension +, compression −, sagging moment + (top in compression), concrete shrinkage strain positive for contraction, axial tension +.</li>
          <li>Coordinates: x = 0 at web centreline, y = 0 at the bottom surface of the bottom flange, y increasing upward.</li>
          <li>Transformed section: concrete area and inertia divided by n = Es/Ec; σ_c = σ_transformed / n.</li>
          <li>Shrinkage: full composite action, reference state stress-free, no creep explicitly modelled, ΣF = 0 and ΣM = 0.</li>
        </ul>
        <div className="mt-3 border-t border-slate-200 pt-2 font-medium dark:border-slate-700">
          Developed by Arvind Singh Rawat · Bridge &amp; Structural Design Engineer
        </div>
      </div>
    </div>
  );
};
