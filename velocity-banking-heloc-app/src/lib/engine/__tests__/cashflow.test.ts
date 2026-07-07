import { describe, expect, it } from 'vitest';
import {
  cashFlowLevel,
  cashFlowSummary,
  cltvLevel,
  dtiLevel,
  emergencyFundLevel,
  expenseToMonthly,
  incomeToMonthly,
  monthlyDebtPayments,
  totalMonthlyExpenses,
  utilizationLevel,
} from '../cashflow';
import type { Expense, IncomeProfile } from '../types';

const expenses: Expense[] = [
  { id: '1', name: 'Mortgage', category: 'Mortgage', amount: 1800, frequency: 'monthly', required: true },
  { id: '2', name: 'Car', category: 'Auto Loan', amount: 450, frequency: 'monthly', required: true },
  { id: '3', name: 'Groceries', category: 'Food', amount: 700, frequency: 'monthly', required: true },
  { id: '4', name: 'Insurance', category: 'Insurance', amount: 1200, frequency: 'semiannual', required: true },
  { id: '5', name: 'Streaming', category: 'Subscriptions', amount: 300, frequency: 'annual', required: false },
];

const income: IncomeProfile = {
  gross: 4000,
  net: 3100,
  additionalMonthly: 500,
  frequency: 'biweekly',
};

describe('incomeToMonthly', () => {
  it('converts each frequency', () => {
    expect(incomeToMonthly(1000, 'weekly')).toBeCloseTo(4333.33, 2);
    expect(incomeToMonthly(1000, 'biweekly')).toBeCloseTo(2166.67, 2);
    expect(incomeToMonthly(1000, 'semimonthly')).toBe(2000);
    expect(incomeToMonthly(1000, 'monthly')).toBe(1000);
    expect(incomeToMonthly(12_000, 'annual')).toBe(1000);
  });
});

describe('expenseToMonthly', () => {
  it('converts each frequency', () => {
    expect(expenseToMonthly(300, 'monthly')).toBe(300);
    expect(expenseToMonthly(300, 'quarterly')).toBe(100);
    expect(expenseToMonthly(300, 'semiannual')).toBe(50);
    expect(expenseToMonthly(1200, 'annual')).toBe(100);
  });
});

describe('expense aggregation', () => {
  it('totals all expenses normalized to monthly', () => {
    // 1800 + 450 + 700 + 200 + 25 = 3175
    expect(totalMonthlyExpenses(expenses)).toBe(3175);
  });

  it('counts only debt categories toward debt payments', () => {
    // Mortgage 1800 + Auto 450
    expect(monthlyDebtPayments(expenses)).toBe(2250);
  });

  it('honors the explicit isDebt override', () => {
    const custom: Expense[] = [
      { id: 'x', name: 'Loan from family', category: 'Other', amount: 200, frequency: 'monthly', required: true, isDebt: true },
    ];
    expect(monthlyDebtPayments(custom)).toBe(200);
  });
});

describe('cashFlowSummary', () => {
  it('computes the full summary', () => {
    const s = cashFlowSummary(income, expenses);
    // biweekly 4000 → 8666.67 + 500 = 9166.67 gross
    expect(s.grossMonthlyIncome).toBeCloseTo(9166.67, 2);
    // biweekly 3100 → 6716.67 + 500 = 7216.67 net
    expect(s.netMonthlyIncome).toBeCloseTo(7216.67, 2);
    expect(s.totalMonthlyExpenses).toBe(3175);
    expect(s.remainingCashFlow).toBeCloseTo(4041.67, 2);
    // DTI = 2250 / 9166.67 ≈ 24.55%
    expect(s.dtiPct).toBeCloseTo(24.55, 1);
    expect(s.savingsRatePct).toBeGreaterThan(0);
  });

  it('handles zero income safely', () => {
    const s = cashFlowSummary(
      { gross: 0, net: 0, additionalMonthly: 0, frequency: 'monthly' },
      expenses,
    );
    expect(s.dtiPct).toBe(0);
    expect(s.savingsRatePct).toBe(0);
    expect(s.remainingCashFlow).toBe(-3175);
  });
});

describe('health levels', () => {
  it('bands DTI at 36/43', () => {
    expect(dtiLevel(30)).toBe('healthy');
    expect(dtiLevel(40)).toBe('caution');
    expect(dtiLevel(47)).toBe('danger');
  });

  it('bands cash flow', () => {
    expect(cashFlowLevel(-100, 5000)).toBe('danger');
    expect(cashFlowLevel(300, 5000)).toBe('caution');
    expect(cashFlowLevel(1000, 5000)).toBe('healthy');
  });

  it('bands CLTV relative to the lender max', () => {
    expect(cltvLevel(60, 80)).toBe('healthy');
    expect(cltvLevel(75, 80)).toBe('caution');
    expect(cltvLevel(85, 80)).toBe('danger');
  });

  it('bands utilization relative to the cap', () => {
    expect(utilizationLevel(50, 80)).toBe('healthy');
    expect(utilizationLevel(70, 80)).toBe('caution');
    expect(utilizationLevel(85, 80)).toBe('danger');
  });

  it('bands emergency fund by months of expenses', () => {
    expect(emergencyFundLevel(15_000, 3000)).toBe('healthy');
    expect(emergencyFundLevel(4000, 3000)).toBe('caution');
    expect(emergencyFundLevel(1000, 3000)).toBe('danger');
  });
});
