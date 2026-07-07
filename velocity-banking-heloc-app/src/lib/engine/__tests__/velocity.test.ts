import { describe, expect, it } from 'vitest';
import { compareVelocity, simulateVelocity, type VelocitySimInputs } from '../velocity';
import { amortize, monthlyPayment } from '../mortgage';
import type { VelocityConfig } from '../types';

const baseConfig: VelocityConfig = {
  monthlyIncomeToHeloc: 7000,
  monthlyBillsFromHeloc: 3500,
  chunkAmount: 10_000,
  chunkFrequency: 'annual',
  emergencyFund: 10_000,
  maxUtilizationPct: 80,
  strategy: 'chunk',
  monthlyExtraPrincipal: 0,
  incomeGrowthPct: 0,
  expenseGrowthPct: 0,
  rateIncreasePctPerYear: 0,
  maxHelocRatePct: 18,
};

function baseInputs(overrides: Partial<VelocitySimInputs> = {}): VelocitySimInputs {
  return {
    mortgageBalance: 200_000,
    mortgageRatePct: 6,
    mortgagePayment: monthlyPayment(200_000, 6, 360),
    helocLine: 50_000,
    helocRatePct: 8,
    helocStartingBalance: 0,
    monthlyIncome: 7000,
    monthlyExpensesExMortgage: 3500,
    homeValue: 400_000,
    appreciationRatePct: 0,
    annualFee: 0,
    upfrontCosts: 0,
    config: { ...baseConfig },
    ...overrides,
  };
}

describe('simulateVelocity', () => {
  it('pays off faster than the baseline with positive cash flow and chunks', () => {
    const inputs = baseInputs();
    const result = simulateVelocity(inputs);
    const baseline = amortize(inputs.mortgageBalance, inputs.mortgageRatePct, inputs.mortgagePayment);
    expect(result.failed).toBe(false);
    expect(result.payoffMonths).toBeLessThan(baseline.months);
    // Ends with both balances at zero.
    const last = result.months[result.months.length - 1];
    expect(last.mortgageBalance).toBe(0);
    expect(last.helocBalance).toBe(0);
  });

  it('total velocity interest is below baseline interest for a healthy profile', () => {
    const inputs = baseInputs();
    const result = simulateVelocity(inputs);
    const baseline = amortize(inputs.mortgageBalance, inputs.mortgageRatePct, inputs.mortgagePayment);
    expect(result.totalInterest).toBeLessThan(baseline.totalInterest);
  });

  it('with strategy=normal and no cash flow surplus, matches baseline payoff month', () => {
    const inputs = baseInputs({
      monthlyIncome: 3500 + monthlyPayment(200_000, 6, 360),
      config: { ...baseConfig, strategy: 'normal', chunkAmount: 0 },
    });
    const result = simulateVelocity(inputs);
    const baseline = amortize(inputs.mortgageBalance, inputs.mortgageRatePct, inputs.mortgagePayment);
    expect(result.payoffMonths).toBe(baseline.months);
    expect(result.totalMortgageInterest).toBeCloseTo(baseline.totalInterest, 0);
    expect(result.totalHelocInterest).toBe(0);
  });

  it('respects the utilization cap when chunking', () => {
    const inputs = baseInputs({
      config: { ...baseConfig, chunkAmount: 100_000, chunkFrequency: 'monthly' },
    });
    const result = simulateVelocity(inputs);
    expect(result.peakUtilizationPct).toBeLessThanOrEqual(baseConfig.maxUtilizationPct + 1);
  });

  it('one-time chunk applies exactly once', () => {
    const inputs = baseInputs({
      config: { ...baseConfig, chunkFrequency: 'one-time', chunkAmount: 20_000 },
    });
    const result = simulateVelocity(inputs);
    const chunks = result.months.filter((m) => m.chunkApplied > 0);
    expect(chunks.length).toBe(1);
    expect(chunks[0].chunkApplied).toBe(20_000);
  });

  it('flags failure on persistent negative cash flow', () => {
    const inputs = baseInputs({
      monthlyIncome: 2000,
      monthlyExpensesExMortgage: 3500,
    });
    const result = simulateVelocity(inputs);
    expect(result.failed).toBe(true);
    expect(result.failureReason).toBeTruthy();
  });

  it('extra-principal strategy accelerates payoff without a HELOC draw', () => {
    const inputs = baseInputs({
      config: {
        ...baseConfig,
        strategy: 'extra-principal',
        chunkAmount: 0,
        monthlyExtraPrincipal: 500,
      },
    });
    const result = simulateVelocity(inputs);
    const baseline = amortize(inputs.mortgageBalance, inputs.mortgageRatePct, inputs.mortgagePayment);
    expect(result.failed).toBe(false);
    expect(result.payoffMonths).toBeLessThan(baseline.months);
    expect(result.totalHelocInterest).toBe(0);
  });

  it('caps simulation at 50 years', () => {
    const inputs = baseInputs({
      mortgagePayment: 1005, // barely above interest
      monthlyIncome: 3500 + 1005,
      config: { ...baseConfig, strategy: 'normal', chunkAmount: 0 },
    });
    const result = simulateVelocity(inputs);
    expect(result.months.length).toBeLessThanOrEqual(600);
  });

  it('annual income growth increases cash flow over time', () => {
    const grown = simulateVelocity(
      baseInputs({ config: { ...baseConfig, incomeGrowthPct: 3 } }),
    );
    const flat = simulateVelocity(baseInputs());
    expect(grown.payoffMonths).toBeLessThanOrEqual(flat.payoffMonths);
  });
});

describe('compareVelocity', () => {
  it('reports months saved, interest saved and break-even', () => {
    const c = compareVelocity(baseInputs());
    expect(c.baseline.months).toBe(360);
    expect(c.monthsSaved).toBeGreaterThan(0);
    expect(c.yearsSaved).toBeCloseTo(c.monthsSaved / 12, 2);
    expect(c.interestSaved).toBeGreaterThan(0);
    expect(c.breakEvenMonth).not.toBeNull();
    expect(c.effectiveCostPct).toBeLessThan(c.baselineEffectiveCostPct);
  });

  it('subtracts fees from interest saved', () => {
    const noFees = compareVelocity(baseInputs());
    const withFees = compareVelocity(baseInputs({ upfrontCosts: 3000 }));
    expect(withFees.interestSaved).toBeCloseTo(noFees.interestSaved - 3000, 0);
  });

  it('reports zero months saved for a failed strategy', () => {
    const c = compareVelocity(
      baseInputs({ monthlyIncome: 2000, monthlyExpensesExMortgage: 3500 }),
    );
    expect(c.velocity.failed).toBe(true);
    expect(c.monthsSaved).toBe(0);
  });

  it('is deterministic (regression benchmark)', () => {
    const a = compareVelocity(baseInputs());
    const b = compareVelocity(baseInputs());
    expect(a.velocity.payoffMonths).toBe(b.velocity.payoffMonths);
    expect(a.velocity.totalInterest).toBe(b.velocity.totalInterest);
    expect(a.interestSaved).toBe(b.interestSaved);
  });
});
