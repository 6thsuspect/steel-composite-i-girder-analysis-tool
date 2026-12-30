import { describe, expect, it } from 'vitest';
import { analyze, encodeInput, loadEngine } from '../engine/wasm';
import { CONCRETE_GRADES, DEFAULT_INPUT, type InputState } from '../types';

function handCheckInput(): InputState {
  return {
    ...DEFAULT_INPUT,
    btf: 300, ttf: 20, hw: 1000, tw: 12, bbf: 300, tbf: 25,
    haunch_enabled: false, beff: 2000, tc: 150, slab_offset_x: 0,
    es: 200000, ec: 20000, auto_modular_ratio: false, modular_ratio: 10,
    m_sag: 1000, m_hog: 0, m_extra: 0, axial_force: 0,
    shrinkage_microstrain: 300, degree_of_restraint: 1,
    include_bending: true, include_shrinkage: true, include_axial: true,
    steel_only_bending: false,
  };
}

describe('Rust/WASM calculation engine', () => {
  it('loads wasm with ABI v1', async () => {
    const wasm = await loadEngine();
    expect(wasm.abi_version()).toBe(1);
  });

  it('matches independent hand calculation of neutral axis, Ixx and bending stress', async () => {
    const inp = handCheckInput();
    const r = await analyze(inp);
    expect(r.valid).toBe(true);

    const aS = 300 * 25 + 12 * 1000 + 300 * 20; // 25500
    const yS = (7500 * 12.5 + 12000 * 525 + 6000 * 1035) / aS;
    const aCTr = (2000 * 150) / 10; // 30000
    const yNA = (aS * yS + aCTr * 1120) / (aS + aCTr); // 832.5
    const iTr =
      (300 * 25 ** 3 / 12 + 7500 * (12.5 - yNA) ** 2) +
      (12 * 1000 ** 3 / 12 + 12000 * (525 - yNA) ** 2) +
      (300 * 20 ** 3 / 12 + 6000 * (1035 - yNA) ** 2) +
      (2000 * 150 ** 3 / 12) / 10 + aCTr * (1120 - yNA) ** 2;

    expect(r.composite_section.neutral_axis_y).toBeCloseTo(yNA, 6);
    expect(r.composite_section.ixx).toBeCloseTo(iTr, 2);
    expect(r.steel_section.centroid_y).toBeCloseTo(yS, 6);

    const pure = await analyze({ ...inp, include_shrinkage: false });
    const cTop = pure.fibres.find((f) => f.name === 'top_surface_of_concrete_slab')!;
    expect(cTop.bending).toBeCloseTo(1e9 * (yNA - 1195) / iTr / 10, 6);
    expect(cTop.bending).toBeLessThan(0); // compression at top under sagging moment
    const sBot = pure.fibres.find((f) => f.name === 'bottom_surface_of_bottom_flange')!;
    expect(sBot.bending).toBeCloseTo(1e9 * yNA / iTr, 6);
    expect(sBot.bending).toBeGreaterThan(0); // tension at bottom
  });

  it('satisfies shrinkage equilibrium, force/moment and compatibility', async () => {
    const r = await analyze(handCheckInput());
    const sh = r.shrinkage;
    expect(sh.force_kn).toBeCloseTo(1800, 6); // 20000 MPa * 300e-6 * 300000 mm2 / 1000
    expect(sh.moment_knm).toBeCloseTo(517.5, 6); // 1800 kN * (1120 - 832.5)mm / 1000
    expect(sh.axial_stress_steel).toBeCloseTo(-1800000 / 55500, 6);
    expect(sh.axial_stress_concrete).toBeCloseTo(20000 * 300e-6 * 25500 / 55500, 6);

    // Compatibility at steel/concrete interface: σc = (σs + Es·εcs) / n
    const sTop = r.fibres.find((f) => f.name === 'top_surface_of_top_flange')!.shrinkage;
    const cBot = r.fibres.find((f) => f.name === 'bottom_surface_of_concrete_slab')!.shrinkage;
    expect(cBot).toBeCloseTo((sTop + 200000 * 300e-6) / 10, 6);
  });

  it('superposes bending, shrinkage and axial stresses', async () => {
    const r = await analyze({ ...handCheckInput(), axial_force: 200 });
    for (const f of r.fibres) {
      expect(f.combined).toBeCloseTo(f.bending + f.shrinkage + f.axial, 8);
    }
  });

  it('flags invalid input as NaN without crashing', async () => {
    const r = await analyze({ ...DEFAULT_INPUT, tw: NaN, ec: -1, shrinkage_microstrain: -50 });
    expect(r.valid).toBe(false);
    const fields = r.issues.filter((i) => i.severity === 'error').map((i) => i.field);
    expect(fields).toContain('tw');
    expect(fields).toContain('ec');
    expect(fields).toContain('shrinkage_microstrain');
    expect(encodeInput({ ...DEFAULT_INPUT, tw: NaN })).toContain('tw=NaN');
  });

  it('uses IS 456 concrete grade moduli', () => {
    expect(CONCRETE_GRADES.M25).toBeCloseTo(25000, 3);
    expect(CONCRETE_GRADES.M30).toBeCloseTo(5000 * Math.sqrt(30), 6);
  });
});
