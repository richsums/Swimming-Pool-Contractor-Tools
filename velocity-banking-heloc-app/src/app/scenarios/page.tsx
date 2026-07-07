'use client';

import { useMemo, useState } from 'react';
import { useAppStore, useHydrated, type Scenario } from '@/store/useAppStore';
import { runScenario } from '@/lib/useDerived';
import { Button, Card, Explain, HealthBadge, PageHeader } from '@/components/ui';
import { ScenarioBars } from '@/components/charts';
import { fmtDuration, fmtFutureDate, fmtMoney, fmtPct } from '@/lib/format';
import { usePalette } from '@/lib/palette';
import type { VelocityComparison } from '@/lib/engine';

function riskLabel(c: VelocityComparison): { score: number; level: 'healthy' | 'caution' | 'danger' } {
  if (c.velocity.failed) return { score: 90, level: 'danger' };
  let score = 10;
  if (c.velocity.peakUtilizationPct > 70) score += 25;
  else if (c.velocity.peakUtilizationPct > 50) score += 10;
  if (c.interestSaved <= 0) score += 30;
  if (c.breakEvenMonth === null) score += 20;
  return { score, level: score >= 60 ? 'danger' : score >= 30 ? 'caution' : 'healthy' };
}

export default function ScenariosPage() {
  const hydrated = useHydrated();
  const store = useAppStore();
  const { scenarios, addScenario, removeScenario, updateScenario } = store;
  const palette = usePalette();
  const [newName, setNewName] = useState('');

  const results = useMemo(
    () =>
      scenarios.map((sc) => ({
        scenario: sc,
        result: runScenario(store, sc),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scenarios, store.mortgage, store.property, store.heloc, store.velocity],
  );

  if (!hydrated) return null;

  const chartData = results.map(({ scenario, result }) => ({
    name: scenario.name,
    interest: result.velocity.totalInterest + result.velocity.totalFees,
    saved: Math.max(0, result.interestSaved),
    months: result.velocity.failed ? result.baseline.months : result.velocity.payoffMonths,
  }));

  return (
    <div>
      <PageHeader
        title="Scenario Comparison"
        subtitle="Run unlimited what-ifs side by side: different HELOC rates, chunk sizes, payment strategies, or income changes. Each scenario reuses your saved profile and overrides just what you pick."
      />

      <Card
        title="Scenarios"
        action={
          <div className="flex items-center gap-2">
            <label htmlFor="scenario-name" className="sr-only">New scenario name</label>
            <input
              id="scenario-name"
              className="input-base w-44"
              placeholder="Scenario name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <Button
              onClick={() => {
                addScenario(newName.trim() || `Scenario ${scenarios.length + 1}`);
                setNewName('');
              }}
            >
              + Add
            </Button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs" style={{ color: 'var(--ink-muted)' }}>
                <th className="pb-2 pr-3 font-medium">Scenario</th>
                <th className="pb-2 pr-3 font-medium">Overrides</th>
                <th className="pb-2 pr-3 font-medium">Payoff</th>
                <th className="pb-2 pr-3 font-medium">Time saved</th>
                <th className="pb-2 pr-3 font-medium">Interest paid</th>
                <th className="pb-2 pr-3 font-medium">Interest saved</th>
                <th className="pb-2 pr-3 font-medium">Break-even</th>
                <th className="pb-2 pr-3 font-medium">Risk</th>
                <th className="pb-2 font-medium"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {results.map(({ scenario, result }) => {
                const risk = riskLabel(result);
                return (
                  <tr key={scenario.id} className="border-t align-top" style={{ borderColor: 'var(--hairline)' }}>
                    <td className="py-2 pr-3">
                      <input
                        aria-label="Scenario name"
                        className="input-base w-40"
                        value={scenario.name}
                        onChange={(e) => updateScenario(scenario.id, { name: e.target.value })}
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <ScenarioEditor scenario={scenario} onChange={(overrides) => updateScenario(scenario.id, { overrides })} />
                    </td>
                    <td className="py-2 pr-3 tabular">
                      {result.velocity.failed ? (
                        <HealthBadge level="danger" text="fails" />
                      ) : (
                        <>
                          {fmtFutureDate(result.velocity.payoffMonths)}
                          <span className="block text-xs" style={{ color: 'var(--ink-muted)' }}>
                            {fmtDuration(result.velocity.payoffMonths)}
                          </span>
                        </>
                      )}
                    </td>
                    <td className="py-2 pr-3 tabular">{fmtDuration(result.monthsSaved)}</td>
                    <td className="py-2 pr-3 tabular">{fmtMoney(result.velocity.totalInterest + result.velocity.totalFees)}</td>
                    <td className="py-2 pr-3 tabular font-medium" style={{ color: result.interestSaved > 0 ? 'var(--good-text)' : 'var(--critical-text)' }}>
                      {fmtMoney(result.interestSaved)}
                    </td>
                    <td className="py-2 pr-3 tabular">
                      {result.breakEvenMonth ? fmtFutureDate(result.breakEvenMonth) : '—'}
                    </td>
                    <td className="py-2 pr-3">
                      <HealthBadge level={risk.level} text={`${risk.score}`} />
                    </td>
                    <td className="py-2 text-right">
                      <button
                        aria-label={`Remove scenario ${scenario.name}`}
                        onClick={() => removeScenario(scenario.id)}
                        className="rounded px-2 py-1 text-xs"
                        style={{ color: 'var(--critical-text)' }}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Explain>
          Risk score blends four signals: whether the strategy completes, peak HELOC utilization,
          whether interest savings are positive, and whether a break-even point exists. Lower is safer.
        </Explain>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Total Cost (interest + fees)">
          <ScenarioBars data={chartData} dataKey="interest" label="Total interest + fees" color={palette.series1} />
        </Card>
        <Card title="Interest Saved vs Standard">
          <ScenarioBars data={chartData} dataKey="saved" label="Interest saved" color={palette.series2} />
        </Card>
        <Card title="Months to Payoff">
          <ScenarioBars data={chartData} dataKey="months" label="Months to payoff" color={palette.series5} format={(n) => `${Math.round(n)} mo`} />
        </Card>
      </div>
    </div>
  );
}

function ScenarioEditor({
  scenario,
  onChange,
}: {
  scenario: Scenario;
  onChange: (o: Scenario['overrides']) => void;
}) {
  const o = scenario.overrides;
  return (
    <div className="grid w-64 grid-cols-2 gap-1.5">
      <label className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
        HELOC rate %
        <input
          type="number"
          step={0.25}
          className="input-base tabular mt-0.5"
          value={o.helocRatePct ?? ''}
          placeholder="base"
          onChange={(e) => onChange({ ...o, helocRatePct: e.target.value === '' ? undefined : Number(e.target.value) })}
        />
      </label>
      <label className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
        Chunk $
        <input
          type="number"
          className="input-base tabular mt-0.5"
          value={o.chunkAmount ?? ''}
          placeholder="base"
          onChange={(e) => onChange({ ...o, chunkAmount: e.target.value === '' ? undefined : Number(e.target.value) })}
        />
      </label>
      <label className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
        Extra principal $
        <input
          type="number"
          className="input-base tabular mt-0.5"
          value={o.monthlyExtraPrincipal ?? ''}
          placeholder="base"
          onChange={(e) => onChange({ ...o, monthlyExtraPrincipal: e.target.value === '' ? undefined : Number(e.target.value) })}
        />
      </label>
      <label className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
        Income +/− $
        <input
          type="number"
          className="input-base tabular mt-0.5"
          value={o.incomeDeltaMonthly ?? ''}
          placeholder="0"
          onChange={(e) => onChange({ ...o, incomeDeltaMonthly: e.target.value === '' ? undefined : Number(e.target.value) })}
        />
      </label>
    </div>
  );
}
