'use client';

import { useAppStore, useHydrated } from '@/store/useAppStore';
import { useDerived } from '@/lib/useDerived';
import {
  Card,
  Disclosure,
  Explain,
  HealthBadge,
  NumberField,
  PageHeader,
  PassFailList,
  SelectField,
  StatCard,
} from '@/components/ui';
import { InterestChart, NetWorthChart, PayoffChart } from '@/components/charts';
import { fmtDuration, fmtFutureDate, fmtMoney, fmtPct } from '@/lib/format';
import type { ChunkFrequency, MortgageStrategy } from '@/lib/engine';

const CHUNK_FREQUENCIES: Array<{ value: ChunkFrequency; label: string }> = [
  { value: 'one-time', label: 'One time' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'semiannual', label: 'Semiannual' },
  { value: 'annual', label: 'Annual' },
];

const STRATEGIES: Array<{ value: MortgageStrategy; label: string }> = [
  { value: 'normal', label: 'Normal payment only' },
  { value: 'extra-principal', label: 'Extra principal each month' },
  { value: 'chunk', label: 'Chunk payments from HELOC' },
  { value: 'hybrid', label: 'Hybrid (chunks + extra principal)' },
];

export default function VelocityPage() {
  const hydrated = useHydrated();
  const { velocity, setVelocity, heloc } = useAppStore();
  const { comparison, risk, simInputs, cashFlow } = useDerived();

  if (!hydrated) return null;

  const v = comparison.velocity;
  const planCashFlow =
    velocity.monthlyIncomeToHeloc - velocity.monthlyBillsFromHeloc - simInputs.mortgagePayment;

  return (
    <div>
      <PageHeader
        title="Velocity Banking Simulator"
        subtitle="Month-by-month simulation: income parks in the HELOC, bills come out of it, and periodic chunks knock down the mortgage. The engine tracks every dollar of interest on both sides."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Strategy Inputs">
          <div className="space-y-4">
            <SelectField
              label="Mortgage payment strategy"
              value={velocity.strategy}
              onChange={(strategy) => setVelocity({ strategy })}
              options={STRATEGIES}
              tip="Chunk payments use the HELOC. Extra principal pays from cash flow. Hybrid does both."
            />
            <NumberField
              label="Monthly income deposited into HELOC"
              value={velocity.monthlyIncomeToHeloc}
              onChange={(monthlyIncomeToHeloc) => setVelocity({ monthlyIncomeToHeloc })}
              prefix="$"
              min={0}
              tip="Usually your full net income — parking it against the balance reduces average daily interest."
            />
            <NumberField
              label="Monthly bills paid from HELOC"
              value={velocity.monthlyBillsFromHeloc}
              onChange={(monthlyBillsFromHeloc) => setVelocity({ monthlyBillsFromHeloc })}
              prefix="$"
              min={0}
              tip="All living expenses EXCEPT the mortgage payment, which the simulator handles separately."
            />
            {(velocity.strategy === 'chunk' || velocity.strategy === 'hybrid') && (
              <>
                <NumberField
                  label="Chunk payment amount"
                  value={velocity.chunkAmount}
                  onChange={(chunkAmount) => setVelocity({ chunkAmount })}
                  prefix="$"
                  min={0}
                  tip="A lump sum moved from the HELOC onto the mortgage principal."
                />
                <SelectField
                  label="Chunk frequency"
                  value={velocity.chunkFrequency}
                  onChange={(chunkFrequency) => setVelocity({ chunkFrequency })}
                  options={CHUNK_FREQUENCIES}
                />
              </>
            )}
            {(velocity.strategy === 'extra-principal' || velocity.strategy === 'hybrid') && (
              <NumberField
                label="Monthly extra principal"
                value={velocity.monthlyExtraPrincipal}
                onChange={(monthlyExtraPrincipal) => setVelocity({ monthlyExtraPrincipal })}
                prefix="$"
                min={0}
              />
            )}
            <NumberField
              label="Emergency fund"
              value={velocity.emergencyFund}
              onChange={(emergencyFund) => setVelocity({ emergencyFund })}
              prefix="$"
              min={0}
              tip="Cash kept OUT of the strategy as a safety buffer."
            />
            <NumberField
              label="Maximum HELOC utilization"
              value={velocity.maxUtilizationPct}
              onChange={(maxUtilizationPct) => setVelocity({ maxUtilizationPct })}
              suffix="%"
              min={10}
              max={100}
              tip="The simulator never chunks past this share of the credit line — headroom for emergencies. 80% is the default."
            />

            <Disclosure label="Future assumptions (income, expenses, rates)">
              <div className="space-y-4">
                <NumberField label="Annual income growth" value={velocity.incomeGrowthPct} onChange={(incomeGrowthPct) => setVelocity({ incomeGrowthPct })} suffix="%" min={-10} max={20} step={0.5} />
                <NumberField label="Annual expense growth (inflation)" value={velocity.expenseGrowthPct} onChange={(expenseGrowthPct) => setVelocity({ expenseGrowthPct })} suffix="%" min={-5} max={20} step={0.5} />
                <NumberField
                  label="HELOC rate drift per year"
                  value={velocity.rateIncreasePctPerYear}
                  onChange={(rateIncreasePctPerYear) => setVelocity({ rateIncreasePctPerYear })}
                  suffix="pts"
                  min={-5}
                  max={5}
                  step={0.25}
                  tip="Stress-test a rising rate environment. +0.5 means the HELOC rate climbs half a point every year."
                />
                <NumberField label="Maximum HELOC rate cap" value={velocity.maxHelocRatePct} onChange={(maxHelocRatePct) => setVelocity({ maxHelocRatePct })} suffix="%" min={heloc.annualRatePct} max={25} />
              </div>
            </Disclosure>
          </div>

          <Explain>
            Your plan&apos;s monthly cash flow is {fmtMoney(planCashFlow)} (income in, bills and
            mortgage payment out). That&apos;s the fuel: it pays each chunk back down. Bigger positive
            cash flow → faster recovery → more frequent chunks are sustainable.
          </Explain>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {v.failed && (
            <p role="alert" className="rounded-lg border p-3 text-sm" style={{ borderColor: 'var(--critical)', color: 'var(--critical-text)' }}>
              ✕ Strategy fails as modeled: {v.failureReason}
            </p>
          )}

          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label="Standard Payoff" value={fmtFutureDate(comparison.baseline.months)} sub={fmtDuration(comparison.baseline.months)} />
            <StatCard
              label="Velocity Payoff"
              value={v.failed ? '—' : fmtFutureDate(v.payoffMonths)}
              sub={v.failed ? 'does not complete' : fmtDuration(v.payoffMonths)}
              level={v.failed ? 'danger' : 'healthy'}
            />
            <StatCard label="Time Saved" value={fmtDuration(comparison.monthsSaved)} sub={`${comparison.yearsSaved.toFixed(1)} years`} />
            <StatCard
              label="Interest Saved"
              value={fmtMoney(comparison.interestSaved)}
              sub="net of all HELOC fees"
              level={comparison.interestSaved > 0 ? 'healthy' : 'danger'}
            />
          </div>

          <Card title="Balances Over Time">
            <PayoffChart baseline={comparison.baseline} velocity={v} />
          </Card>

          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label="Total Interest (velocity)" value={fmtMoney(v.totalInterest)} sub={`${fmtMoney(v.totalHelocInterest)} of it is HELOC interest`} />
            <StatCard label="Total Interest (standard)" value={fmtMoney(comparison.baseline.totalInterest)} />
            <StatCard
              label="Break-Even"
              value={comparison.breakEvenMonth ? fmtDuration(comparison.breakEvenMonth) : '—'}
              sub={comparison.breakEvenMonth ? fmtFutureDate(comparison.breakEvenMonth) : 'never'}
              tip="When cumulative velocity costs (interest + fees) drop below what the standard path would have cost."
            />
            <StatCard
              label="Effective Cost of Borrowing"
              value={fmtPct(comparison.effectiveCostPct)}
              sub={`standard: ${fmtPct(comparison.baselineEffectiveCostPct)}`}
              tip="Total interest + fees as a share of today's balance. Lower is better."
            />
            <StatCard label="Peak HELOC Balance" value={fmtMoney(v.peakHelocBalance)} sub={`${fmtPct(v.peakUtilizationPct)} of line`} />
            <StatCard label="Monthly Disposable Income" value={fmtMoney(Math.max(0, cashFlow.remainingCashFlow))} sub="from your full budget" />
            <StatCard label="Total Fees" value={fmtMoney(v.totalFees)} sub="origination, closing, annual" />
            <StatCard label="Lifetime Savings" value={fmtMoney(Math.max(0, comparison.interestSaved))} sub="kept instead of paid" />
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Cumulative Interest: Standard vs Velocity">
          <InterestChart baseline={comparison.baseline} velocity={v} />
          <Explain>
            The gap between the two lines is your savings building month by month. If the velocity
            line ever sits above the standard line, the HELOC is costing more than it saves.
          </Explain>
        </Card>
        <Card title="Equity & Net Worth Growth">
          <NetWorthChart velocity={v} />
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Pass / Fail Assessment" action={<HealthBadge level={risk.overallLevel} />}>
          <PassFailList items={risk.passFail} />
        </Card>

        <Card title={`Risk Analysis (${risk.warnings.length} finding${risk.warnings.length === 1 ? '' : 's'})`}>
          {risk.warnings.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
              ✓ No risk conditions detected. Re-check after any change to income, rates, or chunk size.
            </p>
          ) : (
            <ul className="space-y-4">
              {risk.warnings.map((w) => (
                <li key={w.id} className="border-b pb-3 last:border-0" style={{ borderColor: 'var(--hairline)' }}>
                  <div className="flex items-center gap-2">
                    <HealthBadge level={w.level} />
                    <p className="text-sm font-semibold">{w.title}</p>
                  </div>
                  <dl className="mt-2 space-y-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    <div><dt className="inline font-semibold">Why: </dt><dd className="inline">{w.why}</dd></div>
                    <div><dt className="inline font-semibold">Impact: </dt><dd className="inline">{w.impact}</dd></div>
                    <div><dt className="inline font-semibold">Improve: </dt><dd className="inline">{w.improve}</dd></div>
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
