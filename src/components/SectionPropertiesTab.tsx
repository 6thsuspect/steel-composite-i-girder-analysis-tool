import React from 'react';
import { useStore } from '../store/useStore';
import { fmt } from '../utils/format';
import { StatTile } from './ui';

const Row: React.FC<{ label: string; steel?: string; composite?: string; unit?: string }> = ({ label, steel, composite, unit }) => (
  <tr className="border-b border-slate-100 last:border-0 dark:border-slate-800">
    <td className="px-3 py-1.5 text-slate-700 dark:text-slate-200">{label}</td>
    <td className="px-3 py-1.5 text-right font-mono text-slate-700 dark:text-slate-300">{steel ?? '—'}</td>
    <td className="px-3 py-1.5 text-right font-mono font-semibold text-brand-700 dark:text-brand-300">{composite ?? '—'}</td>
    {unit && <td className="px-3 py-1.5 text-slate-500 dark:text-slate-400">{unit}</td>}
  </tr>
);

export const SectionPropertiesTab: React.FC = () => {
  const input = useStore((s) => s.input);
  const result = useStore((s) => s.result);
  if (!result || !result.valid) return <div className="p-6 text-sm text-slate-500">Fix input errors to view section properties.</div>;

  const s = result.steel_section;
  const c = result.concrete_section;
  const p = result.composite_section;
  const n = p.modular_ratio ?? input.es / input.ec;

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Section Properties</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Steel-only properties versus transformed composite section (concrete area and inertia divided by n = Es/Ec).
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile label="Modular ratio n" value={fmt(n, 4)} />
        <StatTile label="Steel area As" value={fmt(s.area / 100, 2)} unit="cm²" />
        <StatTile label="Concrete area Ac" value={fmt(c.gross_area / 100, 2)} unit="cm²" />
        <StatTile label="Transformed Ac/n" value={fmt(c.transformed_area / 100, 2)} unit="cm²" accent="text-brand-600 dark:text-brand-400" />
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
        <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          Geometric &amp; Transformed Section Properties
        </div>
        <table className="w-full text-xs">
          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">Property</th>
              <th className="px-3 py-2 text-right font-semibold">Steel-only</th>
              <th className="px-3 py-2 text-right font-semibold">Transformed composite</th>
              <th className="px-3 py-2 text-left font-semibold">Unit</th>
            </tr>
          </thead>
          <tbody>
            <Row label="Area A" steel={fmt(s.area, 1)} composite={fmt(p.transformed_area, 1)} unit="mm²" />
            <Row label="Centroid x̄ (from web CL)" steel={fmt(s.centroid_x, 2)} composite={fmt(p.neutral_axis_x, 2)} unit="mm" />
            <Row label="Centroid ȳ / Neutral axis" steel={fmt(s.centroid_y, 2)} composite={fmt(p.neutral_axis_y, 2)} unit="mm" />
            <Row label="Second moment Ixx" steel={fmt(s.ixx / 1e6, 3)} composite={fmt(p.ixx / 1e6, 3)} unit="×10⁶ mm⁴" />
            <Row label="Second moment Iyy" steel={fmt(s.iyy / 1e6, 3)} composite={fmt(p.iyy / 1e6, 3)} unit="×10⁶ mm⁴" />
            <Row label="Product of inertia Ixy" composite={fmt(p.ixy / 1e6, 3)} unit="×10⁶ mm⁴" />
            <Row label="Section modulus (top steel flange)" steel={fmt(s.z_top / 1e3, 2)} composite={fmt(p.z_top_steel / 1e3, 2)} unit="×10³ mm³" />
            <Row label="Section modulus (bottom steel flange)" steel={fmt(s.z_bot / 1e3, 2)} composite={fmt(p.z_bottom_steel / 1e3, 2)} unit="×10³ mm³" />
            <Row label="Section modulus (concrete top)" composite={fmt(p.z_top_concrete / 1e3, 2)} unit="×10³ mm³" />
            <Row label="Section modulus (concrete bottom)" composite={fmt(p.z_bottom_concrete / 1e3, 2)} unit="×10³ mm³" />
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">Critical Fibre Distances from Composite NA</h3>
          <table className="w-full text-xs">
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {[
                ['Concrete slab top', p.distance_na_to_concrete_top],
                ['Concrete slab bottom', p.distance_na_to_concrete_bottom],
                ['Steel top flange top', p.distance_na_to_steel_top],
                ['Steel bottom flange bottom', p.distance_na_to_steel_bottom],
                ['Steel-only centroid', s.centroid_y - p.neutral_axis_y],
                ['Concrete centroid', c.centroid_y - p.neutral_axis_y],
              ].map(([label, val]) => (
                <tr key={String(label)}>
                  <td className="py-1.5 text-slate-600 dark:text-slate-300">{String(label)}</td>
                  <td className="py-1.5 text-right font-mono font-semibold">{fmt(Number(val), 2)} mm</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">Transformed-Section Equations</h3>
          <div className="space-y-2 font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
            <div>n = Es / Ec = {fmt(input.es, 0)} / {fmt(input.ec, 0)} = <strong>{fmt(n, 4)}</strong></div>
            <div>A_tr = As + (Ac + Ah) / n = {fmt(s.area, 0)} + {fmt(c.gross_area, 0)} / {fmt(n, 4)} = <strong>{fmt(p.transformed_area, 0)} mm²</strong></div>
            <div>ȳ_NA = Σ(Aᵢ/nᵢ · yᵢ) / A_tr = <strong>{fmt(p.neutral_axis_y, 2)} mm</strong></div>
            <div>Ixx = Σ [ Ixxᵢ/nᵢ + (Aᵢ/nᵢ)(yᵢ − ȳ_NA)² ] = <strong>{fmt(p.ixx, 0)} mm⁴</strong></div>
            <div>Z = Ixx / y_max = <strong>{fmt(p.z_bottom_steel / 1e3, 1)} × 10³ mm³</strong> (bottom steel)</div>
          </div>
          <p className="mt-2 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
            All section properties are calculated by the Rust engine for the current geometry and modular ratio.
            Steel-only values exclude the concrete deck and haunch.
          </p>
        </div>
      </div>
    </div>
  );
};
