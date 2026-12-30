import React from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useStore } from '../store/useStore';
import { FIBRE_LABELS } from '../types';
import { exportExcel, exportPdf, printReport } from '../utils/export';
import { fmt, fmtSigned } from '../utils/format';

const Section: React.FC<{ n: string; title: string; children: React.ReactNode }> = ({ n, title, children }) => (
  <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
    <h3 className="mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold uppercase tracking-wide text-brand-700 dark:border-slate-700 dark:text-brand-300">
      {n}. {title}
    </h3>
    {children}
  </section>
);

const Eq: React.FC<{ formula: string; substitution: string; result: string }> = ({ formula, substitution, result }) => (
  <div className="my-1.5 rounded bg-slate-50 px-3 py-2 font-mono text-[11px] dark:bg-slate-800/60">
    <div className="font-semibold text-slate-800 dark:text-slate-100">{formula}</div>
    <div className="mt-0.5 text-slate-600 dark:text-slate-300">= {substitution}</div>
    <div className="mt-0.5 font-bold text-brand-700 dark:text-brand-300">= {result}</div>
  </div>
);

const KV: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex justify-between gap-4 border-b border-slate-100 py-1 text-xs last:border-0 dark:border-slate-800">
    <span className="text-slate-600 dark:text-slate-300">{label}</span>
    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{value}</span>
  </div>
);

export const CalculationReport: React.FC = () => {
  const input = useStore((s) => s.input);
  const result = useStore((s) => s.result);
  const appSettings = useStore((s) => s.appSettings);

  if (!result || !result.valid) {
    return <div className="p-6 text-sm text-slate-500">Fix input errors to generate the calculation report.</div>;
  }

  const s = result.steel_section;
  const c = result.concrete_section;
  const p = result.composite_section;
  const sh = result.shrinkage;
  const n = p.modular_ratio ?? input.es / input.ec;
  const maxAbs = Math.max(1e-6, ...result.profile.map((q) => Math.abs(q.total)));

  // Mini SVG stress distribution diagram for the report
  const chartW = 420;
  const chartH = 190;
  const zeroX = chartW * 0.42;
  const yMax = result.geometry.slab_top_y;
  const stressScale = (chartW * 0.5) / maxAbs;
  const toY = (y: number) => 16 + (chartH - 32) * (1 - y / Math.max(1, yMax));
  const pathPoints = result.profile.map((q) => `${zeroX + q.total * stressScale},${toY(q.y)}`).join(' ');

  return (
    <div className="mx-auto max-w-6xl space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900 print:hidden">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Engineering Calculation Report</h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Auto-generated from the Rust/WASM engine · equations, substituted values, units and final results
          </p>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => exportPdf(input, result)}
            className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700">
            <FileText className="h-3.5 w-3.5" /> Export PDF
          </button>
          <button type="button" onClick={() => exportExcel(input, result)}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
            <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
          </button>
          <button type="button" onClick={printReport}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
        </div>
      </div>

      <div className="hidden print:block">
        <h1 className="text-lg font-bold">Steel Composite I-Girder Stress Analysis &amp; Shrinkage Calculator</h1>
        <p className="text-xs">Developed by Arvind Singh Rawat · Elastic transformed-section analysis</p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Section n="1" title="Input Sectional Properties">
          <KV label="Top flange Btf × Ttf" value={`${fmt(input.btf, 1)} × ${fmt(input.ttf, 1)} mm`} />
          <KV label="Web Hw × Tw" value={`${fmt(input.hw, 1)} × ${fmt(input.tw, 1)} mm`} />
          <KV label="Bottom flange Bbf × Tbf" value={`${fmt(input.bbf, 1)} × ${fmt(input.tbf, 1)} mm`} />
          <KV label="Slab Beff × Tc" value={`${fmt(input.beff, 1)} × ${fmt(input.tc, 1)} mm`} />
          <KV label="Haunch Bh × Th" value={input.haunch_enabled ? `${fmt(input.bh, 1)} × ${fmt(input.th, 1)} mm` : 'Disabled'} />
          <KV label="Slab horizontal offset ex" value={`${fmt(input.slab_offset_x, 1)} mm`} />
          <KV label="Slab vertical distance gy" value={`${fmt(input.slab_gap_y, 1)} mm`} />
          <KV label="Total composite depth" value={`${fmt(result.geometry.total_depth, 1)} mm`} />
        </Section>

        <Section n="2" title="Material Properties">
          <KV label="Concrete grade" value={input.concrete_grade} />
          <KV label="Steel modulus Es" value={`${fmt(input.es, 0)} MPa`} />
          <KV label="Steel yield Fy / Poisson ν" value={`${fmt(input.fy, 0)} MPa / ${fmt(input.nu, 2)}`} />
          <KV label="Concrete modulus Ec" value={`${fmt(input.ec, 0)} MPa`} />
          <KV label="Modular ratio n = Es / Ec" value={fmt(n, 4)} />
          <KV label="Shrinkage strain εcs" value={`${fmt(sh.eps_cs_microstrain, 1)} με = ${fmt(sh.eps_cs_decimal, 8)}`} />
          <KV label="Sign convention" value="Tension +, Compression −, Sagging M +" />
        </Section>

        <Section n="3" title="Applied Loading">
          <KV label="Sagging moment M+" value={`${fmt(input.m_sag, 2)} kN·m`} />
          <KV label="Hogging moment M−" value={`${fmt(input.m_hog, 2)} kN·m`} />
          <KV label="Additional moment ΔM" value={`${fmt(input.m_extra, 2)} kN·m`} />
          <KV label="Net moment M = M+ − M− + ΔM" value={`${fmt(result.loading.net_moment_knm, 2)} kN·m = ${fmt(result.loading.net_moment_nmm / 1e6, 2)}×10⁶ N·mm`} />
          <KV label="Axial force P (+ tension)" value={`${fmt(input.axial_force, 2)} kN`} />
          <KV label="Active effects" value={[input.include_bending && 'Bending', input.include_shrinkage && 'Shrinkage', input.include_axial && 'Axial', input.steel_only_bending && 'Steel-only'].filter(Boolean).join(', ') || 'None'} />
        </Section>

        <Section n="4–5" title="Steel-Only & Transformed Section Calculations">
          <KV label="Steel area As" value={`${fmt(s.area, 1)} mm²`} />
          <KV label="Steel centroid ȳs" value={`${fmt(s.centroid_y, 2)} mm`} />
          <KV label="Steel Ixx / Iyy" value={`${fmt(s.ixx / 1e6, 3)} / ${fmt(s.iyy / 1e6, 3)} ×10⁶ mm⁴`} />
          <KV label="Concrete gross area Ac" value={`${fmt(c.gross_area, 1)} mm²`} />
          <Eq formula="A_c,tr = Ac / n" substitution={`${fmt(c.gross_area, 1)} / ${fmt(n, 4)}`} result={`${fmt(c.transformed_area, 1)} mm²`} />
          <Eq formula="A_tr = As + A_c,tr" substitution={`${fmt(s.area, 1)} + ${fmt(c.transformed_area, 1)}`} result={`${fmt(p.transformed_area, 1)} mm²`} />
        </Section>

        <Section n="6–7" title="Neutral Axis & Second Moment of Area">
          <Eq
            formula="ȳ_NA = Σ[(Aᵢ/nᵢ)·yᵢ] / A_tr"
            substitution={`(${fmt(s.area, 0)}×${fmt(s.centroid_y, 2)} + ${fmt(c.transformed_area, 0)}×${fmt(c.centroid_y, 2)}) / ${fmt(p.transformed_area, 0)}`}
            result={`${fmt(p.neutral_axis_y, 3)} mm`}
          />
          <Eq
            formula="Ixx = Σ[Ixxᵢ/nᵢ + (Aᵢ/nᵢ)(yᵢ − ȳ_NA)²]"
            substitution="steel + haunch + slab (parallel axis)"
            result={`${fmt(p.ixx / 1e6, 3)} ×10⁶ mm⁴`}
          />
          <KV label="Composite Iyy (transformed)" value={`${fmt(p.iyy / 1e6, 3)} ×10⁶ mm⁴`} />
        </Section>

        <Section n="8" title="Section Modulus & Critical Fibre Distances">
          <Eq formula="Z = Ixx / |y − ȳ_NA|" substitution={`Ixx = ${fmt(p.ixx, 0)} mm⁴`}
            result={`Z_conc,top = ${fmt(p.z_top_concrete / 1e3, 2)}×10³ mm³`} />
          <KV label="Z concrete bottom" value={`${fmt(p.z_bottom_concrete / 1e3, 2)} ×10³ mm³`} />
          <KV label="Z steel top / bottom" value={`${fmt(p.z_top_steel / 1e3, 2)} / ${fmt(p.z_bottom_steel / 1e3, 2)} ×10³ mm³`} />
          <KV label="NA → concrete top / bottom" value={`${fmt(p.distance_na_to_concrete_top, 2)} / ${fmt(p.distance_na_to_concrete_bottom, 2)} mm`} />
          <KV label="NA → steel top / bottom" value={`${fmt(p.distance_na_to_steel_top, 2)} / ${fmt(p.distance_na_to_steel_bottom, 2)} mm`} />
        </Section>

        <Section n="9" title="Bending Stress Calculations">
          <Eq formula="σ_s(y) = M·(ȳ_NA − y) / Ixx" substitution={`M = ${fmt(result.loading.net_moment_nmm / 1e6, 2)}×10⁶ N·mm`}
            result="steel stress (MPa)" />
          <Eq formula="σ_c(y) = M·(ȳ_NA − y) / (n·Ixx)" substitution={`n = ${fmt(n, 4)}`}
            result="concrete stress (MPa)" />
          <KV label="Steel top flange bending" value={`${fmtSigned(result.fibres.find((f) => f.name === 'top_surface_of_top_flange')?.bending)} MPa`} />
          <KV label="Steel bottom flange bending" value={`${fmtSigned(result.fibres.find((f) => f.name === 'bottom_surface_of_bottom_flange')?.bending)} MPa`} />
          <KV label="Concrete top bending" value={`${fmtSigned(result.fibres.find((f) => f.name === 'top_surface_of_concrete_slab')?.bending)} MPa`} />
        </Section>

        <Section n="10–11" title="Differential Shrinkage & Stress Components">
          <Eq formula="P = Ec · εcs · Ac" substitution={`${fmt(input.ec, 0)} × ${fmt(sh.eps_cs_decimal, 8)} × ${fmt(sh.concrete_area, 0)}`}
            result={`${fmt(sh.force_kn, 3)} kN`} />
          <Eq formula="M_sh = P · (y_c,tr − ȳ_NA)" substitution={`${fmt(sh.force_kn, 2)} × (${fmt(sh.concrete_transformed_centroid, 2)} − ${fmt(sh.neutral_axis, 2)}) / 1000`}
            result={`${fmt(sh.moment_knm, 3)} kN·m`} />
          <Eq formula="σ_ax,s = −P/A_tr ;  σ_b,s = −M_sh(y−ȳ_NA)/I_tr" substitution={`A_tr = ${fmt(sh.transformed_area, 0)} mm², I_tr = ${fmt(sh.ixx_transformed / 1e6, 3)}×10⁶ mm⁴`}
            result={`σ_ax,s = ${fmtSigned(sh.axial_stress_steel)} MPa`} />
          <KV label="Concrete axial shrinkage stress" value={`${fmtSigned(sh.axial_stress_concrete)} MPa`} />
          <KV label="Effective strain / restraint" value={`${fmt(sh.eps_cs_microstrain, 1)} με / r = ${fmt(sh.degree_of_restraint, 2)}`} />
          <KV label="Curvature κ" value={`${fmt(sh.curvature_per_mm * 1e6, 4)} µrad/mm`} />
        </Section>

        <Section n="13" title="Stress Distribution Diagram">
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full" role="img" aria-label="Combined stress distribution">
            <line x1={zeroX} y1={10} x2={zeroX} y2={chartH - 10} stroke={appSettings.zeroColor} strokeDasharray="3,3" />
            <line x1={10} y1={toY(result.composite_section.neutral_axis_y)} x2={chartW - 10} y2={toY(result.composite_section.neutral_axis_y)}
              stroke="#e11d48" strokeDasharray="6,3" />
            <polyline points={pathPoints} fill="none" stroke={appSettings.tensionColor} strokeWidth={2} />
            <text x={zeroX + 4} y={chartH - 2} fontSize={9} fill={appSettings.zeroColor}>0 MPa</text>
            <text x={zeroX + 4} y={12} fontSize={9} fill={appSettings.tensionColor}>Tension +</text>
            <text x={zeroX - 4} y={12} fontSize={9} fill={appSettings.compressionColor} textAnchor="end">− Compression</text>
            <text x={4} y={chartH - 4} fontSize={9} fill="#64748b">y = 0 (bottom of bottom flange)</text>
            <text x={4} y={14} fontSize={9} fill="#64748b">y = {fmt(yMax, 0)} (slab top)</text>
          </svg>
        </Section>

        <Section n="12 & 14" title="Combined Stress Results & Final Summary">
          <div className="overflow-x-auto">
            <table className="w-full text-[10px]">
              <thead className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="px-1.5 py-1 text-left">Fibre</th>
                  <th className="px-1 py-1 text-right">Bend</th>
                  <th className="px-1 py-1 text-right">Shrink</th>
                  <th className="px-1 py-1 text-right">Axial</th>
                  <th className="px-1 py-1 text-right">Total</th>
                  <th className="px-1 py-1 text-center">T/C</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.fibres.map((f) => (
                  <tr key={f.name}>
                    <td className="px-1.5 py-1">{FIBRE_LABELS[f.name] ?? f.name}</td>
                    <td className="px-1 py-1 text-right font-mono">{fmtSigned(f.bending, 2)}</td>
                    <td className="px-1 py-1 text-right font-mono">{fmtSigned(f.shrinkage, 2)}</td>
                    <td className="px-1 py-1 text-right font-mono">{fmtSigned(f.axial, 2)}</td>
                    <td className="px-1 py-1 text-right font-mono font-bold">{fmtSigned(f.combined, 2)}</td>
                    <td className="px-1 py-1 text-center">{f.condition === 'Tension' ? 'T' : f.condition === 'Compression' ? 'C' : '0'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 rounded bg-brand-50 px-2.5 py-2 text-xs dark:bg-brand-950/30">
            <div>Max |steel stress| = <strong>{fmt(result.summary.max_abs_steel_stress_mpa, 3)} MPa</strong> · Fy utilization = <strong>{fmt(result.summary.yield_utilization * 100, 2)}%</strong></div>
            <div className="mt-0.5">Selected point ({fmt(result.selected_point.x, 1)}, {fmt(result.selected_point.y, 1)}) mm: σ = <strong>{fmtSigned(result.selected_point.total)} MPa</strong> ({result.selected_point.condition})</div>
          </div>
        </Section>
      </div>

      <p className="pb-4 text-center text-[10px] text-slate-400">
        Assumptions: full composite action, linear-elastic materials, strain compatibility, no slip; shrinkage stresses satisfy ΣF = 0 and ΣM = 0.
        Developed by Arvind Singh Rawat.
      </p>
    </div>
  );
};
