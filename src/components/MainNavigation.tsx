import React from 'react';
import { Calculator, Download, FileText, Layers, Moon, Settings as SettingsIcon, Sun, Upload, Waves } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useProjectFileActions } from '../utils/projectFile';
import type { TabId } from '../types';

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'composite', label: 'Composite Girder Stress Analysis', icon: <Calculator className="h-3.5 w-3.5" /> },
  { id: 'shrinkage', label: 'Concrete Shrinkage Analysis', icon: <Waves className="h-3.5 w-3.5" /> },
  { id: 'properties', label: 'Section Properties', icon: <Layers className="h-3.5 w-3.5" /> },
  { id: 'report', label: 'Calculation Report', icon: <FileText className="h-3.5 w-3.5" /> },
  { id: 'settings', label: 'Settings', icon: <SettingsIcon className="h-3.5 w-3.5" /> },
];

export const MainNavigation: React.FC = () => {
  const activeTab = useStore((s) => s.activeTab);
  const setActiveTab = useStore((s) => s.setActiveTab);
  const theme = useStore((s) => s.appSettings.theme);
  const setAppSetting = useStore((s) => s.setAppSetting);
  const calculating = useStore((s) => s.calculating);
  const result = useStore((s) => s.result);
  const engineError = useStore((s) => s.engineError);
  const { msg: projectMsg, fileRef, handleExport, handleImport, pickFile } = useProjectFileActions();

  return (
    <header className="z-30 shrink-0 border-b border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 print:hidden">
      <div className="flex items-center justify-between gap-3 px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-brand-600 font-mono text-xs font-bold text-white">I+</div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
              Steel Composite I-Girder Stress Analysis &amp; Shrinkage Calculator
            </div>
            <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
              Rust / WebAssembly elastic analysis · Developed by Arvind Singh Rawat
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${
            engineError ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
              : result?.valid ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
          }`}>
            <i className={`h-1.5 w-1.5 rounded-full ${calculating ? 'animate-pulse bg-current' : 'bg-current'}`} />
            {engineError ? 'Engine error' : calculating ? 'Calculating' : result?.valid ? 'Rust/WASM ready' : 'Input errors'}
          </span>
          {projectMsg && (
            <span title={projectMsg.text} className={`hidden max-w-[240px] truncate text-[10px] font-medium md:inline ${
              projectMsg.kind === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
            }`}>
              {projectMsg.text}
            </span>
          )}
          <button
            type="button"
            onClick={handleExport}
            title="Export project as JSON"
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Export JSON</span>
          </button>
          <button
            type="button"
            onClick={pickFile}
            title="Import project from JSON"
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Import JSON</span>
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImport} />
          <button
            type="button"
            onClick={() => setAppSetting('theme', theme === 'light' ? 'dark' : 'light')}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
      <nav className="flex overflow-x-auto border-t border-slate-100 px-2 dark:border-slate-800">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-[11px] font-semibold transition ${
              activeTab === tab.id
                ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>
    </header>
  );
};
