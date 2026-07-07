import type {
  CashFlowSummary,
  HealthLevel,
  HelocCapacity,
  PassFailItem,
  RiskAssessment,
  RiskWarning,
  VelocityComparison,
} from './types';
import type { HelocProjection } from './heloc';
import { round2 } from './mortgage';

export interface RiskInputs {
  cashFlow: CashFlowSummary;
  emergencyFund: number;
  capacity: HelocCapacity;
  maxCltvPct: number;
  dtiThresholdPct: number;
  comparison: VelocityComparison | null;
  projection: HelocProjection | null;
  maxUtilizationPct: number;
  helocRateType: 'fixed' | 'variable';
}

const LEVEL_WEIGHT: Record<HealthLevel, number> = {
  healthy: 0,
  caution: 8,
  danger: 18,
};

/**
 * Continuous risk evaluation per the specification: every warning explains
 * WHY the condition occurred, HOW it affects payoff, and HOW to improve it.
 */
export function assessRisk(inputs: RiskInputs): RiskAssessment {
  const warnings: RiskWarning[] = [];
  const cf = inputs.cashFlow;

  if (cf.remainingCashFlow <= 0) {
    warnings.push({
      id: 'negative-cash-flow',
      level: 'danger',
      title: 'Negative monthly cash flow',
      why: `Your monthly expenses ($${cf.totalMonthlyExpenses.toLocaleString()}) exceed your net income ($${cf.netMonthlyIncome.toLocaleString()}).`,
      impact:
        'Velocity banking depends on positive cash flow to pay the HELOC back down. With negative cash flow the HELOC balance grows every month instead of shrinking, and the strategy adds debt instead of removing it.',
      improve:
        'Reduce optional expenses, increase income, or postpone the strategy until cash flow is positive. Even $100–200/month of positive cash flow changes the outcome.',
    });
  } else if (cf.netMonthlyIncome > 0 && cf.remainingCashFlow / cf.netMonthlyIncome < 0.1) {
    warnings.push({
      id: 'thin-cash-flow',
      level: 'caution',
      title: 'Thin cash-flow margin',
      why: `Only ${round2((cf.remainingCashFlow / cf.netMonthlyIncome) * 100)}% of your net income is left after expenses.`,
      impact:
        'A small unexpected expense could flip your cash flow negative, forcing additional HELOC draws and slowing the payoff.',
      improve:
        'Build a buffer of at least 10–15% of net income before making large chunk payments.',
    });
  }

  const monthlyExpenses = cf.totalMonthlyExpenses;
  const efMonths = monthlyExpenses > 0 ? inputs.emergencyFund / monthlyExpenses : 99;
  if (efMonths < 1) {
    warnings.push({
      id: 'no-emergency-fund',
      level: 'danger',
      title: 'Insufficient emergency fund',
      why: `Your emergency fund covers ${round2(efMonths)} month(s) of expenses.`,
      impact:
        'Any income interruption would force you to draw on the HELOC for living expenses, increasing the balance and interest cost, and could push utilization past its limit.',
      improve:
        'Keep at least 1–3 months of expenses in reserve (or as guaranteed HELOC headroom) before chunking.',
    });
  } else if (efMonths < 3) {
    warnings.push({
      id: 'low-emergency-fund',
      level: 'caution',
      title: 'Emergency fund below 3 months',
      why: `Your emergency fund covers about ${round2(efMonths)} months of expenses.`,
      impact: 'A longer income disruption would push living expenses onto the HELOC.',
      improve: 'Grow reserves toward 3–6 months while running the strategy.',
    });
  }

  if (inputs.capacity.currentCltvPct > inputs.maxCltvPct) {
    warnings.push({
      id: 'high-cltv',
      level: 'danger',
      title: 'CLTV above lender threshold',
      why: `Your combined loan-to-value is ${inputs.capacity.currentCltvPct}%, above the ${inputs.maxCltvPct}% lender maximum.`,
      impact:
        'Most lenders will not originate a first-lien HELOC above their CLTV limit, so you may not qualify for the line you modeled.',
      improve:
        'Pay the mortgage down, wait for appreciation, or model a lender with a higher CLTV allowance.',
    });
  } else if (inputs.capacity.currentCltvPct > inputs.maxCltvPct - 10) {
    warnings.push({
      id: 'near-cltv',
      level: 'caution',
      title: 'CLTV near lender threshold',
      why: `Your CLTV of ${inputs.capacity.currentCltvPct}% is within 10 points of the ${inputs.maxCltvPct}% limit.`,
      impact: 'You would qualify for only a small line beyond your current balance, limiting chunk sizes.',
      improve: 'A larger equity cushion gives the strategy more room to work.',
    });
  }

  if (cf.dtiPct > inputs.dtiThresholdPct) {
    warnings.push({
      id: 'high-dti',
      level: 'danger',
      title: 'Debt-to-income above threshold',
      why: `Your DTI is ${cf.dtiPct}%, above the ${inputs.dtiThresholdPct}% threshold.`,
      impact:
        'High DTI reduces approval odds and signals that debt payments consume too much income to sustain the strategy through a disruption.',
      improve: 'Pay off a small debt first, or increase documented income before applying.',
    });
  } else if (cf.dtiPct > 36) {
    warnings.push({
      id: 'elevated-dti',
      level: 'caution',
      title: 'Elevated debt-to-income',
      why: `Your DTI is ${cf.dtiPct}%, above the conventional 36% comfort line.`,
      impact: 'Less income margin is available to absorb rate increases or new expenses.',
      improve: 'Retiring one recurring debt payment would improve both DTI and cash flow.',
    });
  }

  if (inputs.comparison) {
    const { velocity } = inputs.comparison;
    if (velocity.peakUtilizationPct > inputs.maxUtilizationPct) {
      warnings.push({
        id: 'high-utilization',
        level: 'danger',
        title: 'HELOC utilization exceeds your cap',
        why: `Peak simulated utilization reaches ${velocity.peakUtilizationPct}% of the line (your cap is ${inputs.maxUtilizationPct}%).`,
        impact:
          'Running near the limit leaves no room for emergencies, and lenders can freeze or reduce lines that stay maxed out.',
        improve: 'Use smaller chunks or space them further apart so the balance recovers between chunks.',
      });
    } else if (velocity.peakUtilizationPct > inputs.maxUtilizationPct * 0.85) {
      warnings.push({
        id: 'elevated-utilization',
        level: 'caution',
        title: 'HELOC utilization runs high',
        why: `Peak simulated utilization is ${velocity.peakUtilizationPct}% of the line.`,
        impact: 'Less headroom remains for unexpected draws.',
        improve: 'Consider a slightly smaller chunk amount.',
      });
    }
    if (velocity.failed) {
      warnings.push({
        id: 'strategy-fails',
        level: 'danger',
        title: 'Strategy does not complete',
        why: velocity.failureReason ?? 'The simulation did not reach payoff.',
        impact: 'As modeled, this plan increases risk without eliminating the debt.',
        improve: 'Improve monthly cash flow or reduce chunk size, then re-run the simulation.',
      });
    }
    if (!velocity.failed && inputs.comparison.interestSaved <= 0) {
      warnings.push({
        id: 'no-savings',
        level: 'caution',
        title: 'No net interest savings',
        why: 'HELOC interest and fees offset the mortgage interest avoided.',
        impact: 'You would take on complexity and risk without a financial benefit.',
        improve: 'A lower HELOC rate, lower fees, or larger cash flow is needed for this to work.',
      });
    }
  }

  if (inputs.helocRateType === 'variable') {
    warnings.push({
      id: 'rate-risk',
      level: 'caution',
      title: 'Variable-rate exposure',
      why: 'The HELOC rate floats with the prime rate.',
      impact:
        'If rates rise while you carry a balance, HELOC interest grows and payoff slows. The simulator models your expected drift, but actual moves can be larger.',
      improve: 'Stress-test the scenario with a 2–3 point higher rate before committing.',
    });
  }

  if (inputs.projection && inputs.projection.paymentShockPct > 50 && inputs.projection.paymentShock > 100) {
    warnings.push({
      id: 'payment-shock',
      level: 'caution',
      title: 'Payment shock at end of draw period',
      why: `When the draw period ends, the required payment jumps from $${inputs.projection.drawPeriodPayment.toLocaleString()} to $${inputs.projection.repaymentPeriodPayment.toLocaleString()} (${inputs.projection.paymentShockPct}%).`,
      impact:
        'If a balance remains when the draw period expires, the fully amortized payment could strain monthly cash flow.',
      improve: 'Plan to have the HELOC balance at or near zero before the draw period ends.',
    });
  }

  const riskScore = Math.min(
    100,
    warnings.reduce((s, w) => s + LEVEL_WEIGHT[w.level], 0),
  );
  const overallLevel: HealthLevel =
    warnings.some((w) => w.level === 'danger')
      ? 'danger'
      : warnings.length > 0
        ? 'caution'
        : 'healthy';

  const passFail = buildPassFail(inputs);

  return {
    warnings,
    riskScore,
    overallLevel,
    passFail,
    qualifies: passFail.every((p) => p.pass),
  };
}

function buildPassFail(inputs: RiskInputs): PassFailItem[] {
  const cf = inputs.cashFlow;
  const items: PassFailItem[] = [
    {
      label: 'Positive monthly cash flow',
      pass: cf.remainingCashFlow > 0,
      detail: `$${cf.remainingCashFlow.toLocaleString()} remaining each month`,
    },
    {
      label: 'Positive emergency reserve',
      pass: inputs.emergencyFund > 0,
      detail: `$${inputs.emergencyFund.toLocaleString()} in reserve`,
    },
    {
      label: `DTI below ${inputs.dtiThresholdPct}%`,
      pass: cf.dtiPct <= inputs.dtiThresholdPct,
      detail: `Current DTI ${cf.dtiPct}%`,
    },
    {
      label: `CLTV below ${inputs.maxCltvPct}%`,
      pass: inputs.capacity.currentCltvPct <= inputs.maxCltvPct,
      detail: `Current CLTV ${inputs.capacity.currentCltvPct}%`,
    },
  ];

  if (inputs.comparison) {
    const c = inputs.comparison;
    items.push(
      {
        label: 'Mortgage payoff accelerated',
        pass: !c.velocity.failed && c.monthsSaved > 0,
        detail: c.velocity.failed
          ? 'Simulation did not complete'
          : `${c.monthsSaved} months saved`,
      },
      {
        label: 'Interest savings achieved',
        pass: c.interestSaved > 0,
        detail: `$${c.interestSaved.toLocaleString()} net of fees`,
      },
      {
        label: 'HELOC fully recoverable',
        pass: !c.velocity.failed,
        detail: c.velocity.failed
          ? (c.velocity.failureReason ?? 'HELOC never recovers')
          : 'HELOC returns to zero in simulation',
      },
      {
        label: 'Utilization within cap',
        pass: c.velocity.peakUtilizationPct <= inputs.maxUtilizationPct,
        detail: `Peak utilization ${c.velocity.peakUtilizationPct}%`,
      },
    );
  }
  return items;
}
