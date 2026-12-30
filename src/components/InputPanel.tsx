import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, RotateCcw } from 'lucide-react';
import { useStore } from '../store/useStore';
import { SectionGeometry } from './SectionGeometry';
import { MaterialProperties } from './MaterialProperties';
import { NumberField, SectionCard, Toggle } from './ui';

export const InputPanel: React.FC = () => {
  const input = useStore((s) => s.input);
  const result = useStore((s) => s.result);
  const setField = useStore((s) => s.setField);
  const resetInput = useStore((s) => s.resetInput);
  const errorFields = new Set(result?.issues.filter((i) => i.severity === 'error').map((i) => i.field) ?? []);
  const [strainMode, setStrainMode] = useState<'microstrain' | 'decimal'>('microstrain');
  const err = (k: string) => errorFields.has(k);

  const errors = result?.issues.filter((i) => i.severity === 'error') ?? [];
  const warnings = result?.issues.filter((i) => i.severity === 'warning') ?? [];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Input Parameters</span>
        <button
          type="button"
          onClick={resetInput}
          title="Restore default example geometry & loading"
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      {(errors.length > 0 || warnings.length > 0) && (
        <div className="border-b border-slate-200 px-3 py-2 text-[11px] dark:border-slate-800">
          {errors.slice(0, 4).map((issue, i) => (
            <div key={`e${i}`} className="mb-1 flex items-start gap-1.5 text-red-600 dark:text-red-400">
              <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
              <span><strong>{issue.field}:</strong> {issue.message}</span>
            </div>
          ))}
          {warnings.slice(0, 2).map((issue, i) => (
            <div key={`w${i}`} className="mb-1 flex items-start gap-1.5 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              <span><strong>{issue.field}:</strong> {issue.message}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        <SectionGeometry errorFields={errorFields} />

        <SectionCard title="Applied Loading" subtitle="kN and kN·m; sagging moment is positive (top in compression).">
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Sagging moment" symbol="M+" unit="kN·m" value={input.m_sag} step={50} onChange={(v) => setField('m_sag', v)} error={err('m_sag')} />
            <NumberField label="Hogging moment" symbol="M−" unit="kN·m" value={input.m_hog} step={50} onChange={(v) => setField('m_hog', v)} error={err('m_hog')} tooltip="Enter as a positive magnitude; it reduces the net sagging moment." />
            <NumberField label="Additional moment" symbol="ΔM" unit="kN·m" value={input.m_extra} step={50} onChange={(v) => setField('m_extra', v)} error={err('m_extra')} tooltip="Signed additional externally applied moment (+ sagging, − hogging)." />
            <NumberField label="Axial force" symbol="P" unit="kN" value={input.axial_force} step={10} onChange={(v) => setField('axial_force', v)} error={err('axial_force')} tooltip="Positive = tension, negative = compression." />
          </div>
          <div className="mt-2 rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Net moment = <span className="font-mono font-semibold">{result?.valid ? result.loading.net_moment_knm.toFixed(1) : '—'}</span> kN·m
          </div>
        </SectionCard>

        <SectionCard title="Differential Shrinkage" subtitle="Options A & B convert to the same effective free shrinkage strain.">
          <div className="mb-2 flex gap-1 rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
            {(['microstrain', 'decimal'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setStrainMode(mode)}
                className={`flex-1 rounded px-2 py-1 text-[11px] font-medium transition ${
                  strainMode === mode ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-300' : 'text-slate-500'
                }`}
              >
                {mode === 'microstrain' ? 'A · Microstrain (με)' : 'B · Decimal strain'}
              </button>
            ))}
          </div>
          {strainMode === 'microstrain' ? (
            <NumberField
              label="Free shrinkage strain"
              symbol="εcs"
              unit="με"
              value={input.shrinkage_microstrain}
              step={10}
              onChange={(v) => setField('shrinkage_microstrain', v)}
              error={err('shrinkage_microstrain')}
              tooltip="Positive magnitude of concrete free shrinkage contraction; automatically converted to decimal strain."
            />
          ) : (
            <NumberField
              label="Free shrinkage strain"
              symbol="εcs"
              unit="strain"
              value={Number.isFinite(input.shrinkage_microstrain) ? input.shrinkage_microstrain * 1e-6 : NaN}
              step={0.00005}
              onChange={(v) => setField('shrinkage_microstrain', v * 1e6)}
              error={err('shrinkage_microstrain')}
              tooltip="Decimal strain entered here is converted automatically to microstrain (×10⁶)."
            />
          )}
          <div className="mt-2">
            <NumberField
              label="Degree of restraint"
              symbol="r"
              unit="0–1"
              value={input.degree_of_restraint}
              step={0.05}
              onChange={(v) => setField('degree_of_restraint', v)}
              error={err('degree_of_restraint')}
              tooltip="1.0 = full composite restraint; 0 = no differential shrinkage restraint."
            />
          </div>
        </SectionCard>

        <SectionCard title="Arbitrary Point Coordinates" subtitle="Click the diagram or enter X / Y manually (mm, from web CL and bottom flange soffit).">
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="X coordinate" symbol="x" value={input.point_x} step={10} onChange={(v) => setField('point_x', v)} error={err('point_x')} />
            <NumberField label="Y coordinate" symbol="y" value={input.point_y} step={10} onChange={(v) => setField('point_y', v)} error={err('point_y')} />
          </div>
        </SectionCard>

        <SectionCard title="Load Combination" subtitle="Toggle individual effects ON/OFF for superposition studies.">
          <Toggle label="Applied bending moment" checked={input.include_bending} onChange={(v) => setField('include_bending', v)} />
          <Toggle label="Differential shrinkage" checked={input.include_shrinkage} onChange={(v) => setField('include_shrinkage', v)} />
          <Toggle label="Axial loading" checked={input.include_axial} onChange={(v) => setField('include_axial', v)} />
          <div className="mt-1 border-t border-slate-200 pt-1 dark:border-slate-700">
            <Toggle label="Steel-only bending (non-composite)" checked={input.steel_only_bending} onChange={(v) => setField('steel_only_bending', v)} hint="Use steel-only section for bending stresses; concrete bending stress = 0." />
          </div>
        </SectionCard>

        <MaterialProperties errorFields={errorFields} />
      </div>
    </div>
  );
};
