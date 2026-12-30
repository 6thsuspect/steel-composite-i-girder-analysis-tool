import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Info } from 'lucide-react';

interface NumberFieldProps {
  label: string;
  symbol?: string;
  value: number;
  unit?: string;
  step?: number;
  onChange: (v: number) => void;
  error?: boolean;
  warning?: boolean;
  tooltip?: string;
  min?: number;
  max?: number;
  disabled?: boolean;
}

export const NumberField: React.FC<NumberFieldProps> = ({
  label, symbol, value, unit = 'mm', step = 1, onChange,
  error, warning, tooltip, min, max, disabled,
}) => {
  const [text, setText] = useState(Number.isFinite(value) ? String(Number(value.toPrecision(10))) : '');
  useEffect(() => {
    // Sync external updates (reset / presets) without clobbering active typing of "".
    const parsed = parseFloat(text);
    if (!Number.isFinite(parsed) || Math.abs(parsed - value) > 1e-9) {
      setText(Number.isFinite(value) ? String(Number(value.toPrecision(10))) : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const commit = (raw: string) => {
    setText(raw);
    if (raw.trim() === '') {
      onChange(NaN);
      return;
    }
    const n = Number(raw);
    onChange(Number.isFinite(n) ? n : NaN);
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
        <span className="truncate" title={label}>{label}</span>
        {symbol && <span className="text-slate-400 italic text-[11px]">({symbol})</span>}
        {tooltip && (
          <span className="group relative inline-flex cursor-help">
            <Info className="h-3 w-3 text-slate-400" />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1 hidden w-52 -translate-x-1/2 rounded bg-slate-900 px-2 py-1 text-[11px] font-normal leading-snug text-white shadow-lg group-hover:block dark:bg-slate-700">
              {tooltip}
            </span>
          </span>
        )}
      </div>
      <div className="relative">
        <input
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          disabled={disabled}
          value={text}
          onChange={(e) => commit(e.target.value)}
          className={`w-full rounded-md border bg-white px-2 py-1.5 pr-10 text-right font-mono text-xs text-slate-900 outline-none transition focus:ring-2 dark:bg-slate-900 dark:text-slate-100 ${
            error
              ? 'border-red-500 focus:ring-red-400/40'
              : warning
                ? 'border-amber-400 focus:ring-amber-400/40'
                : 'border-slate-300 focus:border-brand-500 focus:ring-brand-500/30 dark:border-slate-700'
          } disabled:opacity-50`}
        />
        {unit && (
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
};

interface SectionCardProps {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  right?: React.ReactNode;
  children: React.ReactNode;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title, subtitle, defaultOpen = true, right, children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex min-w-0 items-center gap-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-700 hover:text-brand-600 dark:text-slate-200"
        >
          {open ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
          <span className="truncate">{title}</span>
        </button>
        {right}
      </div>
      {open && (
        <div className="px-3 pb-3">
          {subtitle && <p className="mb-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">{subtitle}</p>}
          {children}
        </div>
      )}
    </section>
  );
};

export const Toggle: React.FC<{
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}> = ({ label, checked, onChange, hint }) => (
  <label className="flex cursor-pointer items-center justify-between gap-2 py-1 text-xs text-slate-700 dark:text-slate-200" title={hint}>
    <span className="truncate">{label}</span>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="h-3.5 w-3.5 shrink-0 cursor-pointer rounded border-slate-300 accent-brand-600 dark:border-slate-600"
    />
  </label>
);

export const StatTile: React.FC<{
  label: string;
  value: string;
  unit?: string;
  accent?: string;
}> = ({ label, value, unit, accent = 'text-slate-900 dark:text-slate-100' }) => (
  <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800/60">
    <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
    <div className={`mt-0.5 font-mono text-sm font-semibold ${accent}`}>
      {value}{unit && <span className="ml-1 text-[10px] font-normal text-slate-400">{unit}</span>}
    </div>
  </div>
);
