import React from 'react';
import { useStore } from '../store/useStore';
import { conditionBadge, fmt, fmtSigned } from '../utils/format';

export const StressSlider: React.FC = () => {
  const input = useStore((s) => s.input);
  const result = useStore((s) => s.result);
  const setField = useStore((s) => s.setField);
  const sp = result?.slider_point;

  const maxY = result?.geometry.slab_top_y ?? 1200;
  const value = Number.isFinite(input.slider_y) ? input.slider_y : 0;

  return (
    <div className="flex gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/60">
      <div className="flex flex-col items-center gap-1">
        <span className="text-[10px] font-semibold text-slate-500">Top</span>
        <input
          type="range"
          min={0}
          max={maxY}
          step={1}
          value={Math.max(0, Math.min(maxY, value))}
          onChange={(e) => setField('slider_y', Number(e.target.value))}
          aria-label="Section depth stress slider"
          className="h-36 w-4 cursor-pointer accent-purple-600"
          style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
        />
        <span className="text-[10px] font-semibold text-slate-500">Bot</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between text-xs">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">Depth Stress Slider</div>
          <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1">
            <span className="text-slate-500 dark:text-slate-400">Y coordinate</span>
            <span className="text-right font-mono font-semibold">{fmt(value, 1)} mm</span>
            <span className="text-slate-500 dark:text-slate-400">From neutral axis</span>
            <span className="text-right font-mono">{fmtSigned(sp?.distance_from_na, 1)} mm</span>
            <span className="text-slate-500 dark:text-slate-400">Bending</span>
            <span className="text-right font-mono">{fmtSigned(sp?.bending)} MPa</span>
            <span className="text-slate-500 dark:text-slate-400">Shrinkage</span>
            <span className="text-right font-mono">{fmtSigned(sp?.shrinkage)} MPa</span>
            <span className="text-slate-500 dark:text-slate-400">Axial</span>
            <span className="text-right font-mono">{fmtSigned(sp?.axial)} MPa</span>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 dark:border-slate-700">
          <div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">Total stress</div>
            <div className="font-mono text-base font-bold">{fmtSigned(sp?.total)} <span className="text-[10px] font-normal">MPa</span></div>
          </div>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${conditionBadge(sp?.condition ?? 'Zero')}`}>
            {sp?.condition ?? 'Zero'}
          </span>
        </div>
      </div>
    </div>
  );
};
