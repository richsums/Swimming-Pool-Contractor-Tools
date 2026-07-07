'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePalette } from '@/lib/palette';
import { fmtMoney } from '@/lib/format';
import type { AmortizationResult, VelocityResult } from '@/lib/engine';

/* ---------- shared chrome ---------- */

function useChartChrome() {
  const p = usePalette();
  return {
    p,
    grid: { stroke: p.grid, strokeDasharray: '0' },
    axisTick: { fill: p.muted, fontSize: 11 },
    axisLine: { stroke: p.axis },
    tooltipStyle: {
      background: p.surface,
      border: `1px solid ${p.grid}`,
      borderRadius: 8,
      fontSize: 12,
      color: p.ink,
    },
  };
}

function yearTick(month: number): string {
  return `${Math.round(month / 12)}y`;
}

function compactMoney(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1000) return `$${Math.round(n / 1000)}k`;
  return `$${n}`;
}

export function ChartLegend({ items }: { items: Array<{ color: string; label: string }> }) {
  return (
    <div className="mb-2 flex flex-wrap gap-4">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

/** Downsample long monthly series so charts stay at 60fps. */
function thin<T extends { month: number }>(rows: T[], target = 240): T[] {
  if (rows.length <= target) return rows;
  const step = Math.ceil(rows.length / target);
  const out = rows.filter((_, i) => i % step === 0);
  if (out[out.length - 1] !== rows[rows.length - 1]) out.push(rows[rows.length - 1]);
  return out;
}

/* ---------- Payoff balances: baseline vs velocity ---------- */

export function PayoffChart({
  baseline,
  velocity,
}: {
  baseline: AmortizationResult;
  velocity: VelocityResult;
}) {
  const c = useChartChrome();
  const maxLen = Math.max(baseline.rows.length, velocity.months.length);
  const merged = thin(
    Array.from({ length: maxLen }, (_, i) => ({
      month: i + 1,
      baseline: baseline.rows[i]?.balance ?? 0,
      mortgage: velocity.months[i]?.mortgageBalance ?? 0,
      heloc: velocity.months[i]?.helocBalance ?? 0,
    })),
  );

  return (
    <div>
      <ChartLegend
        items={[
          { color: c.p.series1, label: 'Mortgage — standard payoff' },
          { color: c.p.series2, label: 'Mortgage — velocity plan' },
          { color: c.p.series3, label: 'HELOC balance' },
        ]}
      />
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={merged} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={c.p.grid} vertical={false} />
          <XAxis dataKey="month" tickFormatter={yearTick} tick={c.axisTick} axisLine={c.axisLine} tickLine={false} interval="preserveStartEnd" minTickGap={40} />
          <YAxis tickFormatter={compactMoney} tick={c.axisTick} axisLine={false} tickLine={false} width={52} />
          <Tooltip
            contentStyle={c.tooltipStyle}
            labelFormatter={(m) => `Month ${m} (${(Number(m) / 12).toFixed(1)} yrs)`}
            formatter={(v: number, name: string) => [fmtMoney(v), name]}
          />
          <Line type="monotone" dataKey="baseline" name="Standard mortgage" stroke={c.p.series1} strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="mortgage" name="Velocity mortgage" stroke={c.p.series2} strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="heloc" name="HELOC" stroke={c.p.series3} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------- Cumulative interest ---------- */

export function InterestChart({
  baseline,
  velocity,
}: {
  baseline: AmortizationResult;
  velocity: VelocityResult;
}) {
  const c = useChartChrome();
  const maxLen = Math.max(baseline.rows.length, velocity.months.length);
  let lastBase = 0;
  let lastVel = 0;
  const merged = thin(
    Array.from({ length: maxLen }, (_, i) => {
      lastBase = baseline.rows[i]?.cumulativeInterest ?? lastBase;
      lastVel = velocity.months[i]?.cumulativeInterest ?? lastVel;
      return { month: i + 1, baseline: lastBase, velocity: lastVel };
    }),
  );

  return (
    <div>
      <ChartLegend
        items={[
          { color: c.p.series1, label: 'Interest — standard payoff' },
          { color: c.p.series2, label: 'Interest — velocity plan' },
        ]}
      />
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={merged} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={c.p.grid} vertical={false} />
          <XAxis dataKey="month" tickFormatter={yearTick} tick={c.axisTick} axisLine={c.axisLine} tickLine={false} interval="preserveStartEnd" minTickGap={40} />
          <YAxis tickFormatter={compactMoney} tick={c.axisTick} axisLine={false} tickLine={false} width={52} />
          <Tooltip
            contentStyle={c.tooltipStyle}
            labelFormatter={(m) => `Month ${m}`}
            formatter={(v: number, name: string) => [fmtMoney(v), name]}
          />
          <Line type="monotone" dataKey="baseline" name="Standard interest" stroke={c.p.series1} strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="velocity" name="Velocity interest" stroke={c.p.series2} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------- Equity & net worth ---------- */

export function NetWorthChart({ velocity }: { velocity: VelocityResult }) {
  const c = useChartChrome();
  const data = thin(
    velocity.months.map((m) => ({
      month: m.month,
      equity: m.equity,
      netWorth: m.netWorth,
    })),
  );

  return (
    <div>
      <ChartLegend
        items={[
          { color: c.p.series5, label: 'Home equity' },
          { color: c.p.series2, label: 'Net worth (equity + reserves)' },
        ]}
      />
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={c.p.grid} vertical={false} />
          <XAxis dataKey="month" tickFormatter={yearTick} tick={c.axisTick} axisLine={c.axisLine} tickLine={false} interval="preserveStartEnd" minTickGap={40} />
          <YAxis tickFormatter={compactMoney} tick={c.axisTick} axisLine={false} tickLine={false} width={52} />
          <Tooltip
            contentStyle={c.tooltipStyle}
            labelFormatter={(m) => `Month ${m}`}
            formatter={(v: number, name: string) => [fmtMoney(v), name]}
          />
          <Line type="monotone" dataKey="equity" name="Home equity" stroke={c.p.series5} strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="netWorth" name="Net worth" stroke={c.p.series2} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------- Scenario comparison bars ---------- */

export function ScenarioBars({
  data,
  dataKey,
  label,
  color,
  format = fmtMoney,
}: {
  data: Array<Record<string, string | number>>;
  dataKey: string;
  label: string;
  color?: string;
  format?: (n: number) => string;
}) {
  const c = useChartChrome();
  const barColor = color ?? c.p.series1;
  return (
    <div>
      <p className="mb-1 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
        {label}
      </p>
      <ResponsiveContainer width="100%" height={Math.max(120, data.length * 44)}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid stroke={c.p.grid} horizontal={false} />
          <XAxis type="number" tickFormatter={(v) => format(v)} tick={c.axisTick} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={150} tick={{ ...c.axisTick, fontSize: 11 }} axisLine={c.axisLine} tickLine={false} />
          <Tooltip contentStyle={c.tooltipStyle} formatter={(v: number) => [format(v), label]} cursor={{ fill: c.p.grid, opacity: 0.4 }} />
          <Bar dataKey={dataKey} fill={barColor} radius={[0, 4, 4, 0]} barSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
