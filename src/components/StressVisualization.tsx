import React, { useMemo, useState } from 'react';
import {
  Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useStore } from '../store/useStore';
import { fmtSigned } from '../utils/format';

export const StressVisualization: React.FC = () => {
  const result = useStore((s) => s.result);
  const appSettings = useStore((s) => s.appSettings);
  const setAppSetting = useStore((s) => s.setAppSetting);
  const [showComponents, setShowComponents] = useState(false);

  const data = useMemo(() => {
    if (!result) return [];
    return result.profile.map((p) => ({
      y: Number(p.y.toFixed(2)),
      total: Number(p.total.toFixed(4)),
      pos: Number(Math.max(0, p.total).toFixed(4)),
      neg: Number(Math.min(0, p.total).toFixed(4)),
      bending: Number(p.bending.toFixed(4)),
      shrinkage: Number(p.shrinkage.toFixed(4)),
      axial: Number(p.axial.toFixed(4)),
      material: p.material,
    }));
  }, [result]);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
          Stress Distribution (σ vs y)
        </span>
        <label className="flex cursor-pointer items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
          <input type="checkbox" checked={showComponents} onChange={(e) => setShowComponents(e.target.checked)}
            className="h-3 w-3 accent-brand-600" />
          Components
        </label>
      </div>
      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} layout="vertical" margin={{ top: 4, right: 10, left: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="2,3" stroke={appSettings.theme === 'dark' ? '#334155' : '#e2e8f0'} />
            <XAxis
              type="number" domain={['dataMin', 'dataMax']}
              tick={{ fontSize: 9, fill: appSettings.theme === 'dark' ? '#94a3b8' : '#64748b' }}
              label={{ value: 'Stress (MPa)', position: 'insideBottom', offset: -2, fontSize: 9 }}
            />
            <YAxis
              type="number" dataKey="y" reversed domain={['dataMin', 'dataMax']}
              tick={{ fontSize: 9, fill: appSettings.theme === 'dark' ? '#94a3b8' : '#64748b' }}
              width={42}
              tickFormatter={(v: number) => v.toFixed(0)}
              label={{ value: 'y (mm)', angle: -90, position: 'insideLeft', offset: 8, fontSize: 9 }}
            />
            <ReferenceLine x={0} stroke={appSettings.zeroColor} strokeWidth={1.2} />
            {result && <ReferenceLine y={result.composite_section.neutral_axis_y} stroke="#e11d48" strokeDasharray="4,3" />}
            <Tooltip
              contentStyle={{ fontSize: 11, borderRadius: 6, background: appSettings.theme === 'dark' ? '#1e293b' : '#fff' }}
              formatter={(value: unknown, name: unknown) => [fmtSigned(Number(value)), String(name)]}
              labelFormatter={(label: unknown) => `y = ${Number(label).toFixed(1)} mm`}
            />
            <Area type="linear" dataKey="pos" stackId="stress" name="Tension" stroke={appSettings.tensionColor}
              fill={appSettings.tensionColor} fillOpacity={0.35} isAnimationActive={false} />
            <Area type="linear" dataKey="neg" stackId="stress" name="Compression" stroke={appSettings.compressionColor}
              fill={appSettings.compressionColor} fillOpacity={0.35} isAnimationActive={false} />
            {showComponents && (
              <>
                <Line type="linear" dataKey="bending" name="Bending" stroke="#f59e0b" strokeWidth={1.3} dot={false} isAnimationActive={false} />
                <Line type="linear" dataKey="shrinkage" name="Shrinkage" stroke="#8b5cf6" strokeWidth={1.3} strokeDasharray="3,2" dot={false} isAnimationActive={false} />
                <Line type="linear" dataKey="axial" name="Axial" stroke="#06b6d4" strokeWidth={1.1} strokeDasharray="2,2" dot={false} isAnimationActive={false} />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
        <span>Colour scale (configurable in Settings)</span>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1">Comp
            <input type="color" value={appSettings.compressionColor}
              onChange={(e) => setAppSetting('compressionColor', e.target.value)} className="h-4 w-5 cursor-pointer" />
          </label>
          <label className="flex items-center gap-1">Zero
            <input type="color" value={appSettings.zeroColor}
              onChange={(e) => setAppSetting('zeroColor', e.target.value)} className="h-4 w-5 cursor-pointer" />
          </label>
          <label className="flex items-center gap-1">Tens
            <input type="color" value={appSettings.tensionColor}
              onChange={(e) => setAppSetting('tensionColor', e.target.value)} className="h-4 w-5 cursor-pointer" />
          </label>
        </div>
      </div>
    </div>
  );
};
