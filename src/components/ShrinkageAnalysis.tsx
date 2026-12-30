import React, { useState } from 'react';
import { useStore } from '../store/useStore';
import { FIBRE_LABELS } from '../types';
import { conditionBadge, fmt, fmtSigned, stressClassName } from '../utils/format';
import { CompositeDiagram } from './CompositeDiagram';
import { NumberField, SectionCard, StatTile, Toggle } from './ui';

export const ShrinkageAnalysis: React.FC = () => {
  const input = useStore((s) => s.input);
  const result = useStore((s) => s.result);
  const setField = useStore((s) => s.setField);
  const [strainMode, setStrainMode] = useState<'microstrain' | 'decimal'>('microstrain');
  const errorFields = new Set(result?.issues.filter((i) => i.severity === 'error').map((i) => i.field) ?? []);
  const err = (k: string) => errorFields.has(k);

  if (!result || !result.valid) {
    return <div className="p-6 text-sm text-slate-500">Fix input errors to view shrinkage analysis results.</div>;
  }

  const sh = result.shrinkage;
  const sp = result.selected_point;
  const fibres = result.fibres;

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      {/* Left: dedicated shrinkage inputs */}
      <div className="w-full shrink-0 overflow-y-auto border-b border-slate-200 lg:w-80 lg:border-b-0 lg:border-r dark:border-slate-800">
        <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Shrinkage Input Parameters
        </div>

        <SectionCard title="Steel Girder Properties" subtitle="Shared with the composite girder module.">
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Top flange width" symbol="Btf" value={input.btf} onChange={(v) => setField('btf', v)} error={err('btf')} />
            <NumberField label="Top flange thickness" symbol="Ttf" value={input.ttf} step={0.5} onChange={(v) => setField('ttf', v)} error={err('ttf')} />
            <NumberField label="Web depth" symbol="Hw" value={input.hw} onChange={(v) => setField('hw', v)} error={err('hw')} />
            <NumberField label="Web thickness" symbol="Tw" value={input.tw} step={0.5} onChange={(v) => setField('tw', v)} error={err('tw')} />
            <NumberField label="Bottom flange width" symbol="Bbf" value={input.bbf} onChange={(v) => setField('bbf', v)} error={err('bbf')} />
            <NumberField label="Bottom flange thickness" symbol="Tbf" value={input.tbf} step={0.5} onChange={(v) => setField('tbf', v)} error={err('tbf')} />
            <div className="col-span-2">
              <NumberField label="Steel Young's modulus" symbol="Es" unit="MPa" value={input.es} step={1000} onChange={(v) => setField('es', v)} error={err('es')} />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Concrete Slab Properties">
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Effective slab width" symbol="Beff" value={input.beff} step={10} onChange={(v) => setField('beff', v)} error={err('beff')} />
            <NumberField label="Concrete thickness" symbol="Tc" value={input.tc} step={5} onChange={(v) => setField('tc', v)} error={err('tc')} />
            <NumberField label="Young's modulus" symbol="Ec" unit="MPa" value={input.ec} step={100} onChange={(v) => setField('ec', v)} error={err('ec')} />
            <NumberField label="Modular ratio" symbol="n" unit="Es/Ec" value={result.composite_section.modular_ratio ?? input.es / input.ec} step={0.01}
              onChange={(v) => { setField('auto_modular_ratio', false); setField('modular_ratio', v); }} error={err('modular_ratio')} />
            <NumberField label="Haunch thickness" symbol="Th" value={input.th} step={5} onChange={(v) => setField('th', v)} error={err('th')} />
            <NumberField label="Haunch width" symbol="Bh" value={input.bh} step={10} onChange={(v) => setField('bh', v)} error={err('bh')} />
          </div>
          <div className="mt-1"><Toggle label="Include concrete haunch" checked={input.haunch_enabled} onChange={(v) => setField('haunch_enabled', v)} /></div>
        </SectionCard>

        <SectionCard title="Shrinkage Input" subtitle="Option A (microstrain) and Option B (decimal strain) are equivalent.">
          <div className="mb-2 flex gap-1 rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
            {(['microstrain', 'decimal'] as const).map((mode) => (
              <button key={mode} type="button" onClick={() => setStrainMode(mode)}
                className={`flex-1 rounded px-2 py-1 text-[11px] font-medium transition ${
                  strainMode === mode ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-300' : 'text-slate-500'
                }`}>
                {mode === 'microstrain' ? 'A · με' : 'B · Decimal'}
              </button>
            ))}
          </div>
          {strainMode === 'microstrain' ? (
            <>
              <NumberField label="Concrete shrinkage strain" symbol="εcs" unit="με" value={input.shrinkage_microstrain}
                step={10} onChange={(v) => setField('shrinkage_microstrain', v)} error={err('shrinkage_microstrain')} />
              <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                Decimal strain = <span className="font-mono font-semibold">{fmt(sh.eps_cs_decimal, 8)}</span>
              </div>
            </>
          ) : (
            <>
              <NumberField label="Concrete shrinkage strain" symbol="εcs" unit="strain" value={sh.eps_cs_decimal}
                step={0.00005} onChange={(v) => setField('shrinkage_microstrain', v * 1e6)} error={err('shrinkage_microstrain')} />
              <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                Converted = <span className="font-mono font-semibold">{fmt(sh.eps_cs_microstrain, 1)} με</span>
              </div>
            </>
          )}
          <div className="mt-2">
            <NumberField label="Degree of restraint" symbol="r" unit="0–1" value={input.degree_of_restraint}
              step={0.05} onChange={(v) => setField('degree_of_restraint', v)} error={err('degree_of_restraint')} />
          </div>
        </SectionCard>

        <SectionCard title="Structural Assumptions" defaultOpen={false}>
          <ul className="list-disc space-y-1 pl-4 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
            <li>Full composite action (no steel–concrete slip) from the reference strain state.</li>
            <li>Reference state: steel and concrete stress-free before differential shrinkage develops.</li>
            <li>Steel free shrinkage = 0; concrete free contraction = +εcs (degree of restraint r).</li>
            <li>Plane sections remain plane; linear-elastic steel and concrete; creep not modelled explicitly.</li>
            <li>ΣF = 0 and ΣM = 0 over the transformed section; no external shrinkage loads.</li>
          </ul>
        </SectionCard>
      </div>

      {/* Centre: interactive diagram */}
      <div className="min-h-[420px] flex-1 p-2.5">
        <CompositeDiagram stressField="shrinkage" title="Shrinkage Stress Distribution" />
      </div>

      {/* Right: shrinkage results */}
      <div className="w-full shrink-0 overflow-y-auto border-t border-slate-200 lg:w-[420px] lg:border-l lg:border-t-0 dark:border-slate-800">
        <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Shrinkage Results
        </div>
        <div className="space-y-3 p-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            <StatTile label="Equivalent force P" value={fmt(sh.force_kn, 2)} unit="kN" />
            <StatTile label="Equivalent moment M" value={fmt(sh.moment_knm, 2)} unit="kN·m" />
            <StatTile label="Composite NA" value={fmt(sh.neutral_axis, 2)} unit="mm" accent="text-rose-600 dark:text-rose-400" />
            <StatTile label="Curvature κ" value={fmt(sh.curvature_per_mm * 1e6, 4)} unit="µrad/mm" />
          </div>

          <div className="rounded-lg border border-slate-200 p-2.5 text-[11px] dark:border-slate-700">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">Equilibrium Derivation</div>
            <div className="space-y-1 font-mono text-[10.5px] text-slate-700 dark:text-slate-300">
              <div>P = Ec · εcs · Ac = {fmt(input.ec, 0)} × {fmt(sh.eps_cs_decimal, 8)} × {fmt(sh.concrete_area, 0)} = <strong>{fmt(sh.force_kn, 2)} kN</strong></div>
              <div>M = P · (y_c,tr − y_NA) = {fmt(sh.force_kn, 1)} × {fmt(sh.concrete_transformed_centroid - sh.neutral_axis, 2)} / 1000 = <strong>{fmt(sh.moment_knm, 2)} kN·m</strong></div>
              <div>σ_ax,s = −P / A_tr = <strong>{fmtSigned(sh.axial_stress_steel)} MPa</strong></div>
              <div>σ_ax,c = Ec · εcs · As / A_tr = <strong>{fmtSigned(sh.axial_stress_concrete)} MPa</strong></div>
              <div>σ_b(y) = −M (y − y_NA) / (I_tr · m)</div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="border-b border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Shrinkage Stress Components — Axial / Bending / Combined (MPa)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[10px]">
                <thead className="bg-slate-100 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                  <tr>
                    <th className="px-1.5 py-1 text-left font-semibold">Fibre</th>
                    <th className="px-1 py-1 text-right font-semibold">Axial</th>
                    <th className="px-1 py-1 text-right font-semibold">Bending</th>
                    <th className="px-1 py-1 text-right font-semibold">Combined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {fibres.map((f) => {
                    // Axial shrinkage component is uniform per material; bending = shrinkage - axial.
                    const shAxial = f.material === 'steel' ? sh.axial_stress_steel : sh.axial_stress_concrete;
                    const shBending = f.shrinkage - shAxial;
                    return (
                      <tr key={f.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-1.5 py-1 text-slate-700 dark:text-slate-200" title={FIBRE_LABELS[f.name]}>{FIBRE_LABELS[f.name] ?? f.name}</td>
                        <td className="px-1 py-1 text-right font-mono">{fmtSigned(shAxial, 2)}</td>
                        <td className="px-1 py-1 text-right font-mono">{fmtSigned(shBending, 2)}</td>
                        <td className={`px-1 py-1 text-right font-mono font-semibold ${stressClassName(f.shrinkage)}`}>{fmtSigned(f.shrinkage, 2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-200 px-2 py-1 text-[9px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Shrinkage-only stress components in MPa. Click any point on the diagram to probe.
            </div>
          </div>

          <div className="rounded-lg border border-purple-200 bg-purple-50/50 p-2.5 text-xs dark:border-purple-900 dark:bg-purple-950/20">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wide text-purple-800 dark:text-purple-300">Selected Point Shrinkage Stress</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${conditionBadge(sp.condition)}`}>{sp.condition}</span>
            </div>
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span>({fmt(sp.x, 1)}, {fmt(sp.y, 1)}) mm · {sp.material}</span>
              <strong className={stressClassName(sp.shrinkage)}>{fmtSigned(sp.shrinkage)} MPa</strong>
            </div>
          </div>

          {sh.zero_stress_y_steel !== null && (
            <div className="rounded border border-slate-200 px-2 py-1.5 text-[11px] text-slate-600 dark:border-slate-700 dark:text-slate-300">
              Zero shrinkage stress in steel at y = <span className="font-mono font-semibold">{fmt(sh.zero_stress_y_steel, 2)} mm</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
