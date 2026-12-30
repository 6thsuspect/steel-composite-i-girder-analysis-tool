import { create } from 'zustand';
import { analyze } from '../engine/wasm';
import {
  CONCRETE_GRADES,
  DEFAULT_APP_SETTINGS,
  DEFAULT_FIGURE_SETTINGS,
  DEFAULT_INPUT,
  type AnalysisResult,
  type AppSettings,
  type FigureSettings,
  type InputState,
  type TabId,
} from '../types';

let requestId = 0;

interface StoreState {
  input: InputState;
  result: AnalysisResult | null;
  engineError: string | null;
  calculating: boolean;
  activeTab: TabId;
  figureSettings: FigureSettings;
  appSettings: AppSettings;
  leftWidth: number;   // px
  rightWidth: number;  // px
  leftCollapsed: boolean;
  rightCollapsed: boolean;
  setField: <K extends keyof InputState>(key: K, value: InputState[K]) => void;
  setInput: (input: InputState) => void;
  resetInput: () => void;
  setActiveTab: (tab: TabId) => void;
  setFigureSetting: <K extends keyof FigureSettings>(key: K, value: FigureSettings[K]) => void;
  setAppSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  setPanelWidth: (side: 'left' | 'right', width: number) => void;
  togglePanel: (side: 'left' | 'right') => void;
  recompute: () => Promise<void>;
}

export const useStore = create<StoreState>((set, get) => ({
  input: { ...DEFAULT_INPUT },
  result: null,
  engineError: null,
  calculating: true,
  activeTab: 'composite',
  figureSettings: { ...DEFAULT_FIGURE_SETTINGS },
  appSettings: { ...DEFAULT_APP_SETTINGS },
  leftWidth: 320,
  rightWidth: 380,
  leftCollapsed: false,
  rightCollapsed: false,

  setField: (key, value) => {
    const current = get().input;
    const next: InputState = { ...current, [key]: value };
    // Keep Ec, modular ratio and grade coherent when auto mode is on.
    if (key === 'concrete_grade' && typeof value === 'string' && CONCRETE_GRADES[value] !== undefined) {
      next.ec = CONCRETE_GRADES[value];
      if (next.auto_modular_ratio) next.modular_ratio = next.es / next.ec;
    }
    if (key === 'es' && next.auto_modular_ratio && next.ec > 0) {
      next.modular_ratio = (value as number) / next.ec;
    }
    if (key === 'ec' && next.auto_modular_ratio && next.es > 0) {
      next.modular_ratio = next.es / (value as number);
    }
    if (key === 'auto_modular_ratio' && value && next.es > 0 && next.ec > 0) {
      next.modular_ratio = next.es / next.ec;
    }
    set({ input: next });
    void get().recompute();
  },

  setInput: (input) => {
    set({ input });
    void get().recompute();
  },

  resetInput: () => {
    set({ input: { ...DEFAULT_INPUT }, activeTab: 'composite' });
    void get().recompute();
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  setFigureSetting: (key, value) =>
    set((s) => ({ figureSettings: { ...s.figureSettings, [key]: value } })),

  setAppSetting: (key, value) =>
    set((s) => ({ appSettings: { ...s.appSettings, [key]: value } })),

  setPanelWidth: (side, width) =>
    set(side === 'left' ? { leftWidth: Math.max(230, Math.min(520, width)) } : { rightWidth: Math.max(280, Math.min(620, width)) }),

  togglePanel: (side) =>
    set(side === 'left' ? (s) => ({ leftCollapsed: !s.leftCollapsed }) : (s) => ({ rightCollapsed: !s.rightCollapsed })),

  recompute: async () => {
    const id = ++requestId;
    set({ calculating: true });
    try {
      const result = await analyze(get().input);
      if (id === requestId) set({ result, engineError: null, calculating: false });
    } catch (err) {
      if (id === requestId) {
        set({ engineError: err instanceof Error ? err.message : String(err), calculating: false });
      }
    }
  },
}));
