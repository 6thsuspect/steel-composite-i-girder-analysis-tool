import { describe, expect, it } from 'vitest';
import {
  applyProject,
  buildProject,
  parseProject,
  serializeProject,
} from '../utils/projectFile';
import {
  CONCRETE_GRADES,
  DEFAULT_APP_SETTINGS,
  DEFAULT_FIGURE_SETTINGS,
  DEFAULT_INPUT,
} from '../types';
import { useStore } from '../store/useStore';

describe('JSON project export/import', () => {
  it('round-trips a full project through serialize -> parse', () => {
    const input = {
      ...DEFAULT_INPUT,
      btf: 350, tw: 14, m_sag: 2200, slab_offset_x: 150,
      concrete_grade: 'M40', ec: CONCRETE_GRADES.M40,
      modular_ratio: 200000 / CONCRETE_GRADES.M40,
    };
    const appSettings = { ...DEFAULT_APP_SETTINGS, theme: 'dark' as const, decimals: 2, showGrid: false };
    const figureSettings = { ...DEFAULT_FIGURE_SETTINGS, dimensionLabels: false, dimensionTextSize: 14 };

    const parsed = parseProject(serializeProject(buildProject(input, appSettings, figureSettings, { activeTab: 'report', leftWidth: 300 })));

    expect(parsed.input).toEqual(input);
    expect(parsed.appSettings).toEqual(appSettings);
    expect(parsed.figureSettings).toEqual(figureSettings);
    expect(parsed.ui.activeTab).toBe('report');
    expect(parsed.ui.leftWidth).toBe(300);
  });

  it('applies an imported project to the store', () => {
    const parsed = parseProject(JSON.stringify({
      input: { ...DEFAULT_INPUT, btf: 410 },
      appSettings: { theme: 'dark' },
      ui: { activeTab: 'shrinkage' },
    }));
    applyProject(parsed);
    const s = useStore.getState();
    expect(s.input.btf).toBe(410);
    expect(s.appSettings.theme).toBe('dark');
    expect(s.activeTab).toBe('shrinkage');
  });

  it('rejects invalid files with friendly errors', () => {
    expect(() => parseProject('not json')).toThrow(/valid JSON/);
    expect(() => parseProject('[1,2,3]')).toThrow(/JSON object/);
    expect(() => parseProject(JSON.stringify({ format: 'other-app', input: { btf: 300 } }))).toThrow(/format/);
    expect(() => parseProject(JSON.stringify({ version: 99, input: { btf: 300 } }))).toThrow(/newer/);
    expect(() => parseProject(JSON.stringify({ foo: 1 }))).toThrow(/input data/);
  });

  it('merges partial files over defaults, coerces numeric strings, ignores unknown keys', () => {
    const parsed = parseProject(JSON.stringify({
      input: { btf: 250, tw: '14', bogus_key: 5, haunch_enabled: 'yes' },
    }));
    expect(parsed.input.btf).toBe(250);
    expect(parsed.input.tw).toBe(14);
    expect(parsed.input.hw).toBe(DEFAULT_INPUT.hw);
    expect(parsed.input.haunch_enabled).toBe(DEFAULT_INPUT.haunch_enabled);
    expect('bogus_key' in parsed.input).toBe(false);
  });

  it('accepts a bare input object without the project wrapper', () => {
    const parsed = parseProject(JSON.stringify({ btf: 310, tc: 180 }));
    expect(parsed.input.btf).toBe(310);
    expect(parsed.input.tc).toBe(180);
  });

  it('keeps Ec and modular ratio coherent on import', () => {
    const auto = parseProject(JSON.stringify({ input: { concrete_grade: 'M40', auto_modular_ratio: true, es: 210000 } }));
    expect(auto.input.ec).toBeCloseTo(CONCRETE_GRADES.M40, 9);
    expect(auto.input.modular_ratio).toBeCloseTo(210000 / CONCRETE_GRADES.M40, 9);

    const manual = parseProject(JSON.stringify({ input: { auto_modular_ratio: false, es: 200000, ec: 25000, modular_ratio: 8 } }));
    expect(manual.input.modular_ratio).toBe(8);

    const repaired = parseProject(JSON.stringify({ input: { auto_modular_ratio: false, es: 200000, ec: 25000, modular_ratio: -1 } }));
    expect(repaired.input.modular_ratio).toBeCloseTo(8, 9);
  });

  it('sanitises app and figure settings', () => {
    const parsed = parseProject(JSON.stringify({
      input: { btf: 300 },
      appSettings: { theme: 'neon', decimals: 99, compressionColor: 'red', showGrid: 'x' },
      figureSettings: { dimensionTextSize: 100, pan: false },
    }));
    expect(parsed.appSettings.theme).toBe(DEFAULT_APP_SETTINGS.theme);
    expect(parsed.appSettings.decimals).toBe(5);
    expect(parsed.appSettings.compressionColor).toBe(DEFAULT_APP_SETTINGS.compressionColor);
    expect(parsed.appSettings.showGrid).toBe(DEFAULT_APP_SETTINGS.showGrid);
    expect(parsed.figureSettings.dimensionTextSize).toBe(24);
    expect(parsed.figureSettings.pan).toBe(false);
  });
});
