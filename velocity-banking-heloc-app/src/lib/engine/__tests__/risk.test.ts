import { describe, expect, it } from 'vitest';
import { assessRisk, type RiskInputs } from '../risk';
import { cashFlowSummary } from '../cashflow';
import { helocCapacity, helocProjection } from '../heloc';
import { compareVelocity } from '../velocity';
import { monthlyPayment } from '../mortgage';
import type { Expense, HelocConfig, IncomeProfile, VelocityConfig } from '../types';

const income: IncomeProfile = {
  gross: 9000,
  net: 7000,
  additionalMonthly: 0,
  frequency: 'monthly',
};

const expenses: Expense[] = [
  { id: '1', name: 'Mortgage', category: 'Mortgage', amount: 1200, frequency: 'monthly', required: true },
  { id: '2', name: 'Food', category: 'Food', amount: 800, frequency: 'monthly', required: true },
  { id: '3', name: 'Utilities', category: 'Utilities', amount: 300, frequency: 'monthly', required: true },
];

const helocCfg: HelocConfig = {
  desiredAmount: 50_000,
  maxCltvPct: 80,
  annualRatePct: 8,
  rateType: 'fixed',
  variableMarginPct: 0,
  interestOnlyDraw: true,
  drawPeriodYears: 10,
  repaymentPeriodYears: 20,
  originationFeePct: 0,
  annualFee: 0,
  closingCosts: 0,
  minimumDraw: 0,
  maximumDraw: 0,
  minPaymentRule: 'interest-only',
  minPaymentPct: 1.5,
  minPaymentFixed: 0,
};

const velocityCfg: VelocityConfig = {
  monthlyIncomeToHeloc: 7000,
  monthlyBillsFromHeloc: 1100,
  chunkAmount: 10_000,
  chunkFrequency: 'annual',
  emergencyFund: 15_000,
  maxUtilizationPct: 80,
  strategy: 'chunk',
  monthlyExtraPrincipal: 0,
  incomeGrowthPct: 0,
  expenseGrowthPct: 0,
  rateIncreasePctPerYear: 0,
  maxHelocRatePct: 18,
};

function healthyInputs(): RiskInputs {
  const cf = cashFlowSummary(income, expenses);
  const capacity = helocCapacity(400_000, 80, 180_000);
  const comparison = compareVelocity({
    mortgageBalance: 180_000,
    mortgageRatePct: 6,
    mortgagePayment: monthlyPayment(180_000, 6, 360),
    helocLine: 50_000,
    helocRatePct: 8,
    helocStartingBalance: 0,
    monthlyIncome: 7000,
    monthlyExpensesExMortgage: 1100,
    homeValue: 400_000,
    appreciationRatePct: 0,
    annualFee: 0,
    upfrontCosts: 0,
    config: velocityCfg,
  });
  return {
    cashFlow: cf,
    emergencyFund: 15_000,
    capacity,
    maxCltvPct: 80,
    dtiThresholdPct: 43,
    comparison,
    projection: helocProjection(40_000, helocCfg),
    maxUtilizationPct: 80,
    helocRateType: 'fixed',
  };
}

describe('assessRisk', () => {
  it('passes a healthy profile with no danger warnings', () => {
    const r = assessRisk(healthyInputs());
    expect(r.warnings.filter((w) => w.level === 'danger')).toHaveLength(0);
    expect(r.overallLevel).not.toBe('danger');
    expect(r.qualifies).toBe(true);
    expect(r.riskScore).toBeLessThan(30);
  });

  it('every warning explains why, impact, and improvement', () => {
    const bad = healthyInputs();
    bad.cashFlow = cashFlowSummary(
      { gross: 2000, net: 1800, additionalMonthly: 0, frequency: 'monthly' },
      expenses,
    );
    bad.emergencyFund = 0;
    const r = assessRisk(bad);
    expect(r.warnings.length).toBeGreaterThan(0);
    for (const w of r.warnings) {
      expect(w.why.length).toBeGreaterThan(10);
      expect(w.impact.length).toBeGreaterThan(10);
      expect(w.improve.length).toBeGreaterThan(10);
    }
  });

  it('flags negative cash flow as danger and fails qualification', () => {
    const bad = healthyInputs();
    bad.cashFlow = cashFlowSummary(
      { gross: 2000, net: 1800, additionalMonthly: 0, frequency: 'monthly' },
      expenses,
    );
    const r = assessRisk(bad);
    expect(r.warnings.some((w) => w.id === 'negative-cash-flow' && w.level === 'danger')).toBe(true);
    expect(r.qualifies).toBe(false);
  });

  it('flags CLTV above threshold', () => {
    const bad = healthyInputs();
    bad.capacity = helocCapacity(300_000, 80, 270_000);
    const r = assessRisk(bad);
    expect(r.warnings.some((w) => w.id === 'high-cltv')).toBe(true);
  });

  it('adds a rate-risk caution for variable-rate lines', () => {
    const v = healthyInputs();
    v.helocRateType = 'variable';
    const r = assessRisk(v);
    expect(r.warnings.some((w) => w.id === 'rate-risk')).toBe(true);
  });

  it('risk score grows with warnings and caps at 100', () => {
    const bad = healthyInputs();
    bad.cashFlow = cashFlowSummary(
      { gross: 1000, net: 900, additionalMonthly: 0, frequency: 'monthly' },
      expenses,
    );
    bad.emergencyFund = 0;
    bad.capacity = helocCapacity(300_000, 80, 290_000);
    bad.helocRateType = 'variable';
    const r = assessRisk(bad);
    const healthy = assessRisk(healthyInputs());
    expect(r.riskScore).toBeGreaterThan(healthy.riskScore);
    expect(r.riskScore).toBeLessThanOrEqual(100);
  });

  it('includes velocity pass/fail items when a comparison is provided', () => {
    const r = assessRisk(healthyInputs());
    const labels = r.passFail.map((p) => p.label);
    expect(labels).toContain('Mortgage payoff accelerated');
    expect(labels).toContain('Interest savings achieved');
    expect(labels).toContain('HELOC fully recoverable');
  });
});
