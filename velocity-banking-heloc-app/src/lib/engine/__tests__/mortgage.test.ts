import { describe, expect, it } from 'vitest';
import {
  amortize,
  dailyInterest,
  interestOnlyPayment,
  monthlyInterest,
  monthlyPayment,
  monthsToPayoff,
} from '../mortgage';

describe('monthlyPayment', () => {
  it('matches the standard 30-year fixed benchmark ($200k @ 6%)', () => {
    expect(monthlyPayment(200_000, 6, 360)).toBeCloseTo(1199.1, 2);
  });

  it('matches a 15-year benchmark ($300k @ 5%)', () => {
    expect(monthlyPayment(300_000, 5, 180)).toBeCloseTo(2372.38, 2);
  });

  it('handles zero interest', () => {
    expect(monthlyPayment(120_000, 0, 120)).toBe(1000);
  });

  it('returns 0 for empty principal or term', () => {
    expect(monthlyPayment(0, 6, 360)).toBe(0);
    expect(monthlyPayment(100_000, 6, 0)).toBe(0);
  });
});

describe('interest helpers', () => {
  it('computes interest-only payment', () => {
    expect(interestOnlyPayment(100_000, 8)).toBeCloseTo(666.67, 2);
  });

  it('computes monthly interest', () => {
    expect(monthlyInterest(250_000, 6)).toBeCloseTo(1250, 2);
  });

  it('computes daily interest (365-day year)', () => {
    expect(dailyInterest(100_000, 7.3)).toBeCloseTo(20, 2);
  });
});

describe('monthsToPayoff', () => {
  it('matches full-term payoff for a standard loan', () => {
    const pmt = monthlyPayment(200_000, 6, 360);
    expect(monthsToPayoff(200_000, 6, pmt)).toBe(360);
  });

  it('returns Infinity when payment does not cover interest', () => {
    expect(monthsToPayoff(200_000, 6, 900)).toBe(Infinity);
  });

  it('returns 0 for a zero balance', () => {
    expect(monthsToPayoff(0, 6, 100)).toBe(0);
  });
});

describe('amortize', () => {
  it('produces the benchmark total interest for $200k @ 6% / 30yr', () => {
    const pmt = monthlyPayment(200_000, 6, 360);
    const result = amortize(200_000, 6, pmt);
    expect(result.months).toBe(360);
    expect(result.totalInterest).toBeCloseTo(231_676.38, 0);
    expect(result.rows[result.rows.length - 1].balance).toBe(0);
    expect(result.truncated).toBe(false);
  });

  it('first-month split is interest-heavy', () => {
    const pmt = monthlyPayment(200_000, 6, 360);
    const { rows } = amortize(200_000, 6, pmt);
    expect(rows[0].interest).toBeCloseTo(1000, 2);
    expect(rows[0].principal).toBeCloseTo(199.1, 1);
  });

  it('extra principal shortens the loan and reduces interest', () => {
    const pmt = monthlyPayment(200_000, 6, 360);
    const base = amortize(200_000, 6, pmt);
    const extra = amortize(200_000, 6, pmt, 500);
    expect(extra.months).toBeLessThan(base.months);
    expect(extra.totalInterest).toBeLessThan(base.totalInterest);
    // Analytical benchmark: n = -ln(1 - B*r/P)/ln(1+r) ≈ 178.1 → 179 months.
    expect(extra.months).toBe(179);
  });

  it('cumulative interest is monotonically increasing', () => {
    const pmt = monthlyPayment(100_000, 5, 180);
    const { rows } = amortize(100_000, 5, pmt);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].cumulativeInterest).toBeGreaterThanOrEqual(
        rows[i - 1].cumulativeInterest,
      );
    }
  });

  it('flags truncation when payment cannot amortize the loan', () => {
    const result = amortize(200_000, 6, 500);
    expect(result.truncated).toBe(true);
  });
});
