'use client';

import { useAppStore, useHydrated } from '@/store/useAppStore';
import { useDerived } from '@/lib/useDerived';
import {
  Card,
  Disclosure,
  Explain,
  NumberField,
  PageHeader,
  SelectField,
  StatCard,
  ToggleField,
} from '@/components/ui';
import { fmtFutureDate, fmtMoney, fmtMoney2, fmtPct } from '@/lib/format';
import { cltvLevel, helocMinPayment } from '@/lib/engine';
import type { MinPaymentRule } from '@/lib/engine';

const CLTV_OPTIONS = [70, 75, 80, 85, 90, 95].map((v) => ({
  value: String(v),
  label: `${v}%`,
}));

const PERIOD = (values: number[]) =>
  values.map((v) => ({ value: String(v), label: `${v} years` }));

const MIN_PAYMENT_RULES: Array<{ value: MinPaymentRule; label: string }> = [
  { value: 'interest-only', label: 'Interest only' },
  { value: 'percent-of-balance', label: 'Percentage of balance' },
  { value: 'fixed-amount', label: 'Fixed amount' },
];

export default function HelocPage() {
  const hydrated = useHydrated();
  const { heloc, mortgage, setHeloc } = useAppStore();
  const { capacity, projection, homeValue } = useDerived();

  if (!hydrated) return null;

  const line = Math.max(0, Math.min(heloc.desiredAmount || capacity.maxLine, capacity.maxLine));
  const drawnBalance = Math.min(mortgage.currentBalance, line);
  const monthlyInterestOnLine = helocMinPayment(drawnBalance, heloc.annualRatePct, 'interest-only');
  const minPayment = helocMinPayment(
    drawnBalance,
    heloc.annualRatePct,
    heloc.minPaymentRule,
    heloc.minPaymentPct,
    heloc.minPaymentFixed,
  );

  return (
    <div>
      <PageHeader
        title="First-Lien HELOC Calculator"
        subtitle="A first-lien HELOC replaces your mortgage entirely: it pays off the loan and becomes your first (and only) lien, with a credit line you can pay down and draw against."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Maximum HELOC Available"
          value={fmtMoney(capacity.maxLine)}
          sub={`${heloc.maxCltvPct}% of ${fmtMoney(homeValue)}`}
          tip="Home value × maximum CLTV. The largest credit line a lender at this CLTV would extend."
        />
        <StatCard
          label="Available Credit After Payoff"
          value={fmtMoney(capacity.availableAfterPayoff)}
          sub="line minus mortgage payoff"
        />
        <StatCard
          label="Current CLTV"
          value={fmtPct(capacity.currentCltvPct)}
          level={cltvLevel(capacity.currentCltvPct, heloc.maxCltvPct)}
          tip="Combined loan-to-value: all loans on the home divided by its value."
        />
        <StatCard label="Remaining Equity" value={fmtMoney(capacity.remainingEquity)} />
      </div>

      {!capacity.qualifies && (
        <p role="alert" className="mt-3 rounded-lg border p-3 text-sm" style={{ borderColor: 'var(--critical)', color: 'var(--critical-text)' }}>
          ✕ Your mortgage balance ({fmtMoney(mortgage.currentBalance)}) exceeds the maximum line at{' '}
          {heloc.maxCltvPct}% CLTV ({fmtMoney(capacity.maxLine)}). A first-lien HELOC can&apos;t pay off
          the mortgage under these terms — try a higher CLTV lender or revisit the home value.
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="HELOC Terms" className="lg:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <NumberField
              label="Desired HELOC amount"
              value={heloc.desiredAmount}
              onChange={(desiredAmount) => setHeloc({ desiredAmount })}
              prefix="$"
              min={0}
              tip="The credit line you want. Capped by the maximum available at your CLTV."
            />
            <SelectField
              label="Maximum CLTV"
              value={String(heloc.maxCltvPct)}
              onChange={(v) => setHeloc({ maxCltvPct: Number(v) })}
              options={CLTV_OPTIONS}
              tip="Lenders limit total borrowing against your home. 80% is the most common cap for first-lien HELOCs."
            />
            <NumberField label="Interest rate" value={heloc.annualRatePct} onChange={(annualRatePct) => setHeloc({ annualRatePct })} suffix="%" min={0} max={25} step={0.25} />
            <SelectField
              label="Rate type"
              value={heloc.rateType}
              onChange={(rateType) => setHeloc({ rateType })}
              options={[
                { value: 'variable', label: 'Variable (prime + margin)' },
                { value: 'fixed', label: 'Fixed' },
              ]}
            />
            {heloc.rateType === 'variable' && (
              <NumberField
                label="Margin over prime"
                value={heloc.variableMarginPct}
                onChange={(variableMarginPct) => setHeloc({ variableMarginPct })}
                suffix="%"
                min={-2}
                max={10}
                step={0.25}
                tip="Your rate = prime rate + this margin. It moves whenever the Fed moves."
              />
            )}
            <SelectField
              label="Draw period"
              value={String(heloc.drawPeriodYears)}
              onChange={(v) => setHeloc({ drawPeriodYears: Number(v) })}
              options={PERIOD([5, 10, 15, 20])}
              tip="Years you can borrow against the line, usually with interest-only minimum payments."
            />
            <SelectField
              label="Repayment period"
              value={String(heloc.repaymentPeriodYears)}
              onChange={(v) => setHeloc({ repaymentPeriodYears: Number(v) })}
              options={PERIOD([10, 15, 20, 25, 30])}
              tip="After the draw period ends, any balance amortizes over these years — payments jump."
            />
            <SelectField
              label="Minimum payment rule"
              value={heloc.minPaymentRule}
              onChange={(minPaymentRule) => setHeloc({ minPaymentRule })}
              options={MIN_PAYMENT_RULES}
            />
            {heloc.minPaymentRule === 'percent-of-balance' && (
              <NumberField label="Percent of balance / mo" value={heloc.minPaymentPct} onChange={(minPaymentPct) => setHeloc({ minPaymentPct })} suffix="%" min={0.1} max={10} step={0.1} />
            )}
            {heloc.minPaymentRule === 'fixed-amount' && (
              <NumberField label="Fixed minimum payment" value={heloc.minPaymentFixed} onChange={(minPaymentFixed) => setHeloc({ minPaymentFixed })} prefix="$" min={0} />
            )}
          </div>

          <div className="mt-2">
            <ToggleField
              label="Interest-only payments during draw period"
              value={heloc.interestOnlyDraw}
              onChange={(interestOnlyDraw) => setHeloc({ interestOnlyDraw })}
            />
          </div>

          <Disclosure label="Fees & draw limits">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumberField label="Origination fee" value={heloc.originationFeePct} onChange={(originationFeePct) => setHeloc({ originationFeePct })} suffix="%" min={0} max={5} step={0.25} />
              <NumberField label="Annual fee" value={heloc.annualFee} onChange={(annualFee) => setHeloc({ annualFee })} prefix="$" min={0} />
              <NumberField label="Closing costs" value={heloc.closingCosts} onChange={(closingCosts) => setHeloc({ closingCosts })} prefix="$" min={0} />
              <NumberField label="Minimum draw" value={heloc.minimumDraw} onChange={(minimumDraw) => setHeloc({ minimumDraw })} prefix="$" min={0} />
              <NumberField label="Maximum draw" value={heloc.maximumDraw} onChange={(maximumDraw) => setHeloc({ maximumDraw })} prefix="$" min={0} tip="0 means no per-draw limit." />
            </div>
          </Disclosure>

          <Explain>
            Why &ldquo;first-lien&rdquo;? A regular (second-lien) HELOC sits behind your mortgage. A
            first-lien HELOC pays the mortgage off and takes its place, so your whole housing debt
            becomes one flexible line — that flexibility is what velocity banking uses.
          </Explain>
        </Card>

        <div className="space-y-4">
          <StatCard
            label="Monthly Interest on Payoff Balance"
            value={fmtMoney2(monthlyInterestOnLine)}
            sub={`on ${fmtMoney(drawnBalance)} drawn`}
          />
          <StatCard label="Minimum Monthly Payment" value={fmtMoney2(minPayment)} sub={`rule: ${heloc.minPaymentRule.replace(/-/g, ' ')}`} />
          <StatCard
            label="Repayment-Period Payment"
            value={fmtMoney2(projection.repaymentPeriodPayment)}
            sub={`after year ${heloc.drawPeriodYears}; +${fmtPct(projection.paymentShockPct, 0)} jump`}
            tip="If you carried the full balance to the end of the draw period, this is the amortized payment you'd face."
          />
          <StatCard label="Est. Total Interest (worst case)" value={fmtMoney(projection.totalInterest)} sub="balance held through draw period" />
          <StatCard label="HELOC Payoff Date (worst case)" value={fmtFutureDate(projection.totalMonths)} sub="minimum payments only" />
          <StatCard label="Upfront Costs" value={fmtMoney(projection.upfrontCosts)} sub="origination + closing" />
        </div>
      </div>
    </div>
  );
}
