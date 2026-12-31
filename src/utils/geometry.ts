/**
 * Viewport fitting for the interactive sectional diagram.
 *
 * Returns the world-to-screen scale (px per mm) that fits the whole section
 * (plus layout margins for the stress diagram on the right and dimension
 * labels) inside the available canvas size.
 *
 * The horizontal axis reserves a factor of 1.28 and the vertical axis 1.12
 * over the raw section extents; `padding` (px) is reserved on every side.
 */
export function computeFitScale(
  viewW: number,
  viewH: number,
  worldW: number,
  worldH: number,
  padding = 68,
): number {
  if (!Number.isFinite(viewW) || !Number.isFinite(viewH) || !(worldW > 0) || !(worldH > 0)) {
    return 1;
  }
  const availW = Math.max(1, viewW - padding * 2);
  const availH = Math.max(1, viewH - padding * 2);
  const s = Math.min(availW / (worldW * 1.28), availH / (worldH * 1.12));
  return Number.isFinite(s) && s > 0 ? s : 1;
}
