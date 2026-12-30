import React, { useCallback, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-react';
import { MainNavigation } from './components/MainNavigation';
import { InputPanel } from './components/InputPanel';
import { CompositeDiagram } from './components/CompositeDiagram';
import { ResultPanel } from './components/ResultPanel';
import { ShrinkageAnalysis } from './components/ShrinkageAnalysis';
import { SectionPropertiesTab } from './components/SectionPropertiesTab';
import { CalculationReport } from './components/CalculationReport';
import { Settings } from './components/Settings';
import { useStore } from './store/useStore';

const DragHandle: React.FC<{ onDrag: (delta: number) => void }> = ({ onDrag }) => {
  const dragging = useRef(false);
  const lastX = useRef(0);

  const onPointerDown = (e: React.PointerEvent) => {
    dragging.current = true;
    lastX.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastX.current;
    lastX.current = e.clientX;
    onDrag(dx);
  };
  const onPointerUp = () => { dragging.current = false; };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      className="flex w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-slate-200 hover:bg-brand-400 dark:bg-slate-800 dark:hover:bg-brand-600"
      title="Drag to resize panel"
    >
      <GripVertical className="h-3 w-3 text-slate-400" />
    </div>
  );
};

const CollapseStrip: React.FC<{ side: 'left' | 'right'; onToggle: () => void }> = ({ side, onToggle }) => (
  <div className="flex w-7 shrink-0 flex-col items-center justify-between border-r border-slate-200 bg-slate-50 py-2 dark:border-slate-800 dark:bg-slate-900">
    <button type="button" onClick={onToggle} title={`Expand ${side} panel`}
      className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800">
      {side === 'left' ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
    </button>
    <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 [writing-mode:vertical-rl]">
      {side === 'left' ? 'Inputs' : 'Results'}
    </span>
    <div />
  </div>
);

export const App: React.FC = () => {
  const activeTab = useStore((s) => s.activeTab);
  const leftWidth = useStore((s) => s.leftWidth);
  const rightWidth = useStore((s) => s.rightWidth);
  const leftCollapsed = useStore((s) => s.leftCollapsed);
  const rightCollapsed = useStore((s) => s.rightCollapsed);
  const setPanelWidth = useStore((s) => s.setPanelWidth);
  const togglePanel = useStore((s) => s.togglePanel);
  const input = useStore((s) => s.input);
  const setField = useStore((s) => s.setField);
  const engineError = useStore((s) => s.engineError);
  const recompute = useStore((s) => s.recompute);
  const theme = useStore((s) => s.appSettings.theme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => { void recompute(); }, [recompute]);

  const onDragLeft = useCallback((dx: number) => setPanelWidth('left', leftWidth + dx), [leftWidth, setPanelWidth]);
  const onDragRight = useCallback((dx: number) => setPanelWidth('right', rightWidth - dx), [rightWidth, setPanelWidth]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 print:h-auto print:overflow-visible">
      <MainNavigation />
      {engineError && (
        <div className="bg-red-100 px-3 py-1 text-xs text-red-800 dark:bg-red-950 dark:text-red-200 print:hidden">
          Calculation engine error: {engineError}. Ensure <code>public/engine.wasm</code> is built with <code>npm run build:wasm</code>.
        </div>
      )}

      <main className="min-h-0 flex-1 overflow-hidden print:overflow-visible">
        {activeTab === 'composite' && (
          <div className="flex h-full min-h-0">
            {leftCollapsed ? (
              <CollapseStrip side="left" onToggle={() => togglePanel('left')} />
            ) : (
              <>
                <div style={{ width: leftWidth }} className="shrink-0 overflow-hidden border-r border-slate-200 dark:border-slate-800">
                  <div className="relative h-full">
                    <InputPanel />
                    <button type="button" onClick={() => togglePanel('left')} title="Collapse input panel"
                      className="absolute right-1.5 top-1.5 z-10 rounded p-0.5 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800">
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <DragHandle onDrag={onDragLeft} />
              </>
            )}

            {/* Centre panel: diagram + combined load switches */}
            <div className="flex min-w-0 flex-1 flex-col gap-2 p-2">
              <div className="min-h-0 flex-1">
                <CompositeDiagram />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">Combined Effects</span>
                  {([
                    ['include_bending', 'Bending M'],
                    ['include_shrinkage', 'Shrinkage εcs'],
                    ['include_axial', 'Axial P'],
                    ['steel_only_bending', 'Steel-only M'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="flex cursor-pointer items-center gap-1 text-slate-700 dark:text-slate-200">
                      <input type="checkbox" checked={input[key]} onChange={(e) => setField(key, e.target.checked)}
                        className="h-3 w-3 accent-brand-600" />
                      {label}
                    </label>
                  ))}
                </div>
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  Tension (+) · Compression (−) · Sagging M (+) · Click section to probe stress
                </span>
              </div>
            </div>

            {rightCollapsed ? (
              <CollapseStrip side="right" onToggle={() => togglePanel('right')} />
            ) : (
              <>
                <DragHandle onDrag={onDragRight} />
                <div style={{ width: rightWidth }} className="relative shrink-0 overflow-hidden border-l border-slate-200 dark:border-slate-800">
                  <ResultPanel />
                  <button type="button" onClick={() => togglePanel('right')} title="Collapse result panel"
                    className="absolute left-1.5 top-1.5 z-10 rounded p-0.5 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800">
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'shrinkage' && <ShrinkageAnalysis />}

        {activeTab === 'properties' && (
          <div className="h-full overflow-y-auto">
            <SectionPropertiesTab />
          </div>
        )}

        {activeTab === 'report' && (
          <div className="h-full overflow-y-auto">
            <CalculationReport />
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="h-full overflow-y-auto">
            <Settings />
          </div>
        )}
      </main>

      <footer className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-white px-3 py-1 text-[10px] text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 print:hidden">
        <span>Units: mm · N · MPa (loads in kN, kN·m) · All calculations performed by the Rust/WASM engine</span>
        <span>© Arvind Singh Rawat</span>
      </footer>
    </div>
  );
};

export default App;
