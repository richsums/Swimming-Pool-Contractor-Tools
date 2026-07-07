import type {
  AmortizationResult,
  HelocCapacity,
  HelocConfig,
  MinPaymentRule,
} from './types';
import { amortize, interestOnlyPayment, monthlyPayment, round2 } from './mortgage';

/**
 * First-lien HELOC borrowing capacity.
 *
 * A first-lien HELOC replaces the existing mortgage, so the maximum line is
 * homeValue * maxCLTV and the opening balance is the mortgage payoff amount.
 */
export function helocCapacity(
  homeValue: number,
  maxCltvPct: number,
  mortgageBalance: number,
): HelocCapacity {
  const maxLine = Math.max(0, (homeValue * maxCltvPct) / 100);
  const availableAfterPayoff = maxLine - mortgageBalance;
  return {
    maxLine: round2(maxLine),
    availableAfterPayoff: round2(Math.max(0, availableAfterPayoff)),
    currentCltvPct: homeValue > 0 ? round2((mortgageBalance / homeValue) * 100) : 0,
    fullDrawCltvPct: homeValue > 0 ? round2((maxLine / homeValue) * 100) : 0,
    remainingEquity: round2(Math.max(0, homeValue - mortgageBalance)),
    qualifies: availableAfterPayoff >= 0 && maxLine > 0,
  };
}

/** Combined loan-to-value across any number of liens, percent. */
export function cltvPct(loanBalances: number[], homeValue: number): number {
  if (homeValue <= 0) return 0;
  const total = loanBalances.reduce((s, b) => s + b, 0);
  return round2((total / homeValue) * 100);
}

/** HELOC utilization, percent of the credit line. */
export function utilizationPct(balance: number, creditLine: number): number {
  if (creditLine <= 0) return 0;
  return round2((Math.max(0, balance) / creditLine) * 100);
}

/** Minimum monthly payment for a HELOC balance under the given rule. */
export function helocMinPayment(
  balance: number,
  annualRatePct: number,
  rule: MinPaymentRule,
  pctOfBalance = 1.5,
  fixedAmount = 0,
): number {
  if (balance <= 0) return 0;
  switch (rule) {
    case 'interest-only':
      return round2(interestOnlyPayment(balance, annualRatePct));
    case 'percent-of-balance':
      return round2(Math.max((balance * pctOfBalance) / 100, interestOnlyPayment(balance, annualRatePct)));
    case 'fixed-amount':
      return round2(Math.min(balance, Math.max(fixedAmount, interestOnlyPayment(balance, annualRatePct))));
  }
}

export interface HelocProjection {
  drawPeriodMonths: number;
  repaymentPeriodMonths: number;
  /** Payment during the draw period on the given balance */
  drawPeriodPayment: number;
  /** Fully amortized payment during the repayment period */
  repaymentPeriodPayment: number;
  /** Jump from draw payment to repayment payment (payment shock) */
  paymentShock: number;
  paymentShockPct: number;
  totalInterest: number;
  totalMonths: number;
  repaymentSchedule: AmortizationResult;
  upfrontCosts: number;
}

/**
 * Project a HELOC held at a constant balance through the draw period, then
 * amortized over the repayment period. This is the conservative "you drew it
 * and paid interest-only" scenario used for payment-shock analysis.
 */
export function helocProjection(balance: number, cfg: HelocConfig): HelocProjection {
  const drawMonths = Math.round(cfg.drawPeriodYears * 12);
  const repayMonths = Math.round(cfg.repaymentPeriodYears * 12);

  const drawPayment = cfg.interestOnlyDraw
    ? interestOnlyPayment(balance, cfg.annualRatePct)
    : helocMinPayment(balance, cfg.annualRatePct, cfg.minPaymentRule, cfg.minPaymentPct, cfg.minPaymentFixed);

  const repayPayment = monthlyPayment(balance, cfg.annualRatePct, repayMonths);
  const drawInterest = cfg.interestOnlyDraw
    ? interestOnlyPayment(balance, cfg.annualRatePct) * drawMonths
    : 0;

  const repaymentSchedule = amortize(balance, cfg.annualRatePct, repayPayment);
  const upfrontCosts =
    (balance * cfg.originationFeePct) / 100 + cfg.closingCosts;

  const totalInterest =
    (cfg.interestOnlyDraw ? drawInterest : 0) + repaymentSchedule.totalInterest;

  return {
    drawPeriodMonths: drawMonths,
    repaymentPeriodMonths: repayMonths,
    drawPeriodPayment: round2(drawPayment),
    repaymentPeriodPayment: round2(repayPayment),
    paymentShock: round2(repayPayment - drawPayment),
    paymentShockPct:
      drawPayment > 0 ? round2(((repayPayment - drawPayment) / drawPayment) * 100) : 0,
    totalInterest: round2(totalInterest),
    totalMonths: drawMonths + repaymentSchedule.months,
    repaymentSchedule,
    upfrontCosts: round2(upfrontCosts),
  };
}
