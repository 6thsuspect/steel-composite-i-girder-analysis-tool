import type { AppSettings } from '../types';

export function fmt(value: number | null | undefined, decimals = 3): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs !== 0 && abs < 1e-3) return value.toExponential(2);
  if (abs >= 1e9) return value.toExponential(3);
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtSigned(value: number | null | undefined, decimals = 3): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const s = fmt(value, decimals);
  return value > 0 ? `+${s}` : s;
}

export function stressClassName(value: number): string {
  if (value > 1e-6) return 'text-blue-600 dark:text-blue-400';
  if (value < -1e-6) return 'text-red-600 dark:text-red-400';
  return 'text-slate-500 dark:text-slate-400';
}

export function stressColor(value: number, maxAbs: number, settings: AppSettings): string {
  if (maxAbs <= 1e-9 || Math.abs(value) < 1e-6) return settings.zeroColor;
  const intensity = Math.min(1, Math.abs(value) / maxAbs);
  return value > 0 ? mixHex(settings.zeroColor, settings.tensionColor, 0.25 + 0.75 * intensity)
                   : mixHex(settings.zeroColor, settings.compressionColor, 0.25 + 0.75 * intensity);
}

function mixHex(a: string, b: string, t: number): string {
  const parse = (h: string) => {
    const c = h.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
  };
  try {
    const [r1, g1, b1] = parse(a);
    const [r2, g2, b2] = parse(b);
    const mix = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
    return `#${mix(r1, r2)}${mix(g1, g2)}${mix(b1, b2)}`;
  } catch {
    return b;
  }
}

export function conditionBadge(condition: string): string {
  if (condition === 'Tension') return 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200';
  if (condition === 'Compression') return 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200';
  if (condition === 'Outside section') return 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200';
  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
}
