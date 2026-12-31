import { useRef, useState } from 'react';
import {
  CONCRETE_GRADES,
  DEFAULT_APP_SETTINGS,
  DEFAULT_FIGURE_SETTINGS,
  DEFAULT_INPUT,
  type AppSettings,
  type FigureSettings,
  type InputState,
  type TabId,
} from '../types';
import { useStore } from '../store/useStore';

export const PROJECT_FORMAT = 'steel-composite-i-girder-project';
export const PROJECT_VERSION = 1;

const TAB_IDS: TabId[] = ['composite', 'shrinkage', 'properties', 'report', 'settings'];
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export interface ProjectUiState {
  activeTab?: TabId;
  leftWidth?: number;
  rightWidth?: number;
  leftCollapsed?: boolean;
  rightCollapsed?: boolean;
}

export interface ProjectFile {
  format: string;
  version: number;
  exportedAt: string;
  developedBy: string;
  input: InputState;
  appSettings: AppSettings;
  figureSettings: FigureSettings;
  ui: ProjectUiState;
}

export interface ParsedProject {
  input: InputState;
  appSettings: AppSettings;
  figureSettings: FigureSettings;
  ui: ProjectUiState;
}

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function toFiniteNumber(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function toHexColor(v: unknown): string | undefined {
  return typeof v === 'string' && HEX_COLOR.test(v) ? v : undefined;
}

export function buildProject(
  input: InputState,
  appSettings: AppSettings,
  figureSettings: FigureSettings,
  ui: ProjectUiState = {},
): ProjectFile {
  return {
    format: PROJECT_FORMAT,
    version: PROJECT_VERSION,
    exportedAt: new Date().toISOString(),
    developedBy: 'Arvind Singh Rawat',
    input: { ...input },
    appSettings: { ...appSettings },
    figureSettings: { ...figureSettings },
    ui: { ...ui },
  };
}

export function buildCurrentProject(): ProjectFile {
  const s = useStore.getState();
  return buildProject(s.input, s.appSettings, s.figureSettings, {
    activeTab: s.activeTab,
    leftWidth: s.leftWidth,
    rightWidth: s.rightWidth,
    leftCollapsed: s.leftCollapsed,
    rightCollapsed: s.rightCollapsed,
  });
}

export function serializeProject(project: ProjectFile): string {
  return JSON.stringify(project, null, 2);
}

function projectFileName(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `CompositeGirder_Project_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.json`;
}

/** Export the current project as a downloaded .json file. Returns the file name. */
export function downloadCurrentProject(): string {
  const text = serializeProject(buildCurrentProject());
  const name = projectFileName();
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return name;
}

function mergeInput(src: Rec): InputState {
  const out: InputState = { ...DEFAULT_INPUT };
  const provided = new Set<string>();
  for (const [key, def] of Object.entries(DEFAULT_INPUT)) {
    if (!(key in src)) continue;
    const v = src[key];
    if (typeof def === 'boolean') {
      if (typeof v === 'boolean') {
        (out as unknown as Rec)[key] = v;
        provided.add(key);
      }
    } else if (typeof def === 'number') {
      const n = toFiniteNumber(v);
      if (n !== undefined) {
        (out as unknown as Rec)[key] = n;
        provided.add(key);
      }
    } else if (typeof def === 'string') {
      if (typeof v === 'string' && v.trim() !== '') {
        (out as unknown as Rec)[key] = v.trim();
        provided.add(key);
      }
    }
  }
  // Keep Ec / modular ratio coherent (same rules as the store's setField).
  if (out.auto_modular_ratio) {
    if (!provided.has('ec') && CONCRETE_GRADES[out.concrete_grade] !== undefined) {
      out.ec = CONCRETE_GRADES[out.concrete_grade];
    }
    if (out.es > 0 && out.ec > 0) out.modular_ratio = out.es / out.ec;
  } else if (!(out.modular_ratio > 0) && out.es > 0 && out.ec > 0) {
    out.modular_ratio = out.es / out.ec;
  }
  return out;
}

function mergeAppSettings(src: Rec): AppSettings {
  const out: AppSettings = { ...DEFAULT_APP_SETTINGS };
  if (src.theme === 'light' || src.theme === 'dark') out.theme = src.theme;
  const decimals = toFiniteNumber(src.decimals);
  if (decimals !== undefined) out.decimals = Math.max(1, Math.min(5, Math.round(decimals)));
  if (typeof src.showGrid === 'boolean') out.showGrid = src.showGrid;
  for (const key of ['compressionColor', 'tensionColor', 'zeroColor'] as const) {
    const c = toHexColor(src[key]);
    if (c) out[key] = c;
  }
  return out;
}

function mergeFigureSettings(src: Rec): FigureSettings {
  const out: FigureSettings = { ...DEFAULT_FIGURE_SETTINGS };
  for (const [key, def] of Object.entries(DEFAULT_FIGURE_SETTINGS)) {
    const v = src[key];
    if (typeof def === 'boolean' && typeof v === 'boolean') {
      (out as unknown as Rec)[key] = v;
    } else if (key === 'backgroundColor' || key === 'lineColor') {
      const c = toHexColor(v);
      if (c) (out as unknown as Rec)[key] = c;
    } else if (key === 'dimensionTextSize') {
      const n = toFiniteNumber(v);
      if (n !== undefined) out.dimensionTextSize = Math.max(8, Math.min(24, Math.round(n)));
    }
  }
  return out;
}

function parseUi(src: Rec): ProjectUiState {
  const ui: ProjectUiState = {};
  if (typeof src.activeTab === 'string' && (TAB_IDS as string[]).includes(src.activeTab)) {
    ui.activeTab = src.activeTab as TabId;
  }
  const lw = toFiniteNumber(src.leftWidth);
  if (lw !== undefined) ui.leftWidth = lw;
  const rw = toFiniteNumber(src.rightWidth);
  if (rw !== undefined) ui.rightWidth = rw;
  if (typeof src.leftCollapsed === 'boolean') ui.leftCollapsed = src.leftCollapsed;
  if (typeof src.rightCollapsed === 'boolean') ui.rightCollapsed = src.rightCollapsed;
  return ui;
}

/**
 * Parse and validate project JSON text. Accepts files produced by Export
 * ({format, version, input, appSettings, figureSettings, ui}) as well as a
 * bare input object. Unknown keys are ignored and missing values fall back
 * to defaults. Throws a friendly Error for unusable files.
 */
export function parseProject(text: string): ParsedProject {
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    throw new Error('Not a valid JSON file.');
  }
  if (!isRec(root)) throw new Error('Project file must contain a JSON object.');
  if (typeof root.format === 'string' && root.format !== PROJECT_FORMAT) {
    throw new Error(`Unrecognised file format "${root.format}". Expected a Steel Composite I-Girder project JSON.`);
  }
  if (typeof root.version === 'number' && root.version > PROJECT_VERSION) {
    throw new Error(`Project file version ${root.version} is newer than supported version ${PROJECT_VERSION}. Please update the application.`);
  }
  const inputSrc: Rec = isRec(root.input) ? root.input : root;
  const hasInputKey = Object.keys(DEFAULT_INPUT).some((k) => k in inputSrc);
  if (!hasInputKey) {
    throw new Error('No girder input data found in this file.');
  }
  return {
    input: mergeInput(inputSrc),
    appSettings: mergeAppSettings(isRec(root.appSettings) ? root.appSettings : {}),
    figureSettings: mergeFigureSettings(isRec(root.figureSettings) ? root.figureSettings : {}),
    ui: parseUi(isRec(root.ui) ? root.ui : {}),
  };
}

export async function readProjectFile(file: File): Promise<ParsedProject> {
  return parseProject(await file.text());
}

/** Apply a parsed project to the store (inputs, settings, tab and panels). */
export function applyProject(data: ParsedProject): void {
  const st = useStore.getState();
  st.setInput(data.input);
  (Object.keys(DEFAULT_APP_SETTINGS) as (keyof AppSettings)[]).forEach((k) => {
    st.setAppSetting(k, data.appSettings[k]);
  });
  (Object.keys(DEFAULT_FIGURE_SETTINGS) as (keyof FigureSettings)[]).forEach((k) => {
    st.setFigureSetting(k, data.figureSettings[k]);
  });
  if (data.ui.activeTab) st.setActiveTab(data.ui.activeTab);
  if (typeof data.ui.leftWidth === 'number') st.setPanelWidth('left', data.ui.leftWidth);
  if (typeof data.ui.rightWidth === 'number') st.setPanelWidth('right', data.ui.rightWidth);
  if (typeof data.ui.leftCollapsed === 'boolean' && data.ui.leftCollapsed !== st.leftCollapsed) {
    st.togglePanel('left');
  }
  if (typeof data.ui.rightCollapsed === 'boolean' && data.ui.rightCollapsed !== st.rightCollapsed) {
    st.togglePanel('right');
  }
}

export interface ProjectMsg {
  kind: 'ok' | 'err';
  text: string;
}

/** Shared Export/Import JSON actions + transient feedback for header and Settings UI. */
export function useProjectFileActions() {
  const [msg, setMsg] = useState<ProjectMsg | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const showMsg = (kind: 'ok' | 'err', text: string) => {
    setMsg({ kind, text });
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setMsg(null), 6000);
  };

  const handleExport = () => {
    try {
      const name = downloadCurrentProject();
      showMsg('ok', `Exported ${name}`);
    } catch (err) {
      showMsg('err', err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const pickFile = () => fileRef.current?.click();

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await readProjectFile(file);
      applyProject(data);
      showMsg('ok', `Imported ${file.name}`);
    } catch (err) {
      showMsg('err', err instanceof Error ? err.message : 'Import failed.');
    }
  };

  return { msg, fileRef, handleExport, handleImport, pickFile };
}
