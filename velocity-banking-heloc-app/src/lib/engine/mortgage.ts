import type { AmortizationResult, AmortizationRow } from './types';

/** Simulation cap: 50 years of monthly periods. */
export const MAX_MONTHS = 600;

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Fully amortized monthly payment (principal + interest).
 * Standard annuity formula: P * r / (1 - (1 + r)^-n)
 */
export function monthlyPayment(
  principal: number,
  annualRatePct: number,
  termMonths: number,
): number {
  if (principal <= 0 || termMonths <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / termMonths;
  return (principal * r) / (1 - Math.pow(1 + r, -termMonths));
}

/** Interest-only monthly payment. */
export function interestOnlyPayment(balance: number, annualRatePct: number): number {
  if (balance <= 0) return 0;
  return (balance * annualRatePct) / 100 / 12;
}

/** Monthly interest accrual on a balance. */
export function monthlyInterest(balance: number, annualRatePct: number): number {
  return interestOnlyPayment(balance, annualRatePct);
}

/** Daily interest accrual on a balance (365-day year). */
export function dailyInterest(balance: number, annualRatePct: number): number {
  if (balance <= 0) return 0;
  return (balance * annualRatePct) / 100 / 365;
}

/**
 * Number of months required to pay off a balance with a given payment.
 * Returns Infinity when the payment does not cover accruing interest.
 */
export function monthsToPayoff(
  balance: number,
  annualRatePct: number,
  payment: number,
): number {
  if (balance <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return Math.ceil(balance / payment);
  if (payment <= balance * r) return Infinity;
  return Math.ceil(-Math.log(1 - (balance * r) / payment) / Math.log(1 + r));
}

/**
 * Month-by-month amortization schedule.
 *
 * @param balance        starting balance
 * @param annualRatePct  annual rate, percent
 * @param payment        scheduled principal + interest payment
 * @param extraPrincipal additional principal applied every month
 */
export function amortize(
  balance: number,
  annualRatePct: number,
  payment: number,
  extraPrincipal = 0,
): AmortizationResult {
  const rows: AmortizationRow[] = [];
  let bal = balance;
  let totalInterest = 0;
  let totalPaid = 0;
  let month = 0;

  if (balance <= 0) {
    return { rows, months: 0, totalInterest: 0, totalPaid: 0, truncated: false };
  }

  const r = annualRatePct / 100 / 12;

  // Payment must cover interest or the loan never amortizes.
  if (payment + extraPrincipal <= balance * r) {
    return { rows, months: 0, totalInterest: 0, totalPaid: 0, truncated: true };
  }

  while (bal > 0.005 && month < MAX_MONTHS) {
    month += 1;
    const interest = bal * r;
    let principal = payment - interest;
    let extra = extraPrincipal;

    if (principal + extra >= bal) {
      // Final payment: pay off exactly.
      principal = Math.min(principal, bal);
      extra = Math.max(0, bal - principal);
    }

    bal = Math.max(0, bal - principal - extra);
    totalInterest += interest;
    totalPaid += interest + principal + extra;

    rows.push({
      month,
      payment: round2(interest + principal),
      interest: round2(interest),
      principal: round2(principal),
      extra: round2(extra),
      balance: round2(bal),
      cumulativeInterest: round2(totalInterest),
    });
  }

  return {
    rows,
    months: month,
    totalInterest: round2(totalInterest),
    totalPaid: round2(totalPaid),
    truncated: bal > 0.005,
  };
}

/** Add months to a date, returning a new Date. */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  d.setMonth(d.getMonth() + months);
  return d;
}
