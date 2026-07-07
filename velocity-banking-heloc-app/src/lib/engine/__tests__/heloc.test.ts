import { describe, expect, it } from 'vitest';
import {
  cltvPct,
  helocCapacity,
  helocMinPayment,
  helocProjection,
  utilizationPct,
} from '../heloc';
import type { HelocConfig } from '../types';

const baseConfig: HelocConfig = {
  desiredAmount: 100_000,
  maxCltvPct: 80,
  annualRatePct: 8,
  rateType: 'variable',
  variableMarginPct: 0.5,
  interestOnlyDraw: true,
  drawPeriodYears: 10,
  repaymentPeriodYears: 20,
  originationFeePct: 1,
  annualFee: 75,
  closingCosts: 500,
  minimumDraw: 0,
  maximumDraw: 0,
  minPaymentRule: 'interest-only',
  minPaymentPct: 1.5,
  minPaymentFixed: 100,
};

describe('helocCapacity (first-lien)', () => {
  it('computes max line, available credit, CLTV and equity', () => {
    const cap = helocCapacity(400_000, 80, 250_000);
    expect(cap.maxLine).toBe(320_000);
    expect(cap.availableAfterPayoff).toBe(70_000);
    expect(cap.currentCltvPct).toBe(62.5);
    expect(cap.fullDrawCltvPct).toBe(80);
    expect(cap.remainingEquity).toBe(150_000);
    expect(cap.qualifies).toBe(true);
  });

  it('fails qualification when mortgage exceeds the allowed line', () => {
    const cap = helocCapacity(300_000, 70, 250_000);
    expect(cap.qualifies).toBe(false);
    expect(cap.availableAfterPayoff).toBe(0);
  });

  it('handles zero home value', () => {
    const cap = helocCapacity(0, 80, 100_000);
    expect(cap.maxLine).toBe(0);
    expect(cap.qualifies).toBe(false);
  });
});

describe('cltvPct / utilizationPct', () => {
  it('combines multiple liens', () => {
    expect(cltvPct([200_000, 50_000], 400_000)).toBe(62.5);
  });

  it('returns 0 for zero home value or line', () => {
    expect(cltvPct([100_000], 0)).toBe(0);
    expect(utilizationPct(50_000, 0)).toBe(0);
  });

  it('computes utilization', () => {
    expect(utilizationPct(40_000, 100_000)).toBe(40);
  });
});

describe('helocMinPayment', () => {
  it('interest-only rule', () => {
    expect(helocMinPayment(60_000, 8, 'interest-only')).toBe(400);
  });

  it('percent-of-balance rule uses at least interest', () => {
    expect(helocMinPayment(60_000, 8, 'percent-of-balance', 1.5)).toBe(900);
    // 0.1% of balance would be less than interest — interest wins.
    expect(helocMinPayment(60_000, 8, 'percent-of-balance', 0.1)).toBe(400);
  });

  it('fixed-amount rule never drops below interest and never exceeds balance', () => {
    expect(helocMinPayment(60_000, 8, 'fixed-amount', 0, 250)).toBe(400);
    expect(helocMinPayment(60_000, 8, 'fixed-amount', 0, 700)).toBe(700);
    expect(helocMinPayment(100, 8, 'fixed-amount', 0, 700)).toBe(100);
  });

  it('returns 0 for zero balance', () => {
    expect(helocMinPayment(0, 8, 'interest-only')).toBe(0);
  });
});

describe('helocProjection', () => {
  it('projects interest-only draw then amortized repayment', () => {
    const p = helocProjection(80_000, baseConfig);
    expect(p.drawPeriodMonths).toBe(120);
    expect(p.repaymentPeriodMonths).toBe(240);
    // Interest-only at 8% on $80k = $533.33
    expect(p.drawPeriodPayment).toBeCloseTo(533.33, 2);
    // 20-year amortized payment at 8% on $80k ≈ $669.15
    expect(p.repaymentPeriodPayment).toBeCloseTo(669.15, 1);
    expect(p.paymentShock).toBeCloseTo(135.82, 1);
    expect(p.repaymentSchedule.months).toBe(240);
    // Upfront: 1% origination + $500 closing
    expect(p.upfrontCosts).toBe(1300);
  });

  it('total interest includes the draw period interest', () => {
    const p = helocProjection(80_000, baseConfig);
    const drawInterest = 533.33 * 120;
    expect(p.totalInterest).toBeGreaterThan(drawInterest);
  });
});
