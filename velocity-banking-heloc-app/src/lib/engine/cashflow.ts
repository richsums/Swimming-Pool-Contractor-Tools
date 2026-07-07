import type {
  CashFlowSummary,
  Expense,
  ExpenseFrequency,
  HealthLevel,
  IncomeFrequency,
  IncomeProfile,
} from './types';
import { round2 } from './mortgage';

/** Convert a per-period income amount to a monthly amount. */
export function incomeToMonthly(amount: number, frequency: IncomeFrequency): number {
  switch (frequency) {
    case 'weekly':
      return (amount * 52) / 12;
    case 'biweekly':
      return (amount * 26) / 12;
    case 'semimonthly':
      return amount * 2;
    case 'monthly':
      return amount;
    case 'annual':
      return amount / 12;
  }
}

/** Convert a recurring expense amount to a monthly amount. */
export function expenseToMonthly(amount: number, frequency: ExpenseFrequency): number {
  switch (frequency) {
    case 'monthly':
      return amount;
    case 'quarterly':
      return amount / 3;
    case 'semiannual':
      return amount / 6;
    case 'annual':
      return amount / 12;
  }
}

/** Categories treated as debt payments for DTI purposes. */
export const DEBT_CATEGORIES = new Set([
  'Mortgage',
  'Auto Loan',
  'Credit Card',
  'Student Loan',
  'Child Support',
  'HELOC',
  'Personal Loan',
]);

export function isDebtExpense(e: Expense): boolean {
  return e.isDebt ?? DEBT_CATEGORIES.has(e.category);
}

export function totalMonthlyExpenses(expenses: Expense[]): number {
  return round2(
    expenses.reduce((s, e) => s + expenseToMonthly(e.amount, e.frequency), 0),
  );
}

export function monthlyDebtPayments(expenses: Expense[]): number {
  return round2(
    expenses
      .filter(isDebtExpense)
      .reduce((s, e) => s + expenseToMonthly(e.amount, e.frequency), 0),
  );
}

/** Full cash-flow summary for the profile. */
export function cashFlowSummary(
  income: IncomeProfile,
  expenses: Expense[],
): CashFlowSummary {
  const grossMonthly = round2(
    incomeToMonthly(income.gross, income.frequency) + income.additionalMonthly,
  );
  const netMonthly = round2(
    incomeToMonthly(income.net, income.frequency) + income.additionalMonthly,
  );
  const totalExpenses = totalMonthlyExpenses(expenses);
  const debtPayments = monthlyDebtPayments(expenses);
  const remaining = round2(netMonthly - totalExpenses);

  return {
    grossMonthlyIncome: grossMonthly,
    netMonthlyIncome: netMonthly,
    totalMonthlyExpenses: totalExpenses,
    monthlyDebtPayments: debtPayments,
    remainingCashFlow: remaining,
    savingsRatePct: netMonthly > 0 ? round2((remaining / netMonthly) * 100) : 0,
    dtiPct: grossMonthly > 0 ? round2((debtPayments / grossMonthly) * 100) : 0,
    expenseRatioPct: netMonthly > 0 ? round2((totalExpenses / netMonthly) * 100) : 0,
    financialMarginPct: netMonthly > 0 ? round2((remaining / netMonthly) * 100) : 0,
  };
}

/** DTI health bands used across the app (front-end qualifying conventions). */
export function dtiLevel(dtiPct: number): HealthLevel {
  if (dtiPct < 36) return 'healthy';
  if (dtiPct <= 43) return 'caution';
  return 'danger';
}

export function cashFlowLevel(remainingCashFlow: number, netMonthlyIncome: number): HealthLevel {
  if (remainingCashFlow <= 0) return 'danger';
  if (netMonthlyIncome > 0 && remainingCashFlow / netMonthlyIncome < 0.1) return 'caution';
  return 'healthy';
}

export function cltvLevel(cltv: number, lenderMaxPct: number): HealthLevel {
  if (cltv > lenderMaxPct) return 'danger';
  if (cltv > lenderMaxPct - 10) return 'caution';
  return 'healthy';
}

export function utilizationLevel(utilPct: number, maxUtilPct: number): HealthLevel {
  if (utilPct > maxUtilPct) return 'danger';
  if (utilPct > maxUtilPct * 0.85) return 'caution';
  return 'healthy';
}

export function emergencyFundLevel(fund: number, monthlyExpenses: number): HealthLevel {
  if (monthlyExpenses <= 0) return 'healthy';
  const months = fund / monthlyExpenses;
  if (months >= 3) return 'healthy';
  if (months >= 1) return 'caution';
  return 'danger';
}
