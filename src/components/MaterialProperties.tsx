import React from 'react';
import { CONCRETE_GRADES } from '../types';
import { useStore } from '../store/useStore';
import { NumberField, SectionCard, Toggle } from './ui';

export const MaterialProperties: React.FC<{ errorFields: Set<string> }> = ({ errorFields }) => {
  const input = useStore((s) => s.input);
  const setField = useStore((s) => s.setField);
  const err = (k: string) => errorFields.has(k);

  return (
    <>
      <SectionCard title="Steel Material" subtitle="Linear-elastic steel properties.">
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Young's modulus" symbol="Es" unit="MPa" value={input.es} step={1000} onChange={(v) => setField('es', v)} error={err('es')} />
          <NumberField label="Yield strength" symbol="Fy" unit="MPa" value={input.fy} step={5} onChange={(v) => setField('fy', v)} error={err('fy')} />
          <NumberField label="Poisson's ratio" symbol="ν" unit="" value={input.nu} step={0.01} onChange={(v) => setField('nu', v)} error={err('nu')} />
          <NumberField label="Steel density" symbol="ρs" unit="kg/m³" value={input.steel_density} step={50} onChange={(v) => setField('steel_density', v)} error={err('steel_density')} />
        </div>
      </SectionCard>

      <SectionCard title="Concrete Material" subtitle="Ec defaults to 5000√fck (IS 456); Ec and modular ratio are editable.">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Concrete grade</label>
            <select
              value={input.concrete_grade}
              onChange={(e) => setField('concrete_grade', e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              {Object.keys(CONCRETE_GRADES).map((g) => <option key={g} value={g}>{g}</option>)}
              <option value="custom">Custom</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Young's modulus" symbol="Ec" unit="MPa" value={input.ec} step={100} onChange={(v) => setField('ec', v)} error={err('ec')} tooltip="Short-term elastic modulus of concrete; used for transformed section and shrinkage force." />
            <NumberField label="Concrete density" symbol="ρc" unit="kg/m³" value={input.concrete_density} step={50} onChange={(v) => setField('concrete_density', v)} error={err('concrete_density')} />
          </div>
          <Toggle label="Auto modular ratio n = Es / Ec" checked={input.auto_modular_ratio} onChange={(v) => setField('auto_modular_ratio', v)} />
          <NumberField
            label="Modular ratio"
            symbol="n"
            unit="Es/Ec"
            value={input.modular_ratio}
            step={0.01}
            onChange={(v) => setField('modular_ratio', v)}
            error={err('modular_ratio')}
            disabled={input.auto_modular_ratio}
            tooltip="Ratio of steel to concrete elastic modulus; concrete area is divided by n in the transformed section."
          />
        </div>
      </SectionCard>
    </>
  );
};
