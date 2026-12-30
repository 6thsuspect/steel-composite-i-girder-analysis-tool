import React from 'react';
import { useStore } from '../store/useStore';
import { NumberField, SectionCard, Toggle } from './ui';

export const SectionGeometry: React.FC<{ errorFields: Set<string> }> = ({ errorFields }) => {
  const input = useStore((s) => s.input);
  const result = useStore((s) => s.result);
  const setField = useStore((s) => s.setField);
  const err = (k: string) => errorFields.has(k);

  return (
    <>
      <SectionCard title="Steel Girder Geometry" subtitle="Built-up welded I-section; all dimensions in mm.">
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Top flange width" symbol="Btf" value={input.btf} onChange={(v) => setField('btf', v)} error={err('btf')} tooltip="Width of the top steel flange, measured perpendicular to the web." />
          <NumberField label="Top flange thickness" symbol="Ttf" value={input.ttf} step={0.5} onChange={(v) => setField('ttf', v)} error={err('ttf')} />
          <NumberField label="Web depth" symbol="Hw" value={input.hw} onChange={(v) => setField('hw', v)} error={err('hw')} tooltip="Clear depth of web between the inner faces of the flanges." />
          <NumberField label="Web thickness" symbol="Tw" value={input.tw} step={0.5} onChange={(v) => setField('tw', v)} error={err('tw')} />
          <NumberField label="Bottom flange width" symbol="Bbf" value={input.bbf} onChange={(v) => setField('bbf', v)} error={err('bbf')} />
          <NumberField label="Bottom flange thickness" symbol="Tbf" value={input.tbf} step={0.5} onChange={(v) => setField('tbf', v)} error={err('tbf')} />
        </div>
      </SectionCard>

      <SectionCard title="Concrete Slab & Haunch" subtitle="Supports symmetric and asymmetric slab placement via horizontal offset.">
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Effective slab width" symbol="Beff" value={input.beff} step={10} onChange={(v) => setField('beff', v)} error={err('beff')} tooltip="Effective composite width of the concrete deck per girder." />
          <NumberField label="Slab thickness" symbol="Tc" value={input.tc} step={5} onChange={(v) => setField('tc', v)} error={err('tc')} />
          <NumberField label="Slab horizontal offset" symbol="ex" value={input.slab_offset_x} step={10} unit="mm" onChange={(v) => setField('slab_offset_x', v)} error={err('slab_offset_x')} tooltip="Horizontal eccentricity of the slab & haunch centroid from the steel web centreline (+ right)." />
          <NumberField label="Slab vertical distance" symbol="gy" value={input.slab_gap_y} step={5} unit="mm" onChange={(v) => setField('slab_gap_y', v)} error={err('slab_gap_y')} tooltip="User-defined vertical distance from haunch top (or steel top if haunch disabled) to the slab soffit." />
          <div className="col-span-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
            Slab soffit y = <span className="font-mono font-semibold">{result?.valid ? result.geometry.slab_bottom_y.toFixed(0) : (input.haunch_enabled ? input.th : 0) + input.slab_gap_y} mm</span> (from bottom of bottom flange)
          </div>
        </div>
        <div className="mt-2 border-t border-slate-200 pt-1 dark:border-slate-700">
          <Toggle label="Concrete haunch (slab-to-girder fill)" checked={input.haunch_enabled} onChange={(v) => setField('haunch_enabled', v)} />
          {input.haunch_enabled && (
            <div className="mt-1 grid grid-cols-2 gap-2">
              <NumberField label="Haunch thickness" symbol="Th" value={input.th} step={5} onChange={(v) => setField('th', v)} error={err('th')} tooltip="Vertical depth of concrete haunch between top of steel flange and slab soffit." />
              <NumberField label="Haunch width" symbol="Bh" value={input.bh} step={10} onChange={(v) => setField('bh', v)} error={err('bh')} />
            </div>
          )}
        </div>
      </SectionCard>
    </>
  );
};
