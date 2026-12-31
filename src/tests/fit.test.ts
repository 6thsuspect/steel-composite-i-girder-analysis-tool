import { describe, expect, it } from 'vitest';
import { computeFitScale } from '../utils/geometry';

describe('computeFitScale (diagram fit-to-screen)', () => {
  it('fits the default section inside a typical centre-panel canvas', () => {
    // Default section: Beff 2000 mm wide, 1235 mm total depth; canvas 700x550.
    const s = computeFitScale(700, 550, 2000, 1235);
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThan(1); // px per mm must be < 1 for a 2 m slab on screen
    expect(s).toBeCloseTo(564 / (2000 * 1.28), 10); // width is the binding axis
    // The whole (margined) section fits the available area:
    expect(2000 * 1.28 * s).toBeLessThanOrEqual(700 - 68 * 2 + 1e-9);
    expect(1235 * 1.12 * s).toBeLessThanOrEqual(550 - 68 * 2 + 1e-9);
  });

  it('regression: scale is not floored at 10 px/mm (sections must fit, not overflow)', () => {
    const s = computeFitScale(700, 550, 2000, 1235);
    expect(s * 2000).toBeLessThan(700); // drawn slab width within canvas width
    const huge = computeFitScale(800, 600, 20000, 5000);
    expect(huge).toBeGreaterThan(0);
    expect(huge * 20000).toBeLessThanOrEqual(800 - 68 * 2 + 1e-9);
  });

  it('handles degenerate sizes without NaN/Infinity', () => {
    expect(computeFitScale(0, 0, 2000, 1235)).toBeGreaterThan(0);
    expect(Number.isFinite(computeFitScale(50, 40, 2000, 1235))).toBe(true);
    expect(computeFitScale(700, 550, 0, 1235)).toBe(1);
    expect(computeFitScale(700, 550, 2000, -5)).toBe(1);
    expect(computeFitScale(700, 550, NaN, 1235)).toBe(1);
  });

  it('uses all of a large canvas for small sections', () => {
    const s = computeFitScale(3000, 2000, 1000, 800);
    expect(s).toBeGreaterThan(1);
    expect(1000 * 1.28 * s).toBeLessThanOrEqual(3000 - 68 * 2 + 1e-9);
    expect(800 * 1.12 * s).toBeLessThanOrEqual(2000 - 68 * 2 + 1e-9);
  });
});
