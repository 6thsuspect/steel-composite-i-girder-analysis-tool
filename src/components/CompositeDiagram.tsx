import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair, LayoutGrid, Maximize2, Minimize2, RotateCcw, Settings2, ZoomIn, ZoomOut,
} from 'lucide-react';
import { analyze } from '../engine/wasm';
import { useStore } from '../store/useStore';
import { fmtSigned, stressColor } from '../utils/format';
import type { AnalysisResult, PointResult } from '../types';
import { FigureSettings } from './FigureSettings';

interface Props {
  stressField?: 'combined' | 'shrinkage';
  title?: string;
  heightClass?: string;
}

interface HoverInfo {
  x: number;
  y: number;
  result: PointResult;
}

export const CompositeDiagram: React.FC<Props> = ({
  stressField = 'combined', title = 'Interactive Sectional Diagram', heightClass = 'h-full',
}) => {
  const input = useStore((s) => s.input);
  const rawResult = useStore((s) => s.result);
  const result = rawResult?.valid ? rawResult : null;
  const fs = useStore((s) => s.figureSettings);
  const appSettings = useStore((s) => s.appSettings);
  const setAppSetting = useStore((s) => s.setAppSetting);
  const setInput = useStore((s) => s.setInput);

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 640, h: 600 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number; moved: boolean } | null>(null);
  const hoverTsRef = useRef(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      if (r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const geometryKey = [input.btf, input.ttf, input.hw, input.tw, input.bbf, input.tbf,
    input.beff, input.tc, input.th, input.bh, input.haunch_enabled, input.slab_offset_x, input.slab_gap_y].join(',');
  useEffect(() => {
    if (fs.autoFit) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [geometryKey, fs.autoFit, size.w, size.h]);

  // Non-passive wheel listener so wheel zoom does not scroll the page.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      if (!fs.wheelZoom) return;
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      applyZoom(Math.exp(-e.deltaY * 0.0012), mx, my);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  });

  const bounds = useMemo(() => {
    if (!result) return { xMin: -1200, xMax: 1200, yMin: 0, yMax: 1300 };
    const steelHalf = Math.max(input.btf, input.bbf) / 2;
    const slabHalf = Math.max(input.beff / 2 + Math.abs(input.slab_offset_x), input.bh / 2 + Math.abs(input.slab_offset_x));
    const xMax = Math.max(steelHalf, slabHalf);
    return {
      xMin: -xMax,
      xMax,
      yMin: 0,
      yMax: result.geometry.slab_top_y,
    };
  }, [result, input]);

  // Extra room on right for stress distribution diagram
  const worldW = bounds.xMax - bounds.xMin;
  const worldH = bounds.yMax - bounds.yMin;
  const padding = 68;
  const fitScale = Math.min(
    Math.max(10, (size.w - padding * 2 - worldW * 0.06) / (worldW * 1.28)),
    Math.max(10, (size.h - padding * 2) / (worldH * 1.12)),
  );
  const scale = fitScale * zoom;
  const cx = (bounds.xMin + bounds.xMax) / 2 - worldW * 0.09; // leave room for stress diagram on right
  const cy = (bounds.yMin + bounds.yMax) / 2;

  const toScreenX = useCallback((x: number) => size.w / 2 + scale * (x - cx) + pan.x, [size.w, scale, cx, pan.x]);
  const toScreenY = useCallback((y: number) => size.h / 2 - scale * (y - cy) + pan.y, [size.h, scale, cy, pan.y]);
  const toWorldX = useCallback((sx: number) => (sx - size.w / 2 - pan.x) / scale + cx, [size.w, scale, cx, pan.x]);
  const toWorldY = useCallback((sy: number) => -(sy - size.h / 2 - pan.y) / scale + cy, [size.h, scale, cy, pan.y]);

  const applyZoom = useCallback((factor: number, mx = size.w / 2, my = size.h / 2) => {
    setZoom((z) => {
      // No zoom limits: mouse-wheel scrolling (and the zoom buttons) may zoom
      // in/out any amount. Only non-finite or non-positive results are rejected
      // so the screen transform always stays valid.
      const next = z * factor;
      if (!Number.isFinite(next) || next <= 0) return z;
      const wx = toWorldX(mx);
      const wy = toWorldY(my);
      const nextScale = fitScale * next;
      setPan({
        x: mx - size.w / 2 - nextScale * (wx - cx),
        y: my - size.h / 2 + nextScale * (wy - cy),
      });
      return next;
    });
  }, [size.w, size.h, fitScale, cx, cy, toWorldX, toWorldY]);

  const resetView = () => { setZoom(1); setPan({ x: 0, y: 0 }); };
  const toggleFullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await containerRef.current?.requestFullscreen();
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!fs.pan) return;
    const rect = svgRef.current!.getBoundingClientRect();
    dragRef.current = {
      startX: e.clientX - rect.left,
      startY: e.clientY - rect.top,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = async (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    if (dragRef.current) {
      const dx = mx - dragRef.current.startX;
      const dy = my - dragRef.current.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragRef.current.moved = true;
      if (dragRef.current.moved) {
        setPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy });
        return;
      }
    }
    if (!fs.tooltips || !result) return;
    const now = Date.now();
    if (now - hoverTsRef.current < 45) return;
    hoverTsRef.current = now;
    const x = toWorldX(mx);
    const y = toWorldY(my);
    try {
      const r = await analyze({ ...input, point_x: x, point_y: y });
      if (r.valid) setHover({ x, y, result: r.selected_point });
    } catch { /* ignore transient hover analysis errors */ }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.moved || !result) return;
    const rect = svgRef.current!.getBoundingClientRect();
    const x = Math.round(toWorldX(e.clientX - rect.left) * 10) / 10;
    const y = Math.round(toWorldY(e.clientY - rect.top) * 10) / 10;
    setInput({ ...input, point_x: x, point_y: y });
  };

  const bg = appSettings.theme === 'dark' && fs.backgroundColor.toLowerCase() === '#ffffff'
    ? '#0f172a' : fs.backgroundColor;
  const line = appSettings.theme === 'dark' && fs.lineColor.toLowerCase() === '#1e293b'
    ? '#cbd5e1' : fs.lineColor;
  const maxAbs = useMemo(() => {
    if (!result || result.profile.length === 0) return 1;
    return Math.max(1e-6, ...result.profile.map((p) => Math.abs(stressField === 'shrinkage' ? p.shrinkage : p.total)));
  }, [result, stressField]);

  const stressValue = (p: { total: number; shrinkage: number }) => stressField === 'shrinkage' ? p.shrinkage : p.total;

  // Stress diagram geometry: to the right of the section, zero line at x = diagramAnchor.
  const diagramAnchor = bounds.xMax + Math.max(worldW * 0.1, 120);
  const stressScale = (worldW * 0.28) / maxAbs;

  const renderStressDiagram = () => {
    if (!result || !fs.stressDistribution) return null;
    const pts = result.profile.map((p) => ({
      y: p.y,
      s: stressValue(p),
      sx: toScreenX(diagramAnchor + stressValue(p) * stressScale),
      sy: toScreenY(p.y),
    }));
    const zeroX = toScreenX(diagramAnchor);
    // Build separate closed polygons for tension and compression regions.
    const segments: { sign: number; pts: typeof pts }[] = [];
    let current: { sign: number; pts: typeof pts } | null = null;
    for (const p of pts) {
      const sign = p.s > 1e-6 ? 1 : p.s < -1e-6 ? -1 : 0;
      if (sign === 0) {
        if (current) { segments.push(current); current = null; }
        continue;
      }
      if (!current || current.sign !== sign) {
        if (current) { current.pts.push(p); segments.push(current); }
        current = { sign, pts: [p] };
      } else {
        current.pts.push(p);
      }
    }
    if (current) segments.push(current);
    return (
      <g>
        <line x1={zeroX} y1={toScreenY(bounds.yMax) - 12} x2={zeroX} y2={toScreenY(bounds.yMin) + 12}
          stroke={appSettings.zeroColor} strokeWidth={1} strokeDasharray="3,3" />
        {segments.map((seg, i) => {
          const path = `M ${zeroX} ${seg.pts[0].sy} ` +
            seg.pts.map((p) => `L ${p.sx} ${p.sy}`).join(' ') +
            ` L ${zeroX} ${seg.pts[seg.pts.length - 1].sy} Z`;
          return <path key={i} d={path}
            fill={seg.sign > 0 ? appSettings.tensionColor : appSettings.compressionColor}
            fillOpacity={0.32}
            stroke={seg.sign > 0 ? appSettings.tensionColor : appSettings.compressionColor}
            strokeWidth={1} />;
        })}
        <text x={zeroX} y={toScreenY(bounds.yMax) - 16} fontSize={10} fill={appSettings.zeroColor} textAnchor="middle">0 MPa</text>
        <text x={zeroX + 14} y={toScreenY(bounds.yMax) - 16} fontSize={10} fill={appSettings.tensionColor}>Tension +</text>
        <text x={zeroX - 14} y={toScreenY(bounds.yMax) - 16} fontSize={10} fill={appSettings.compressionColor} textAnchor="end">− Compression</text>
        <text x={zeroX} y={toScreenY(bounds.yMin) + 26} fontSize={10} fill={line} textAnchor="middle" opacity={0.75}>
          Stress (MPa)
        </text>
      </g>
    );
  };

  const rectStressFill = (material: 'steel' | 'concrete', y: number, x: number): string => {
    if (!fs.stressDistribution || !result) return material === 'steel' ? '#cbd5e1' : '#e2e8f0';
    const p = result.profile.reduce((best, cur) => Math.abs(cur.y - y) < Math.abs(best.y - y) ? cur : best, result.profile[0]);
    const value = stressValue(p);
    const color = stressColor(value, maxAbs, appSettings);
    return color;
  };

  const dimLine = (x1: number, y1: number, x2: number, y2: number, label: string, labelX: number, labelY: number) => {
    const fsSize = fs.dimensionTextSize;
    return (
      <g stroke={line} strokeWidth={0.75} fill={line} opacity={0.85}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} />
        <circle cx={x1} cy={y1} r={1.6} />
        <circle cx={x2} cy={y2} r={1.6} />
        <text x={labelX} y={labelY} fontSize={fsSize} textAnchor="middle" stroke="none"
          className="font-mono select-none" fill={line}>{label}</text>
      </g>
    );
  };

  const g = result?.geometry ?? {
    steel_top_y: 0, steel_bottom_y: 0, web_bottom_y: 0, web_top_y: 0,
    haunch_bottom_y: 0, haunch_top_y: 0, haunch_active: false, slab_gap_y: 0,
    slab_bottom_y: 0, slab_top_y: 0, total_depth: 0,
  };
  const sel = result?.selected_point;

  // Engineering grid tied to world (mm) coordinates: it moves with pan/zoom
  // and adapts its spacing (nice 1/2/5 × 10^k mm steps, ~120 px apart) to the
  // current magnification, so it stays sensible at any zoom level.
  const gridContent = (() => {
    if (!appSettings.showGrid || scale <= 0) return null;
    const raw = 120 / scale;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    let step = 10 * mag;
    for (const m of [1, 2, 5, 10]) {
      if (m * mag >= raw) { step = m * mag; break; }
    }
    if (!Number.isFinite(step) || step <= 0) return null;
    const wxA = toWorldX(0); const wxB = toWorldX(size.w);
    const wyA = toWorldY(0); const wyB = toWorldY(size.h);
    const xLo = Math.min(wxA, wxB); const xHi = Math.max(wxA, wxB);
    const yLo = Math.min(wyA, wyB); const yHi = Math.max(wyA, wyB);
    const isMajor = (v: number) => Math.round(v / step) % 5 === 0;
    const lines: React.ReactNode[] = [];
    let count = 0;
    for (let gx = Math.ceil(xLo / step) * step; gx <= xHi && count < 400; gx += step, count++) {
      lines.push(
        <line key={`gx${gx}`} x1={toScreenX(gx)} y1={0} x2={toScreenX(gx)} y2={size.h}
          stroke={line} strokeWidth={isMajor(gx) ? 0.9 : 0.55} opacity={isMajor(gx) ? 0.17 : 0.08} />,
      );
    }
    for (let gy = Math.ceil(yLo / step) * step; gy <= yHi && count < 400; gy += step, count++) {
      lines.push(
        <line key={`gy${gy}`} x1={0} y1={toScreenY(gy)} x2={size.w} y2={toScreenY(gy)}
          stroke={line} strokeWidth={isMajor(gy) ? 0.9 : 0.55} opacity={isMajor(gy) ? 0.17 : 0.08} />,
      );
    }
    return lines;
  })();

  return (
    <div ref={containerRef} className={`relative flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 ${heightClass}`}>
      {/* Toolbar */}
      <div className="z-20 flex items-center justify-between gap-1 border-b border-slate-200 bg-slate-50/95 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800/95">
        <div className="flex min-w-0 items-center gap-1.5">
          <Crosshair className="h-3.5 w-3.5 shrink-0 text-brand-600" />
          <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">{title}</span>
          {result && <span className="hidden rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 sm:inline dark:bg-slate-700 dark:text-slate-300">
            {zoom >= 1 ? `${Math.round(zoom * 100)}%` : `${(zoom * 100).toFixed(1)}%`}
          </span>}
        </div>
        <div className="flex items-center gap-0.5">
          <button type="button" title="Fit Screen" onClick={resetView} className="rounded p-1 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700">
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          {fs.zoomButtons && (
            <>
              <button type="button" title="Zoom In (+)" onClick={() => applyZoom(1.25)} className="rounded p-1 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700">
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button type="button" title="Zoom Out (-)" onClick={() => applyZoom(0.8)} className="rounded p-1 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700">
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button type="button" title="Reset View" onClick={resetView} className="rounded p-1 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title={appSettings.showGrid ? 'Hide Grid' : 'Show Grid'}
            aria-pressed={appSettings.showGrid}
            onClick={() => setAppSetting('showGrid', !appSettings.showGrid)}
            className={`rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-700 ${appSettings.showGrid ? 'text-brand-600' : 'text-slate-400 dark:text-slate-500'}`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button type="button" title="Full Screen" onClick={toggleFullscreen} className="rounded p-1 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700">
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <div className="relative">
            <button type="button" title="Figure Settings" onClick={() => setSettingsOpen(!settingsOpen)}
              className={`rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-700 ${settingsOpen ? 'text-brand-600' : 'text-slate-600 dark:text-slate-300'}`}>
              <Settings2 className="h-3.5 w-3.5" />
            </button>
            {settingsOpen && <FigureSettings onClose={() => setSettingsOpen(false)} />}
          </div>
        </div>
      </div>

      {/* SVG viewport */}
      <div className="relative flex-1" style={{ background: bg }}>
        <svg
          ref={svgRef}
          width="100%"
          height="100%"
          className={`select-none ${fs.pan ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <pattern id="steelHatch" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke={line} strokeWidth="0.6" opacity="0.35" />
            </pattern>
            <pattern id="concHatch" patternUnits="userSpaceOnUse" width="10" height="10">
              <circle cx="2" cy="2" r="0.7" fill={line} opacity="0.35" />
              <circle cx="7" cy="7" r="0.7" fill={line} opacity="0.35" />
            </pattern>
          </defs>

          {gridContent}

          {/* Coordinate axes */}
          {fs.coordinateAxes && (
            <g stroke={line} strokeWidth={0.9} opacity={0.65}>
              <line x1={12} y1={toScreenY(0)} x2={size.w - 12} y2={toScreenY(0)} />
              <line x1={toScreenX(0)} y1={size.h - 12} x2={toScreenX(0)} y2={14} />
              <polygon points={`${size.w - 12},${toScreenY(0)} ${size.w - 18},${toScreenY(0) - 3} ${size.w - 18},${toScreenY(0) + 3}`} fill={line} />
              <polygon points={`${toScreenX(0)},14 ${toScreenX(0) - 3},20 ${toScreenX(0) + 3},20`} fill={line} />
              <text x={size.w - 18} y={toScreenY(0) - 6} fontSize={10} fill={line} stroke="none" textAnchor="end">X (mm)</text>
              <text x={toScreenX(0) + 7} y={20} fontSize={10} fill={line} stroke="none">Y (mm)</text>
              <text x={toScreenX(0) - 5} y={toScreenY(0) + 13} fontSize={10} fill={line} stroke="none" textAnchor="end">0,0</text>
            </g>
          )}

          {renderStressDiagram()}

          {/* Concrete and steel material blocks */}
          {result && (
            <g>
              {g.haunch_active && (
                <rect
                  x={toScreenX(input.slab_offset_x - input.bh / 2)}
                  y={toScreenY(g.haunch_top_y)}
                  width={input.bh * scale}
                  height={(g.haunch_top_y - g.haunch_bottom_y) * scale}
                  fill={rectStressFill('concrete', (g.haunch_top_y + g.haunch_bottom_y) / 2, input.slab_offset_x)}
                  fillOpacity={fs.stressDistribution ? 0.65 : 1}
                  stroke={line} strokeWidth={1.2}
                />
              )}
              <rect
                x={toScreenX(input.slab_offset_x - input.beff / 2)}
                y={toScreenY(g.slab_top_y)}
                width={input.beff * scale}
                height={input.tc * scale}
                fill={rectStressFill('concrete', (g.slab_top_y + g.slab_bottom_y) / 2, input.slab_offset_x)}
                fillOpacity={fs.stressDistribution ? 0.7 : 1}
                stroke={line} strokeWidth={1.4}
              />
              {fs.stressDistribution && (
                <>
                  <rect x={toScreenX(input.slab_offset_x - input.beff / 2)} y={toScreenY(g.slab_top_y)}
                    width={input.beff * scale} height={input.tc * scale} fill="url(#concHatch)" pointerEvents="none" />
                  {g.haunch_active && (
                    <rect x={toScreenX(input.slab_offset_x - input.bh / 2)} y={toScreenY(g.haunch_top_y)}
                      width={input.bh * scale} height={(g.haunch_top_y - g.haunch_bottom_y) * scale} fill="url(#concHatch)" pointerEvents="none" />
                  )}
                </>
              )}
              {/* Steel: bottom flange, web, top flange */}
              {[
                { x: -input.bbf / 2, y0: 0, y1: input.tbf },
                { x: -input.tw / 2, y0: input.tbf, y1: g.web_top_y },
                { x: -input.btf / 2, y0: g.web_top_y, y1: g.steel_top_y },
              ].map((r, i) => (
                <g key={i}>
                  <rect
                    x={toScreenX(r.x)} y={toScreenY(r.y1)}
                    width={(r.x < 0 ? -2 * r.x : 2 * r.x) * scale}
                    height={(r.y1 - r.y0) * scale}
                    fill={rectStressFill('steel', (r.y0 + r.y1) / 2, 0)}
                    fillOpacity={fs.stressDistribution ? 0.7 : 1}
                    stroke={line} strokeWidth={1.4}
                  />
                  {fs.stressDistribution && (
                    <rect x={toScreenX(r.x)} y={toScreenY(r.y1)}
                      width={(r.x < 0 ? -2 * r.x : 2 * r.x) * scale}
                      height={(r.y1 - r.y0) * scale}
                      fill="url(#steelHatch)" pointerEvents="none" />
                  )}
                </g>
              ))}
            </g>
          )}

          {/* Neutral axis and centroids */}
          {result && fs.neutralAxis && (
            <g>
              <line x1={toScreenX(bounds.xMin) - 24} y1={toScreenY(result.composite_section.neutral_axis_y)}
                x2={toScreenX(bounds.xMax) + 24} y2={toScreenY(result.composite_section.neutral_axis_y)}
                stroke="#e11d48" strokeWidth={1.5} strokeDasharray="8,4" />
              <rect x={toScreenX(bounds.xMin) - 24} y={toScreenY(result.composite_section.neutral_axis_y) - 16}
                width={114} height={14} rx={2} fill="#e11d48" opacity={0.9} />
              <text x={toScreenX(bounds.xMin) - 20} y={toScreenY(result.composite_section.neutral_axis_y) - 6}
                fontSize={9.5} fill="white" className="font-mono select-none">
                NA y={result.composite_section.neutral_axis_y.toFixed(1)}
              </text>
            </g>
          )}
          {result && fs.centroids && (
            <g>
              {/* Steel-only centroid */}
              <line x1={toScreenX(-Math.max(input.btf, input.bbf) / 2) - 16}
                y1={toScreenY(result.steel_section.centroid_y)}
                x2={toScreenX(Math.max(input.btf, input.bbf) / 2) + 16}
                y2={toScreenY(result.steel_section.centroid_y)}
                stroke="#0284c7" strokeWidth={1.1} strokeDasharray="4,3" />
              <circle cx={toScreenX(0)} cy={toScreenY(result.steel_section.centroid_y)} r={3.5} fill="#0284c7" />
              <text x={toScreenX(Math.max(input.btf, input.bbf) / 2) + 20}
                y={toScreenY(result.steel_section.centroid_y) + 3} fontSize={9} fill="#0284c7" className="font-mono select-none">
                Steel CG
              </text>
              {/* Concrete centroid */}
              <line x1={toScreenX(input.slab_offset_x - input.beff / 2) - 14}
                y1={toScreenY(result.concrete_section.centroid_y)}
                x2={toScreenX(input.slab_offset_x + input.beff / 2) + 14}
                y2={toScreenY(result.concrete_section.centroid_y)}
                stroke="#16a34a" strokeWidth={1.1} strokeDasharray="4,3" />
              <circle cx={toScreenX(result.concrete_section.centroid_x)} cy={toScreenY(result.concrete_section.centroid_y)} r={3.5} fill="#16a34a" />
              <text x={toScreenX(input.slab_offset_x + input.beff / 2) + 18}
                y={toScreenY(result.concrete_section.centroid_y) + 3} fontSize={9} fill="#16a34a" className="font-mono select-none">
                Concrete CG
              </text>
              {/* Composite centroid marker */}
              <circle cx={toScreenX(result.composite_section.neutral_axis_x)}
                cy={toScreenY(result.composite_section.neutral_axis_y)} r={4.5}
                fill="none" stroke="#e11d48" strokeWidth={2} />
            </g>
          )}

          {/* Slider position marker */}
          {result && (
            <g pointerEvents="none">
              <line x1={toScreenX(bounds.xMin) - 10} y1={toScreenY(input.slider_y)}
                x2={toScreenX(diagramAnchor) + 10} y2={toScreenY(input.slider_y)}
                stroke="#9333ea" strokeWidth={1} strokeDasharray="2,4" opacity={0.85} />
              <circle cx={toScreenX(bounds.xMax) + 6} cy={toScreenY(input.slider_y)} r={4} fill="#9333ea" />
            </g>
          )}

          {/* Dimension lines */}
          {result && fs.dimensionLabels && (
            <g>
              {dimLine(toScreenX(-input.bbf / 2), toScreenY(0) + 20, toScreenX(input.bbf / 2), toScreenY(0) + 20,
                `Bbf ${input.bbf}`, toScreenX(0), toScreenY(0) + 33)}
              {dimLine(toScreenX(-input.btf / 2), toScreenY(g.steel_top_y) - 12, toScreenX(input.btf / 2), toScreenY(g.steel_top_y) - 12,
                `Btf ${input.btf}`, toScreenX(0), toScreenY(g.steel_top_y) - 17)}
              {dimLine(toScreenX(input.slab_offset_x - input.beff / 2), toScreenY(g.slab_top_y) - 22,
                toScreenX(input.slab_offset_x + input.beff / 2), toScreenY(g.slab_top_y) - 22,
                `Beff ${input.beff}`, toScreenX(input.slab_offset_x), toScreenY(g.slab_top_y) - 28)}
              {dimLine(toScreenX(input.bbf / 2) + 18, toScreenY(0), toScreenX(input.bbf / 2) + 18, toScreenY(input.tbf),
                `Tbf ${input.tbf}`, toScreenX(input.bbf / 2) + 52, toScreenY(input.tbf / 2))}
              {dimLine(toScreenX(input.btf / 2) + 18, toScreenY(g.web_top_y), toScreenX(input.btf / 2) + 18, toScreenY(g.steel_top_y),
                `Ttf ${input.ttf}`, toScreenX(input.btf / 2) + 52, toScreenY((g.web_top_y + g.steel_top_y) / 2))}
              {dimLine(toScreenX(input.tw / 2) + 30, toScreenY(input.tbf), toScreenX(input.tw / 2) + 30, toScreenY(g.web_top_y),
                `Hw ${input.hw}`, toScreenX(input.tw / 2) + 60, toScreenY((input.tbf + g.web_top_y) / 2))}
              {dimLine(toScreenX(-input.tw / 2), toScreenY(input.tbf) + 10, toScreenX(input.tw / 2), toScreenY(input.tbf) + 10,
                `Tw ${input.tw}`, toScreenX(0), toScreenY(input.tbf) + 22)}
              {dimLine(toScreenX(input.slab_offset_x + input.beff / 2) + 16, toScreenY(g.slab_bottom_y),
                toScreenX(input.slab_offset_x + input.beff / 2) + 16, toScreenY(g.slab_top_y),
                `Tc ${input.tc}`, toScreenX(input.slab_offset_x + input.beff / 2) + 48, toScreenY((g.slab_bottom_y + g.slab_top_y) / 2))}
              {g.haunch_active && dimLine(toScreenX(input.slab_offset_x + input.bh / 2) + 12, toScreenY(g.haunch_bottom_y),
                toScreenX(input.slab_offset_x + input.bh / 2) + 12, toScreenY(g.haunch_top_y),
                `Th ${input.th}`, toScreenX(input.slab_offset_x + input.bh / 2) + 38, toScreenY((g.haunch_bottom_y + g.haunch_top_y) / 2))}
            </g>
          )}

          {/* Selected point */}
          {sel && (
            <g pointerEvents="none">
              <line x1={toScreenX(sel.x) - 9} y1={toScreenY(sel.y)} x2={toScreenX(sel.x) + 9} y2={toScreenY(sel.y)}
                stroke="#7c3aed" strokeWidth={1.5} />
              <line x1={toScreenX(sel.x)} y1={toScreenY(sel.y) - 9} x2={toScreenX(sel.x)} y2={toScreenY(sel.y) + 9}
                stroke="#7c3aed" strokeWidth={1.5} />
              <circle cx={toScreenX(sel.x)} cy={toScreenY(sel.y)} r={5}
                fill="#7c3aed" stroke="white" strokeWidth={1.5} />
              <g transform={`translate(${Math.min(size.w - 165, toScreenX(sel.x) + 12)}, ${Math.max(8, toScreenY(sel.y) - 42)})`}>
                <rect width={155} height={36} rx={4} fill="#1e1b4b" opacity={0.92} />
                <text x={6} y={14} fontSize={9.5} fill="#e9d5ff" className="font-mono">
                  ({sel.x.toFixed(1)}, {sel.y.toFixed(1)}) mm
                </text>
                <text x={6} y={28} fontSize={10} fill="white" className="font-mono">
                  σ = {fmtSigned(stressField === 'shrinkage' ? sel.shrinkage : sel.total, 2)} MPa
                </text>
              </g>
            </g>
          )}
        </svg>

        {/* Hover tooltip */}
        {hover && fs.tooltips && (
          <div className="pointer-events-none absolute bottom-2 left-2 rounded border border-slate-300 bg-white/95 px-2 py-1 text-[10px] shadow dark:border-slate-600 dark:bg-slate-800/95">
            <span className="font-mono text-slate-600 dark:text-slate-300">
              x={hover.x.toFixed(1)}, y={hover.y.toFixed(1)} mm · {hover.result.material}
            </span>
            {hover.result.in_section && (
              <span className="ml-2 font-mono font-semibold" style={{ color: hover.result.total >= 0 ? appSettings.tensionColor : appSettings.compressionColor }}>
                σ={fmtSigned(stressField === 'shrinkage' ? hover.result.shrinkage : hover.result.total, 2)} MPa
              </span>
            )}
          </div>
        )}

        {/* Sign convention legend */}
        <div className="pointer-events-none absolute right-2 top-2 flex items-center gap-2 rounded bg-white/85 px-2 py-1 text-[10px] text-slate-600 shadow-sm dark:bg-slate-800/85 dark:text-slate-300">
          <span className="inline-flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm" style={{ background: appSettings.tensionColor }} /> Tension (+)</span>
          <span className="inline-flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm" style={{ background: appSettings.compressionColor }} /> Compression (−)</span>
        </div>
      </div>
    </div>
  );
};
