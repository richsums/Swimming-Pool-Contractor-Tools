'use client';

import { useAppStore, useHydrated } from '@/store/useAppStore';
import { useDerived, principalAndInterest } from '@/lib/useDerived';
import {
  Card,
  Disclosure,
  Explain,
  NumberField,
  PageHeader,
  SelectField,
  StatCard,
  TextField,
  ToggleField,
} from '@/components/ui';
import { fmtDuration, fmtFutureDate, fmtMoney, fmtMoney2, fmtPct } from '@/lib/format';
import type { MortgageType, PaymentFrequency } from '@/lib/engine';

const MORTGAGE_TYPES: Array<{ value: MortgageType; label: string }> = [
  { value: '30-fixed', label: '30-year fixed' },
  { value: '20-fixed', label: '20-year fixed' },
  { value: '15-fixed', label: '15-year fixed' },
  { value: '10-fixed', label: '10-year fixed' },
  { value: 'arm', label: 'ARM (adjustable)' },
  { value: 'interest-only', label: 'Interest only' },
  { value: 'custom', label: 'Custom' },
];

const PAYMENT_FREQUENCIES: Array<{ value: PaymentFrequency; label: string }> = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'biweekly', label: 'Biweekly' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'custom', label: 'Custom' },
];

export default function MortgagePage() {
  const hydrated = useHydrated();
  const { mortgage, property, setMortgage, setProperty } = useAppStore();
  const { baseline } = useDerived();

  if (!hydrated) return null;

  const pAndI = principalAndInterest(mortgage);

  return (
    <div>
      <PageHeader
        title="Mortgage & Home"
        subtitle="Your current loan and property details. These drive the amortization baseline every strategy is compared against."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Mortgage Information" className="lg:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <NumberField label="Original loan amount" value={mortgage.originalAmount} onChange={(originalAmount) => setMortgage({ originalAmount })} prefix="$" min={0} />
            <NumberField
              label="Current balance"
              value={mortgage.currentBalance}
              onChange={(currentBalance) => setMortgage({ currentBalance })}
              prefix="$"
              min={0}
              tip="The payoff amount on your latest statement. This is what a first-lien HELOC would need to pay off."
            />
            <NumberField label="Interest rate" value={mortgage.annualRatePct} onChange={(annualRatePct) => setMortgage({ annualRatePct })} suffix="%" min={0} max={25} step={0.125} />
            <SelectField label="Mortgage type" value={mortgage.type} onChange={(type) => setMortgage({ type })} options={MORTGAGE_TYPES} />
            <NumberField
              label="Current monthly payment"
              value={mortgage.monthlyPayment}
              onChange={(monthlyPayment) => setMortgage({ monthlyPayment })}
              prefix="$"
              min={0}
              tip="The total amount you actually pay each month, including escrow if your lender collects it."
            />
            <NumberField
              label="Remaining term"
              value={mortgage.remainingTermMonths}
              onChange={(remainingTermMonths) => setMortgage({ remainingTermMonths })}
              suffix="mos"
              min={0}
              max={600}
            />
          </div>

          <div className="mt-4">
            <ToggleField
              label="Escrow included in payment (taxes & insurance)"
              value={mortgage.escrowIncluded}
              onChange={(escrowIncluded) => setMortgage({ escrowIncluded })}
              tip="If your lender collects property taxes and insurance with your payment, turn this on and break it out below so we can isolate principal + interest."
            />
            {mortgage.escrowIncluded && (
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <NumberField label="Property taxes / mo" value={mortgage.propertyTaxesMonthly} onChange={(propertyTaxesMonthly) => setMortgage({ propertyTaxesMonthly })} prefix="$" min={0} />
                <NumberField label="Insurance / mo" value={mortgage.insuranceMonthly} onChange={(insuranceMonthly) => setMortgage({ insuranceMonthly })} prefix="$" min={0} />
                <NumberField label="PMI / mo" value={mortgage.pmiMonthly} onChange={(pmiMonthly) => setMortgage({ pmiMonthly })} prefix="$" min={0} />
              </div>
            )}
          </div>

          <Disclosure label="Extra payments & frequency">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <NumberField
                label="Extra principal each month"
                value={mortgage.extraPrincipalMonthly}
                onChange={(extraPrincipalMonthly) => setMortgage({ extraPrincipalMonthly })}
                prefix="$"
                min={0}
                tip="Any amount you already add to principal every month, outside the velocity strategy."
              />
              <SelectField label="Payment frequency" value={mortgage.paymentFrequency} onChange={(paymentFrequency) => setMortgage({ paymentFrequency })} options={PAYMENT_FREQUENCIES} />
            </div>
          </Disclosure>

          <Explain>
            Principal + interest is what amortization math uses: your payment of{' '}
            {fmtMoney2(mortgage.monthlyPayment)} minus escrow leaves {fmtMoney2(pAndI)} going to the
            loan itself. Escrow (taxes, insurance, PMI) continues regardless of strategy, so we keep
            it separate everywhere.
          </Explain>
        </Card>

        <div className="space-y-4">
          <StatCard label="Principal + Interest" value={fmtMoney2(pAndI)} sub="isolated from escrow" />
          <StatCard label="Standard Payoff" value={fmtFutureDate(baseline.months)} sub={fmtDuration(baseline.months)} />
          <StatCard label="Interest Remaining" value={fmtMoney(baseline.totalInterest)} sub="if you change nothing" />
          {baseline.truncated && (
            <p role="alert" className="text-xs" style={{ color: 'var(--critical-text)' }}>
              ⚠ The current payment doesn&apos;t cover monthly interest, so the loan never pays off.
              Check the payment and escrow breakdown.
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Property Information" className="lg:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <NumberField
              label="Home appraised value"
              value={property.appraisedValue}
              onChange={(appraisedValue) => setProperty({ appraisedValue })}
              prefix="$"
              min={0}
              tip="The value a lender would use. If you haven't had a recent appraisal, use your best market estimate."
            />
            <NumberField label="Estimated market value" value={property.marketValue} onChange={(marketValue) => setProperty({ marketValue })} prefix="$" min={0} />
            <NumberField label="Purchase price" value={property.purchasePrice} onChange={(purchasePrice) => setProperty({ purchasePrice })} prefix="$" min={0} />
            <NumberField
              label="Annual appreciation rate"
              value={property.appreciationRatePct}
              onChange={(appreciationRatePct) => setProperty({ appreciationRatePct })}
              suffix="%"
              min={-10}
              max={20}
              step={0.5}
              tip="Long-run US average is roughly 3–4% per year. Used to project equity growth."
            />
            <TextField label="State" value={property.state} onChange={(state) => setProperty({ state })} placeholder="e.g. TX" />
            <TextField label="County" value={property.county} onChange={(county) => setProperty({ county })} placeholder="optional" />
          </div>
        </Card>

        <StatCard
          label="Current Equity"
          value={fmtMoney(Math.max(0, (property.appraisedValue || property.marketValue) - mortgage.currentBalance))}
          sub={`${fmtPct(
            property.appraisedValue > 0
              ? ((property.appraisedValue - mortgage.currentBalance) / property.appraisedValue) * 100
              : 0,
          )} of home value`}
        />
      </div>
    </div>
  );
}
