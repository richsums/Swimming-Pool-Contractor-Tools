'use client';

import { useAppStore, useHydrated } from '@/store/useAppStore';
import { useDerived } from '@/lib/useDerived';
import { Button, Card, Explain, PageHeader, PassFailList } from '@/components/ui';
import { downloadFile, toCsv } from '@/lib/export';
import { fmtDuration, fmtFutureDate, fmtMoney, fmtPct } from '@/lib/format';

export default function ReportsPage() {
  const hydrated = useHydrated();
  const { mortgage, heloc, velocity } = useAppStore();
  const { baseline, comparison, cashFlow, capacity, risk } = useDerived();

  if (!hydrated) return null;

  const exportAmortization = () => {
    const csv = toCsv(
      ['Month', 'Payment', 'Interest', 'Principal', 'Extra', 'Balance', 'Cumulative Interest'],
      baseline.rows.map((r) => [r.month, r.payment, r.interest, r.principal, r.extra, r.balance, r.cumulativeInterest]),
    );
    downloadFile('amortization-schedule.csv', csv);
  };

  const exportVelocity = () => {
    const csv = toCsv(
      [
        'Month', 'Mortgage Balance', 'HELOC Balance', 'Mortgage Interest', 'HELOC Interest',
        'Principal Paid', 'Chunk Applied', 'Cash Flow', 'Cash Reserves', 'Available Credit',
        'Utilization %', 'Equity', 'Net Worth', 'Cumulative Interest',
      ],
      comparison.velocity.months.map((m) => [
        m.month, m.mortgageBalance, m.helocBalance, m.mortgageInterest, m.helocInterest,
        m.principalPaid, m.chunkApplied, m.cashFlow, m.cashReserves, m.availableCredit,
        m.utilizationPct, m.equity, m.netWorth, m.cumulativeInterest,
      ]),
    );
    downloadFile('velocity-banking-timeline.csv', csv);
  };

  const exportSummary = () => {
    const rows: Array<[string, string | number]> = [
      ['Report generated', new Date().toLocaleDateString()],
      ['Mortgage balance', mortgage.currentBalance],
      ['Mortgage rate %', mortgage.annualRatePct],
      ['Home value', capacity.remainingEquity + mortgage.currentBalance],
      ['Current CLTV %', capacity.currentCltvPct],
      ['Max HELOC line', capacity.maxLine],
      ['Available HELOC credit', capacity.availableAfterPayoff],
      ['Gross monthly income', cashFlow.grossMonthlyIncome],
      ['Net monthly income', cashFlow.netMonthlyIncome],
      ['Monthly expenses', cashFlow.totalMonthlyExpenses],
      ['Monthly cash flow', cashFlow.remainingCashFlow],
      ['DTI %', cashFlow.dtiPct],
      ['Standard payoff (months)', baseline.months],
      ['Standard total interest', baseline.totalInterest],
      ['Velocity payoff (months)', comparison.velocity.failed ? 'does not complete' : comparison.velocity.payoffMonths],
      ['Velocity total interest', comparison.velocity.totalInterest],
      ['Velocity total fees', comparison.velocity.totalFees],
      ['Months saved', comparison.monthsSaved],
      ['Interest saved (net)', comparison.interestSaved],
      ['Break-even month', comparison.breakEvenMonth ?? 'never'],
      ['Risk score (0 best - 100 worst)', risk.riskScore],
      ['Qualification', risk.qualifies ? 'PASS' : 'FAIL'],
    ];
    downloadFile('financial-summary.csv', toCsv(['Metric', 'Value'], rows));
  };

  return (
    <div>
      <PageHeader
        title="Reports & Export"
        subtitle="Download your schedules as CSV (opens in Excel), or print this summary to PDF with your browser's print dialog."
      />

      <Card title="Exports" className="no-print">
        <div className="flex flex-wrap gap-3">
          <Button onClick={exportSummary}>Summary (CSV)</Button>
          <Button onClick={exportAmortization} variant="secondary">Amortization schedule (CSV)</Button>
          <Button onClick={exportVelocity} variant="secondary">Velocity timeline (CSV)</Button>
          <Button onClick={() => window.print()} variant="secondary">Print / Save as PDF</Button>
        </div>
        <Explain>
          CSV files open directly in Excel, Numbers, and Google Sheets. The print option produces a
          clean, chart-free summary suitable for sharing with a spouse, coach, or lender.
        </Explain>
      </Card>

      {/* Printable summary */}
      <div className="mt-4 space-y-4">
        <Card title="Financial Summary">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <dl className="space-y-2 text-sm">
              <SummaryRow label="Mortgage balance" value={fmtMoney(mortgage.currentBalance)} />
              <SummaryRow label="Mortgage rate" value={fmtPct(mortgage.annualRatePct, 2)} />
              <SummaryRow label="Current CLTV" value={fmtPct(capacity.currentCltvPct)} />
              <SummaryRow label={`Max HELOC line (${heloc.maxCltvPct}% CLTV)`} value={fmtMoney(capacity.maxLine)} />
              <SummaryRow label="Available HELOC credit" value={fmtMoney(capacity.availableAfterPayoff)} />
              <SummaryRow label="Remaining equity" value={fmtMoney(capacity.remainingEquity)} />
            </dl>
            <dl className="space-y-2 text-sm">
              <SummaryRow label="Net monthly income" value={fmtMoney(cashFlow.netMonthlyIncome)} />
              <SummaryRow label="Monthly expenses" value={fmtMoney(cashFlow.totalMonthlyExpenses)} />
              <SummaryRow label="Monthly cash flow" value={fmtMoney(cashFlow.remainingCashFlow)} />
              <SummaryRow label="Debt-to-income" value={fmtPct(cashFlow.dtiPct)} />
              <SummaryRow label="Savings rate" value={fmtPct(cashFlow.savingsRatePct)} />
              <SummaryRow label="Emergency fund" value={fmtMoney(velocity.emergencyFund)} />
            </dl>
          </div>
        </Card>

        <Card title="Payoff Comparison">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="text-left text-xs" style={{ color: 'var(--ink-muted)' }}>
                  <th className="pb-2 font-medium">Metric</th>
                  <th className="pb-2 font-medium">Standard</th>
                  <th className="pb-2 font-medium">Velocity Plan</th>
                </tr>
              </thead>
              <tbody className="tabular">
                <CompareRow label="Payoff date" a={fmtFutureDate(baseline.months)} b={comparison.velocity.failed ? 'does not complete' : fmtFutureDate(comparison.velocity.payoffMonths)} />
                <CompareRow label="Time to payoff" a={fmtDuration(baseline.months)} b={comparison.velocity.failed ? '—' : fmtDuration(comparison.velocity.payoffMonths)} />
                <CompareRow label="Total interest" a={fmtMoney(baseline.totalInterest)} b={fmtMoney(comparison.velocity.totalInterest)} />
                <CompareRow label="Fees" a="$0" b={fmtMoney(comparison.velocity.totalFees)} />
                <CompareRow label="Effective cost of borrowing" a={fmtPct(comparison.baselineEffectiveCostPct)} b={fmtPct(comparison.effectiveCostPct)} />
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm font-semibold">
            Net result: {comparison.interestSaved > 0 ? `${fmtMoney(comparison.interestSaved)} saved and ${fmtDuration(comparison.monthsSaved)} sooner.` : 'no net savings under current assumptions.'}
          </p>
        </Card>

        <Card title="Qualification Assessment">
          <PassFailList items={risk.passFail} />
          <p className="mt-3 text-sm font-semibold">
            Overall: {risk.qualifies ? '✓ PASS — the strategy is sustainable as modeled.' : '✕ FAIL — one or more criteria are not met.'}
          </p>
          <Explain>
            Generated by the Velocity Banking & HELOC Planner for educational purposes. Figures are
            projections based on your inputs — actual lender terms, rates, and underwriting will vary.
            This is not financial, lending, or tax advice.
          </Explain>
        </Card>
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b pb-1" style={{ borderColor: 'var(--hairline)' }}>
      <dt style={{ color: 'var(--ink-secondary)' }}>{label}</dt>
      <dd className="font-medium tabular">{value}</dd>
    </div>
  );
}

function CompareRow({ label, a, b }: { label: string; a: string; b: string }) {
  return (
    <tr className="border-t" style={{ borderColor: 'var(--hairline)' }}>
      <td className="py-1.5" style={{ color: 'var(--ink-secondary)' }}>{label}</td>
      <td className="py-1.5">{a}</td>
      <td className="py-1.5 font-medium">{b}</td>
    </tr>
  );
}
