'use client';

import Link from 'next/link';
import { useAppStore, useHydrated } from '@/store/useAppStore';
import { useDerived } from '@/lib/useDerived';
import { Card, Explain, Gauge, HealthBadge, PageHeader, PassFailList, StatCard } from '@/components/ui';
import { PayoffChart } from '@/components/charts';
import { fmtDuration, fmtFutureDate, fmtMoney, fmtPct } from '@/lib/format';
import { cashFlowLevel, cltvLevel, dtiLevel } from '@/lib/engine';

export default function DashboardPage() {
  const hydrated = useHydrated();
  const { mortgage, velocity, heloc, dtiThresholdPct } = useAppStore();
  const derived = useDerived();

  if (!hydrated) return null;

  const { cashFlow, capacity, comparison, risk } = derived;
  const healthScore = Math.max(0, 100 - risk.riskScore);
  const scoreLevel = healthScore >= 75 ? 'healthy' : healthScore >= 50 ? 'caution' : 'danger';

  return (
    <div>
      <PageHeader
        title="Today's Financial Position"
        subtitle="A live snapshot of your mortgage, equity, cash flow, and what the velocity banking plan would change. Every number updates instantly as you edit your inputs."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Mortgage Balance" value={fmtMoney(mortgage.currentBalance)} sub={`${fmtPct(mortgage.annualRatePct, 2)} rate`} />
        <StatCard label="Available Equity" value={fmtMoney(capacity.remainingEquity)} sub={`Home value ${fmtMoney(derived.homeValue)}`} />
        <StatCard
          label="Available HELOC"
          value={fmtMoney(capacity.availableAfterPayoff)}
          sub={`at ${heloc.maxCltvPct}% CLTV`}
          tip="The credit remaining on a first-lien HELOC after it pays off your current mortgage."
        />
        <StatCard
          label="Monthly Cash Flow"
          value={fmtMoney(cashFlow.remainingCashFlow)}
          level={cashFlowLevel(cashFlow.remainingCashFlow, cashFlow.netMonthlyIncome)}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Gauge
          label="Debt-to-Income"
          valuePct={Math.min(100, (cashFlow.dtiPct / 60) * 100)}
          level={dtiLevel(cashFlow.dtiPct)}
          display={fmtPct(cashFlow.dtiPct)}
        />
        <Gauge
          label="Combined Loan-to-Value"
          valuePct={Math.min(100, capacity.currentCltvPct)}
          level={cltvLevel(capacity.currentCltvPct, heloc.maxCltvPct)}
          display={fmtPct(capacity.currentCltvPct)}
        />
        <Gauge
          label="Financial Health Score"
          valuePct={healthScore}
          level={scoreLevel}
          display={`${healthScore}`}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Payoff Outlook" className="lg:col-span-2">
          <PayoffChart baseline={comparison.baseline} velocity={comparison.velocity} />
          <Explain>
            The blue line is your mortgage on its current schedule. The green line is the same
            mortgage under your velocity plan — chunks from the HELOC knock the balance down in
            steps, and your monthly cash flow pays the HELOC (yellow) back between chunks.
          </Explain>
        </Card>

        <div className="space-y-4">
          <Card title="Payoff Comparison">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt style={{ color: 'var(--ink-secondary)' }}>Standard payoff</dt>
                <dd className="font-semibold tabular">{fmtFutureDate(comparison.baseline.months)}</dd>
              </div>
              <div className="flex justify-between">
                <dt style={{ color: 'var(--ink-secondary)' }}>Velocity payoff</dt>
                <dd className="font-semibold tabular">
                  {comparison.velocity.failed ? '—' : fmtFutureDate(comparison.velocity.payoffMonths)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt style={{ color: 'var(--ink-secondary)' }}>Time saved</dt>
                <dd className="font-semibold tabular">{fmtDuration(comparison.monthsSaved)}</dd>
              </div>
              <div className="flex justify-between">
                <dt style={{ color: 'var(--ink-secondary)' }}>Interest saved (net of fees)</dt>
                <dd className="font-semibold tabular" style={{ color: comparison.interestSaved > 0 ? 'var(--good-text)' : 'var(--critical-text)' }}>
                  {fmtMoney(comparison.interestSaved)}
                </dd>
              </div>
            </dl>
          </Card>

          <Card
            title="Risk Indicator"
            action={<HealthBadge level={risk.overallLevel} />}
          >
            {risk.warnings.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
                No risk conditions detected with your current inputs.
              </p>
            ) : (
              <ul className="space-y-1 text-sm">
                {risk.warnings.slice(0, 4).map((w) => (
                  <li key={w.id} className="flex items-center gap-2">
                    <HealthBadge level={w.level} text={w.level === 'danger' ? '✕' : '△'} />
                    <span>{w.title}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/velocity" className="mt-3 inline-block text-sm font-medium" style={{ color: 'var(--accent)' }}>
              Full risk analysis →
            </Link>
          </Card>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title={`Qualification Check (DTI ≤ ${dtiThresholdPct}%, CLTV ≤ ${heloc.maxCltvPct}%)`}>
          <PassFailList items={risk.passFail} />
        </Card>
        <Card title="Get Started">
          <ol className="list-decimal space-y-2 pl-5 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            <li><Link href="/profile" className="font-medium" style={{ color: 'var(--accent)' }}>Enter your income</Link> — takes about a minute.</li>
            <li><Link href="/expenses" className="font-medium" style={{ color: 'var(--accent)' }}>List monthly expenses</Link> — sample rows are provided to edit.</li>
            <li><Link href="/mortgage" className="font-medium" style={{ color: 'var(--accent)' }}>Add your mortgage & home value</Link>.</li>
            <li><Link href="/heloc" className="font-medium" style={{ color: 'var(--accent)' }}>Check HELOC qualification</Link>, then <Link href="/velocity" className="font-medium" style={{ color: 'var(--accent)' }}>run the simulator</Link>.</li>
          </ol>
          <Explain>
            This planner is an educational model. It does not replace lender underwriting or
            professional financial advice — it shows you the mechanics so you can ask better questions.
          </Explain>
        </Card>
      </div>
    </div>
  );
}
