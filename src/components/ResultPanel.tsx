import React from 'react';
import { useStore } from '../store/useStore';
import { FIBRE_LABELS } from '../types';
import { conditionBadge, fmt, fmtSigned, stressClassName } from '../utils/format';
import { StatTile } from './ui';
import { StressVisualization } from './StressVisualization';
import { StressSlider } from './StressSlider';

export const ResultPanel: React.FC = () => {
  const result = useStore((s) => s.result);
  const appSettings = useStore((s) => s.appSettings);
  const d = appSettings.decimals;

  if (!result || !result.valid) {
    return (
      <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
        Resolve input validation errors to display results.
      </div>
    );
  }

  const sp = result.selected_point;
  const cs = result.composite_section;

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        Numerical Results
      </div>
      <div className="space-y-3 p-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <StatTile label="Composite NA (y)" value={fmt(cs.neutral_axis_y, 1)} unit="mm" accent="text-rose-600 dark:text-rose-400" />
          <StatTile label="Transformed Ixx" value={fmt(cs.ixx / 1e6, 2)} unit="×10⁶ mm⁴" />
          <StatTile label="Max |steel stress|" value={fmt(result.summary.max_abs_steel_stress_mpa, 2)} unit="MPa" />
          <StatTile label="Fy utilization" value={fmt(result.summary.yield_utilization * 100, 1)} unit="%" />
        </div>

        {/* Numerical result window (spec 8.3) */}
        <div className="rounded-lg border border-brand-200 bg-brand-50/40 p-2.5 dark:border-brand-900 dark:bg-brand-950/20">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-brand-800 dark:text-brand-300">Selected Location</span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${conditionBadge(sp.condition)}`}>{sp.condition}</span>
          </div>
          <div className="mb-2 flex items-center justify-between rounded bg-white px-2 py-1 font-mono text-[11px] dark:bg-slate-900">
            <span>(x, y) = ({fmt(sp.x, 1)}, {fmt(sp.y, 1)}) mm</span>
            <span className="capitalize text-slate-500">{sp.material}</span>
          </div>
          <table className="w-full text-[11px]">
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
              {[
                ['Distance from neutral axis', `${fmtSigned(sp.distance_from_na, 1)} mm`],
                ['Stress due to bending', `${fmtSigned(sp.bending, d)} MPa`],
                ['Stress due to shrinkage', `${fmtSigned(sp.shrinkage, d)} MPa`],
                ['Stress due to axial load', `${fmtSigned(sp.axial, d)} MPa`],
              ].map(([label, val]) => (
                <tr key={label}>
                  <td className="py-1 text-slate-600 dark:text-slate-400">{label}</td>
                  <td className="py-1 text-right font-mono font-semibold">{val}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="pt-1.5 text-slate-800 dark:text-slate-100">Total stress</td>
                <td className={`pt-1.5 text-right font-mono text-sm ${stressClassName(sp.total)}`}>{fmtSigned(sp.total, d)} MPa</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Critical fibre stresses */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-700">
          <div className="border-b border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            Critical Fibre Stresses
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[10px]">
              <thead className="bg-slate-100 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                <tr>
                  <th className="px-1.5 py-1 text-left font-semibold">Fibre</th>
                  <th className="px-1 py-1 text-right font-semibold">y</th>
                  <th className="px-1 py-1 text-right font-semibold">Bend</th>
                  <th className="px-1 py-1 text-right font-semibold">Shrink</th>
                  <th className="px-1 py-1 text-right font-semibold">Axial</th>
                  <th className="px-1 py-1 text-right font-semibold">Total</th>
                  <th className="px-1 py-1 text-center font-semibold">T/C</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.fibres.map((f) => (
                  <tr key={f.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-1.5 py-1 text-slate-700 dark:text-slate-200" title={FIBRE_LABELS[f.name]}>
                      {FIBRE_LABELS[f.name] ?? f.name}
                    </td>
                    <td className="px-1 py-1 text-right font-mono">{fmt(f.y, 0)}</td>
                    <td className="px-1 py-1 text-right font-mono">{fmtSigned(f.bending, 2)}</td>
                    <td className="px-1 py-1 text-right font-mono">{fmtSigned(f.shrinkage, 2)}</td>
                    <td className="px-1 py-1 text-right font-mono">{fmtSigned(f.axial, 2)}</td>
                    <td className={`px-1 py-1 text-right font-mono font-semibold ${stressClassName(f.combined)}`}>{fmtSigned(f.combined, 2)}</td>
                    <td className="px-1 py-1 text-center">
                      <span className={`rounded px-1 text-[9px] font-semibold ${conditionBadge(f.condition)}`}>
                        {f.condition === 'Tension' ? 'T' : f.condition === 'Compression' ? 'C' : '0'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-200 px-2 py-1 text-[9px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Stresses in MPa · y in mm · Tension (+) / Compression (−)
          </div>
        </div>

        <StressVisualization />
        <StressSlider />
      </div>
    </div>
  );
};
