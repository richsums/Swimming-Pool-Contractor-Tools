'use client';

import { useAppStore, useHydrated } from '@/store/useAppStore';
import { useDerived } from '@/lib/useDerived';
import { Card, Explain, PageHeader, NumberField, SelectField, StatCard } from '@/components/ui';
import { fmtMoney, fmtPct } from '@/lib/format';
import { cashFlowLevel, dtiLevel } from '@/lib/engine';
import type { IncomeFrequency } from '@/lib/engine';

const FREQUENCIES: Array<{ value: IncomeFrequency; label: string }> = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Biweekly (every 2 weeks)' },
  { value: 'semimonthly', label: 'Semi-monthly (twice a month)' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'annual', label: 'Annual' },
];

export default function ProfilePage() {
  const hydrated = useHydrated();
  const { income, setIncome } = useAppStore();
  const { cashFlow } = useDerived();

  if (!hydrated) return null;

  return (
    <div>
      <PageHeader
        title="Income & Financial Profile"
        subtitle="Enter what you earn. We convert everything to a monthly figure so the rest of the app can compare income against expenses and debt."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Your Income" className="lg:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Income frequency"
              value={income.frequency}
              onChange={(frequency) => setIncome({ frequency })}
              options={FREQUENCIES}
              tip="How often you are paid. Gross and net amounts below should match this frequency."
            />
            <div className="hidden sm:block" />
            <NumberField
              label="Gross income (before taxes)"
              value={income.gross}
              onChange={(gross) => setIncome({ gross })}
              prefix="$"
              min={0}
              tip="Your pay before taxes and deductions. Lenders use gross income for debt-to-income ratios."
            />
            <NumberField
              label="Net income (take-home)"
              value={income.net}
              onChange={(net) => setIncome({ net })}
              prefix="$"
              min={0}
              tip="What actually lands in your bank account. Velocity banking runs on net income."
            />
            <NumberField
              label="Additional monthly income"
              value={income.additionalMonthly}
              onChange={(additionalMonthly) => setIncome({ additionalMonthly })}
              prefix="$"
              min={0}
              tip="Side income, rental income, alimony received — anything reliable and monthly."
            />
          </div>
          {income.net > income.gross && income.gross > 0 && (
            <p role="alert" className="mt-3 text-xs" style={{ color: 'var(--warning-text)' }}>
              △ Net income is higher than gross — double-check these values.
            </p>
          )}
          <Explain>
            Gross income drives your debt-to-income ratio (what lenders check). Net income drives
            your monthly cash flow (what velocity banking actually uses). Both matter: you can pass
            a lender&apos;s DTI test and still have weak cash flow.
          </Explain>
        </Card>

        <div className="space-y-4">
          <StatCard label="Gross Monthly Income" value={fmtMoney(cashFlow.grossMonthlyIncome)} />
          <StatCard label="Net Monthly Income" value={fmtMoney(cashFlow.netMonthlyIncome)} />
          <StatCard
            label="Monthly Cash Flow"
            value={fmtMoney(cashFlow.remainingCashFlow)}
            sub="after all expenses"
            level={cashFlowLevel(cashFlow.remainingCashFlow, cashFlow.netMonthlyIncome)}
          />
          <StatCard
            label="Debt-to-Income"
            value={fmtPct(cashFlow.dtiPct)}
            sub="debt payments ÷ gross income"
            level={dtiLevel(cashFlow.dtiPct)}
          />
        </div>
      </div>
    </div>
  );
}
