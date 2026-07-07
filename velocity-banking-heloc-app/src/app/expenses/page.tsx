'use client';

import { useState } from 'react';
import { DEFAULT_CATEGORIES, useAppStore, useHydrated } from '@/store/useAppStore';
import { useDerived } from '@/lib/useDerived';
import { Button, Card, Explain, PageHeader, StatCard } from '@/components/ui';
import { fmtMoney } from '@/lib/format';
import { cashFlowLevel, expenseToMonthly, isDebtExpense } from '@/lib/engine';
import type { ExpenseFrequency } from '@/lib/engine';

const FREQ_OPTIONS: Array<{ value: ExpenseFrequency; label: string }> = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'semiannual', label: 'Semiannual' },
  { value: 'annual', label: 'Annual' },
];

export default function ExpensesPage() {
  const hydrated = useHydrated();
  const {
    expenses,
    customCategories,
    addExpense,
    updateExpense,
    removeExpense,
    addCategory,
  } = useAppStore();
  const { cashFlow } = useDerived();
  const [newCategory, setNewCategory] = useState('');

  if (!hydrated) return null;

  const categories = [...DEFAULT_CATEGORIES, ...customCategories];

  return (
    <div>
      <PageHeader
        title="Monthly Expenses"
        subtitle="List everything you spend. Quarterly and annual bills are automatically converted to monthly amounts. Rows in debt categories count toward your debt-to-income ratio."
      />

      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Monthly Expenses" value={fmtMoney(cashFlow.totalMonthlyExpenses)} />
        <StatCard label="Monthly Debt Payments" value={fmtMoney(cashFlow.monthlyDebtPayments)} tip="Mortgage, auto, credit card, student loan, and child support rows." />
        <StatCard label="Net Monthly Income" value={fmtMoney(cashFlow.netMonthlyIncome)} />
        <StatCard
          label="Remaining Cash Flow"
          value={fmtMoney(cashFlow.remainingCashFlow)}
          level={cashFlowLevel(cashFlow.remainingCashFlow, cashFlow.netMonthlyIncome)}
        />
      </div>

      <Card
        title={`Expense Rows (${expenses.length})`}
        action={<Button onClick={() => addExpense()}>+ Add expense</Button>}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs" style={{ color: 'var(--ink-muted)' }}>
                <th className="pb-2 pr-2 font-medium">Name</th>
                <th className="pb-2 pr-2 font-medium">Category</th>
                <th className="pb-2 pr-2 font-medium">Amount</th>
                <th className="pb-2 pr-2 font-medium">Frequency</th>
                <th className="pb-2 pr-2 font-medium">Required</th>
                <th className="pb-2 pr-2 font-medium">Due day</th>
                <th className="pb-2 pr-2 text-right font-medium">Monthly</th>
                <th className="pb-2 font-medium"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id} className="border-t" style={{ borderColor: 'var(--hairline)' }}>
                  <td className="py-1.5 pr-2">
                    <input
                      aria-label="Expense name"
                      className="input-base"
                      value={e.name}
                      placeholder="e.g. Groceries"
                      onChange={(ev) => updateExpense(e.id, { name: ev.target.value })}
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <select
                      aria-label="Category"
                      className="input-base"
                      value={e.category}
                      onChange={(ev) => updateExpense(e.id, { category: ev.target.value })}
                    >
                      {categories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      aria-label="Amount"
                      type="number"
                      min={0}
                      className="input-base tabular w-28"
                      value={e.amount}
                      onChange={(ev) => updateExpense(e.id, { amount: Number(ev.target.value) || 0 })}
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <select
                      aria-label="Frequency"
                      className="input-base"
                      value={e.frequency}
                      onChange={(ev) => updateExpense(e.id, { frequency: ev.target.value as ExpenseFrequency })}
                    >
                      {FREQ_OPTIONS.map((f) => (
                        <option key={f.value} value={f.value}>{f.label}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 pr-2 text-center">
                    <input
                      aria-label={`${e.name || 'Expense'} required`}
                      type="checkbox"
                      checked={e.required}
                      onChange={(ev) => updateExpense(e.id, { required: ev.target.checked })}
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      aria-label="Due day of month"
                      type="number"
                      min={1}
                      max={31}
                      className="input-base tabular w-16"
                      value={e.dueDay ?? ''}
                      onChange={(ev) =>
                        updateExpense(e.id, { dueDay: ev.target.value ? Number(ev.target.value) : undefined })
                      }
                    />
                  </td>
                  <td className="py-1.5 pr-2 text-right tabular font-medium">
                    {fmtMoney(expenseToMonthly(e.amount, e.frequency))}
                    {isDebtExpense(e) && (
                      <span className="ml-1 text-[10px]" style={{ color: 'var(--ink-muted)' }} title="Counts toward DTI">
                        DTI
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 text-right">
                    <button
                      aria-label={`Remove ${e.name || 'expense'}`}
                      onClick={() => removeExpense(e.id)}
                      className="rounded px-2 py-1 text-xs"
                      style={{ color: 'var(--critical-text)' }}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="new-category" className="mb-1 block text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Add a custom category
            </label>
            <input
              id="new-category"
              className="input-base w-56"
              value={newCategory}
              placeholder="e.g. Pet care"
              onChange={(ev) => setNewCategory(ev.target.value)}
            />
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              addCategory(newCategory.trim());
              setNewCategory('');
            }}
          >
            Add category
          </Button>
        </div>

        <Explain>
          Tip: don&apos;t list your mortgage payment here AND rely on the Mortgage page — keep one
          &ldquo;Mortgage&rdquo; row here matching your actual payment so cash flow and DTI are accurate.
          The velocity simulator uses its own &ldquo;bills paid from HELOC&rdquo; figure, which excludes the mortgage payment.
        </Explain>
      </Card>
    </div>
  );
}
