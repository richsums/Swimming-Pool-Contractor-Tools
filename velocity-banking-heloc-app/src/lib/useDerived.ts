'use client';

import { useMemo } from 'react';
import { useAppStore, type Scenario } from '@/store/useAppStore';
import {
  amortize,
  assessRisk,
  cashFlowSummary,
  compareVelocity,
  helocCapacity,
  helocProjection,
  round2,
  type VelocityComparison,
  type VelocitySimInputs,
} from '@/lib/engine';

/** Mortgage principal + interest payment, excluding escrow when included. */
export function principalAndInterest(m: {
  monthlyPayment: number;
  escrowIncluded: boolean;
  propertyTaxesMonthly: number;
  insuranceMonthly: number;
  pmiMonthly: number;
}): number {
  const escrow = m.escrowIncluded
    ? m.propertyTaxesMonthly + m.insuranceMonthly + m.pmiMonthly
    : 0;
  return round2(Math.max(0, m.monthlyPayment - escrow));
}

export function buildSimInputs(
  state: ReturnType<typeof useAppStore.getState>,
  overrides: Scenario['overrides'] = {},
): VelocitySimInputs {
  const { mortgage, property, heloc, velocity } = state;
  const homeValue = property.appraisedValue || property.marketValue;
  const capacity = helocCapacity(homeValue, heloc.maxCltvPct, mortgage.currentBalance);
  const line = Math.max(
    0,
    Math.min(heloc.desiredAmount || capacity.availableAfterPayoff, capacity.availableAfterPayoff),
  );

  const cfg = {
    ...velocity,
    chunkAmount: overrides.chunkAmount ?? velocity.chunkAmount,
    chunkFrequency: overrides.chunkFrequency ?? velocity.chunkFrequency,
    strategy: overrides.strategy ?? velocity.strategy,
    monthlyExtraPrincipal:
      overrides.monthlyExtraPrincipal ?? velocity.monthlyExtraPrincipal,
  };

  return {
    mortgageBalance: mortgage.currentBalance,
    mortgageRatePct: mortgage.annualRatePct,
    mortgagePayment: principalAndInterest(mortgage),
    helocLine: line,
    helocRatePct: overrides.helocRatePct ?? heloc.annualRatePct,
    helocStartingBalance: 0,
    monthlyIncome:
      velocity.monthlyIncomeToHeloc + (overrides.incomeDeltaMonthly ?? 0),
    monthlyExpensesExMortgage:
      velocity.monthlyBillsFromHeloc + (overrides.expenseDeltaMonthly ?? 0),
    homeValue,
    appreciationRatePct: property.appreciationRatePct,
    annualFee: heloc.annualFee,
    upfrontCosts: round2((line * heloc.originationFeePct) / 100 + heloc.closingCosts),
    config: cfg,
  };
}

export function runScenario(
  state: ReturnType<typeof useAppStore.getState>,
  scenario: Scenario,
): VelocityComparison {
  return compareVelocity(buildSimInputs(state, scenario.overrides));
}

/** All derived financial results, memoized on the underlying inputs. */
export function useDerived() {
  const state = useAppStore();
  const {
    income,
    expenses,
    mortgage,
    property,
    heloc,
    velocity,
    dtiThresholdPct,
  } = state;

  return useMemo(() => {
    const homeValue = property.appraisedValue || property.marketValue;
    const cashFlow = cashFlowSummary(income, expenses);
    const capacity = helocCapacity(homeValue, heloc.maxCltvPct, mortgage.currentBalance);
    const simInputs = buildSimInputs(state);
    const comparison = compareVelocity(simInputs);
    const pAndI = principalAndInterest(mortgage);
    const baseline = amortize(mortgage.currentBalance, mortgage.annualRatePct, pAndI);
    const projection = helocProjection(
      Math.min(heloc.desiredAmount, capacity.maxLine) || capacity.maxLine,
      heloc,
    );
    const risk = assessRisk({
      cashFlow,
      emergencyFund: velocity.emergencyFund,
      capacity,
      maxCltvPct: heloc.maxCltvPct,
      dtiThresholdPct,
      comparison,
      projection,
      maxUtilizationPct: velocity.maxUtilizationPct,
      helocRateType: heloc.rateType,
    });

    return {
      cashFlow,
      capacity,
      simInputs,
      comparison,
      baseline,
      projection,
      risk,
      pAndI,
      homeValue,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [income, expenses, mortgage, property, heloc, velocity, dtiThresholdPct]);
}
