'use client';

import { useId, useState } from 'react';
import type { HealthLevel } from '@/lib/engine';

/* ---------- Layout primitives ---------- */

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {subtitle && (
        <p className="mt-1 max-w-3xl text-sm" style={{ color: 'var(--ink-secondary)' }}>
          {subtitle}
        </p>
      )}
    </header>
  );
}

export function Card({
  title,
  children,
  className = '',
  action,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className={`card p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Progressive disclosure: advanced options hidden until requested. */
export function Disclosure({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="text-sm font-medium"
        style={{ color: 'var(--accent)' }}
      >
        {open ? '▾' : '▸'} {label}
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

/** Plain-English explanation block accompanying calculations. */
export function Explain({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="mt-3 rounded-lg p-3 text-xs leading-relaxed"
      style={{ background: 'var(--page)', color: 'var(--ink-secondary)' }}
    >
      {children}
    </p>
  );
}

/* ---------- Form fields ---------- */

export function InfoTip({ text }: { text: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-label="More information"
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen(!open)}
        onBlur={() => setOpen(false)}
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border text-[10px] leading-none"
        style={{ borderColor: 'var(--hairline)', color: 'var(--ink-muted)' }}
      >
        ?
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute left-0 top-6 z-20 block w-56 rounded-lg border p-2 text-xs shadow-lg"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--hairline)',
            color: 'var(--ink-secondary)',
          }}
        >
          {text}
        </span>
      )}
    </span>
  );
}

interface FieldShellProps {
  label: string;
  tip?: string;
  error?: string;
  children: React.ReactNode;
  htmlFor: string;
}

function FieldShell({ label, tip, error, children, htmlFor }: FieldShellProps) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
        {label}
        {tip && <InfoTip text={tip} />}
      </label>
      {children}
      {error && (
        <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--critical-text)' }}>
          ⚠ {error}
        </p>
      )}
    </div>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  tip,
  min,
  max,
  step,
  prefix,
  suffix,
  error,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  tip?: string;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  error?: string;
}) {
  const id = useId();
  const invalid =
    (min !== undefined && value < min) || (max !== undefined && value > max);
  const validationError =
    error ??
    (invalid
      ? `Enter a value ${min !== undefined ? `≥ ${min}` : ''}${
          min !== undefined && max !== undefined ? ' and ' : ''
        }${max !== undefined ? `≤ ${max}` : ''}`
      : undefined);

  return (
    <FieldShell label={label} tip={tip} error={validationError} htmlFor={id}>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'var(--ink-muted)' }}>
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          className={`input-base tabular ${prefix ? 'pl-7' : ''} ${suffix ? 'pr-10' : ''}`}
          value={Number.isFinite(value) ? value : ''}
          min={min}
          max={max}
          step={step ?? 'any'}
          aria-invalid={invalid || undefined}
          onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'var(--ink-muted)' }}>
            {suffix}
          </span>
        )}
      </div>
    </FieldShell>
  );
}

export function TextField({
  label,
  value,
  onChange,
  tip,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  tip?: string;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <FieldShell label={label} tip={tip} htmlFor={id}>
      <input
        id={id}
        type="text"
        className="input-base"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </FieldShell>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
  tip,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
  tip?: string;
}) {
  const id = useId();
  return (
    <FieldShell label={label} tip={tip} htmlFor={id}>
      <select
        id={id}
        className="input-base"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function ToggleField({
  label,
  value,
  onChange,
  tip,
}: {
  label: string;
  value: boolean;
  onChange: (b: boolean) => void;
  tip?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <label htmlFor={id} className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
        {label}
        {tip && <InfoTip text={tip} />}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        className="relative h-6 w-11 rounded-full transition-colors"
        style={{ background: value ? 'var(--accent)' : 'var(--grid)' }}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            value ? 'translate-x-[22px]' : 'translate-x-0.5'
          }`}
        />
        <span className="sr-only">{value ? 'Yes' : 'No'}</span>
      </button>
    </div>
  );
}

/* ---------- Status display ---------- */

const LEVEL_META: Record<HealthLevel, { icon: string; label: string; colorVar: string }> = {
  healthy: { icon: '✓', label: 'Healthy', colorVar: 'var(--good-text)' },
  caution: { icon: '△', label: 'Caution', colorVar: 'var(--warning-text)' },
  danger: { icon: '✕', label: 'Danger', colorVar: 'var(--critical-text)' },
};

/** Status is always icon + label, never color alone. */
export function HealthBadge({ level, text }: { level: HealthLevel; text?: string }) {
  const meta = LEVEL_META[level];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium"
      style={{ color: meta.colorVar, borderColor: 'var(--hairline)' }}
    >
      <span aria-hidden="true">{meta.icon}</span>
      {text ?? meta.label}
    </span>
  );
}

export function StatCard({
  label,
  value,
  sub,
  level,
  tip,
}: {
  label: string;
  value: string;
  sub?: string;
  level?: HealthLevel;
  tip?: string;
}) {
  return (
    <div className="card p-4">
      <p className="flex items-center text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
        {label}
        {tip && <InfoTip text={tip} />}
      </p>
      <p className="mt-1 text-xl font-bold">{value}</p>
      <div className="mt-1 flex items-center gap-2">
        {sub && (
          <span className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
            {sub}
          </span>
        )}
        {level && <HealthBadge level={level} />}
      </div>
    </div>
  );
}

/** Semicircular gauge with icon + label status (color never alone). */
export function Gauge({
  label,
  valuePct,
  level,
  display,
}: {
  label: string;
  /** 0–100 position of the needle */
  valuePct: number;
  level: HealthLevel;
  display: string;
}) {
  const meta = LEVEL_META[level];
  const clamped = Math.max(0, Math.min(100, valuePct));
  const angle = (clamped / 100) * 180;
  const rad = ((180 - angle) * Math.PI) / 180;
  const nx = 60 + 42 * Math.cos(rad);
  const ny = 55 - 42 * Math.sin(rad);
  const colorMap: Record<HealthLevel, string> = {
    healthy: 'var(--good)',
    caution: 'var(--warning)',
    danger: 'var(--critical)',
  };

  return (
    <div className="card flex flex-col items-center p-4" role="img" aria-label={`${label}: ${display}, status ${meta.label}`}>
      <svg viewBox="0 0 120 62" className="w-full max-w-[160px]">
        <path d="M 12 55 A 48 48 0 0 1 108 55" fill="none" stroke="var(--grid)" strokeWidth="8" strokeLinecap="round" />
        <path
          d="M 12 55 A 48 48 0 0 1 108 55"
          fill="none"
          stroke={colorMap[level]}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${(clamped / 100) * 150.8} 150.8`}
        />
        <line x1="60" y1="55" x2={nx} y2={ny} stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="60" cy="55" r="3" fill="var(--ink)" />
      </svg>
      <p className="mt-1 text-lg font-bold tabular">{display}</p>
      <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
        {label}
      </p>
      <div className="mt-1">
        <HealthBadge level={level} />
      </div>
    </div>
  );
}

export function PassFailList({
  items,
}: {
  items: Array<{ label: string; pass: boolean; detail: string }>;
}) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.label} className="flex items-start gap-2 text-sm">
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
            style={{ background: item.pass ? 'var(--good)' : 'var(--critical)' }}
          >
            {item.pass ? '✓' : '✕'}
          </span>
          <span>
            <span className="font-medium">{item.label}</span>
            <span className="sr-only">: {item.pass ? 'pass' : 'fail'}</span>
            <span className="block text-xs" style={{ color: 'var(--ink-muted)' }}>
              {item.detail}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  type = 'button',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  type?: 'button' | 'submit';
}) {
  const styles =
    variant === 'primary'
      ? { background: 'var(--accent)', color: '#fff', border: '1px solid transparent' }
      : variant === 'danger'
        ? { background: 'transparent', color: 'var(--critical-text)', border: '1px solid var(--hairline)' }
        : { background: 'transparent', color: 'var(--ink)', border: '1px solid var(--hairline)' };
  return (
    <button
      type={type}
      onClick={onClick}
      className="rounded-lg px-3 py-1.5 text-sm font-medium transition-opacity hover:opacity-85"
      style={styles}
    >
      {children}
    </button>
  );
}
