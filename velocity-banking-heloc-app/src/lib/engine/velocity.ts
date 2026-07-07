import type {
  ChunkFrequency,
  VelocityComparison,
  VelocityConfig,
  VelocityMonth,
  VelocityResult,
} from './types';
import { MAX_MONTHS, amortize, round2 } from './mortgage';
import { utilizationPct } from './heloc';

export interface VelocitySimInputs {
  mortgageBalance: number;
  /** Mortgage annual rate, percent */
  mortgageRatePct: number;
  /** Mortgage principal + interest payment (no escrow) */
  mortgagePayment: number;
  /** HELOC credit line */
  helocLine: number;
  /** HELOC annual rate, percent */
  helocRatePct: number;
  /** Starting HELOC balance (0 unless already drawn) */
  helocStartingBalance: number;
  /** Net monthly income deposited into the HELOC */
  monthlyIncome: number;
  /** Monthly bills paid from the HELOC, excluding the mortgage payment */
  monthlyExpensesExMortgage: number;
  homeValue: number;
  /** Annual home appreciation, percent */
  appreciationRatePct: number;
  /** HELOC annual fee */
  annualFee: number;
  /** One-time HELOC costs (origination + closing) */
  upfrontCosts: number;
  config: VelocityConfig;
}

function chunkIntervalMonths(freq: ChunkFrequency): number {
  switch (freq) {
    case 'one-time':
      return 0; // handled separately
    case 'monthly':
      return 1;
    case 'quarterly':
      return 3;
    case 'semiannual':
      return 6;
    case 'annual':
      return 12;
  }
}

/**
 * Month-by-month velocity banking simulation.
 *
 * Each month the engine:
 *  1. applies annual income/expense growth and HELOC rate drift,
 *  2. applies a chunk payment from the HELOC to the mortgage when scheduled
 *     and utilization headroom allows,
 *  3. accrues mortgage interest and applies the scheduled payment plus any
 *     extra principal,
 *  4. accrues HELOC interest (capitalized to the balance),
 *  5. sweeps net cash flow (income deposited minus bills withdrawn) against
 *     the HELOC balance, spilling into cash reserves once the HELOC is clear,
 *  6. records balances, equity, net worth and utilization.
 *
 * The simulation ends when both the mortgage and HELOC reach zero, or at the
 * 50-year cap (recorded as a failure).
 */
export function simulateVelocity(inputs: VelocitySimInputs): VelocityResult {
  const cfg = inputs.config;
  const useChunks = cfg.strategy === 'chunk' || cfg.strategy === 'hybrid';
  const useExtra = cfg.strategy === 'extra-principal' || cfg.strategy === 'hybrid';
  const interval = chunkIntervalMonths(cfg.chunkFrequency);

  let mortgageBal = inputs.mortgageBalance;
  let helocBal = inputs.helocStartingBalance;
  let cashReserves = 0;
  let homeValue = inputs.homeValue;
  let income = inputs.monthlyIncome;
  let expenses = inputs.monthlyExpensesExMortgage;
  let helocRate = inputs.helocRatePct;

  let totalMortgageInterest = 0;
  let totalHelocInterest = 0;
  let totalFees = inputs.upfrontCosts;
  let peakHeloc = inputs.helocStartingBalance;
  let oneTimeChunkDone = false;
  let failed = false;
  let failureReason: string | undefined;

  const months: VelocityMonth[] = [];
  const mRate = inputs.mortgageRatePct / 100 / 12;
  const apprMonthly = inputs.appreciationRatePct / 100 / 12;
  const utilizationCap = (inputs.helocLine * cfg.maxUtilizationPct) / 100;

  let month = 0;
  while ((mortgageBal > 0.005 || helocBal > 0.005) && month < MAX_MONTHS) {
    month += 1;

    // 1. Annual escalations at the start of each new year.
    if (month > 1 && (month - 1) % 12 === 0) {
      income *= 1 + cfg.incomeGrowthPct / 100;
      expenses *= 1 + cfg.expenseGrowthPct / 100;
      helocRate = Math.min(
        cfg.maxHelocRatePct,
        helocRate + cfg.rateIncreasePctPerYear,
      );
      if (helocBal > 0 || mortgageBal > 0) {
        helocBal += inputs.annualFee;
        totalFees += inputs.annualFee;
      }
    }

    // 2. Chunk payment from HELOC to mortgage principal.
    let chunkApplied = 0;
    if (useChunks && mortgageBal > 0.005 && cfg.chunkAmount > 0) {
      const due =
        cfg.chunkFrequency === 'one-time'
          ? !oneTimeChunkDone
          : interval > 0 && (month - 1) % interval === 0;
      if (due) {
        const headroom = Math.max(0, utilizationCap - helocBal);
        chunkApplied = Math.min(cfg.chunkAmount, headroom, mortgageBal);
        if (chunkApplied > 0) {
          mortgageBal -= chunkApplied;
          helocBal += chunkApplied;
          if (cfg.chunkFrequency === 'one-time') oneTimeChunkDone = true;
        }
      }
    }

    // 3. Mortgage accrual and payment.
    let mortgageInterest = 0;
    let principalPaid = chunkApplied;
    let mortgagePaymentActual = 0;
    if (mortgageBal > 0.005) {
      mortgageInterest = mortgageBal * mRate;
      totalMortgageInterest += mortgageInterest;
      const scheduledPrincipal = Math.min(
        inputs.mortgagePayment - mortgageInterest,
        mortgageBal,
      );
      if (scheduledPrincipal <= 0) {
        failed = true;
        failureReason =
          'The mortgage payment does not cover monthly interest, so the balance never falls.';
      }
      const extra = useExtra
        ? Math.min(cfg.monthlyExtraPrincipal, Math.max(0, mortgageBal - Math.max(0, scheduledPrincipal)))
        : 0;
      mortgageBal = Math.max(0, mortgageBal - Math.max(0, scheduledPrincipal) - extra);
      principalPaid += Math.max(0, scheduledPrincipal) + extra;
      mortgagePaymentActual = mortgageInterest + Math.max(0, scheduledPrincipal) + extra;
    }

    // 4. HELOC interest, capitalized onto the balance.
    let helocInterest = 0;
    if (helocBal > 0.005) {
      helocInterest = (helocBal * helocRate) / 100 / 12;
      helocBal += helocInterest;
      totalHelocInterest += helocInterest;
    }

    // 5. Cash-flow sweep.
    const cashFlow = income - expenses - mortgagePaymentActual;
    if (cashFlow >= 0) {
      if (helocBal > 0.005) {
        const applied = Math.min(cashFlow, helocBal);
        helocBal -= applied;
        cashReserves += cashFlow - applied;
      } else {
        cashReserves += cashFlow;
      }
    } else {
      const shortfall = -cashFlow;
      const fromReserves = Math.min(shortfall, cashReserves);
      cashReserves -= fromReserves;
      const stillShort = shortfall - fromReserves;
      if (stillShort > 0) {
        // Borrow the shortfall from the HELOC if the line allows.
        if (helocBal + stillShort <= inputs.helocLine) {
          helocBal += stillShort;
        } else {
          failed = true;
          failureReason =
            'Negative cash flow exhausted both cash reserves and the HELOC credit line.';
          helocBal = inputs.helocLine;
        }
      }
    }

    peakHeloc = Math.max(peakHeloc, helocBal);
    homeValue *= 1 + apprMonthly;

    const equity = homeValue - mortgageBal - helocBal;
    months.push({
      month,
      mortgageBalance: round2(mortgageBal),
      helocBalance: round2(helocBal),
      mortgageInterest: round2(mortgageInterest),
      helocInterest: round2(helocInterest),
      principalPaid: round2(principalPaid),
      chunkApplied: round2(chunkApplied),
      cashFlow: round2(cashFlow),
      cashReserves: round2(cashReserves),
      availableCredit: round2(Math.max(0, inputs.helocLine - helocBal)),
      utilizationPct: utilizationPct(helocBal, inputs.helocLine),
      equity: round2(equity),
      netWorth: round2(equity + cashReserves + cfg.emergencyFund),
      cumulativeInterest: round2(totalMortgageInterest + totalHelocInterest),
      homeValue: round2(homeValue),
    });

    if (failed) break;
  }

  const paidOff = mortgageBal <= 0.005 && helocBal <= 0.005;
  if (!paidOff && !failed) {
    failed = true;
    failureReason = 'The strategy did not pay off all debt within 50 years.';
  }

  return {
    months,
    payoffMonths: paidOff ? month : MAX_MONTHS,
    totalMortgageInterest: round2(totalMortgageInterest),
    totalHelocInterest: round2(totalHelocInterest),
    totalInterest: round2(totalMortgageInterest + totalHelocInterest),
    totalFees: round2(totalFees),
    failed,
    failureReason,
    peakHelocBalance: round2(peakHeloc),
    peakUtilizationPct: utilizationPct(peakHeloc, inputs.helocLine),
  };
}

/**
 * Run the velocity simulation and compare it against the standard
 * amortization baseline (same mortgage, scheduled payment only).
 */
export function compareVelocity(inputs: VelocitySimInputs): VelocityComparison {
  const baseline = amortize(
    inputs.mortgageBalance,
    inputs.mortgageRatePct,
    inputs.mortgagePayment,
  );
  const velocity = simulateVelocity(inputs);

  const monthsSaved = velocity.failed
    ? 0
    : Math.max(0, baseline.months - velocity.payoffMonths);
  const interestSaved = round2(
    baseline.totalInterest - velocity.totalInterest - velocity.totalFees,
  );

  // Break-even: first month where cumulative velocity cost (interest + all
  // fees) drops below the baseline's cumulative interest.
  let breakEvenMonth: number | null = null;
  for (const m of velocity.months) {
    const baseRow = baseline.rows[Math.min(m.month, baseline.rows.length) - 1];
    if (!baseRow) break;
    if (m.cumulativeInterest + velocity.totalFees <= baseRow.cumulativeInterest) {
      breakEvenMonth = m.month;
      break;
    }
  }

  return {
    baseline,
    velocity,
    monthsSaved,
    yearsSaved: round2(monthsSaved / 12),
    interestSaved,
    breakEvenMonth,
    effectiveCostPct:
      inputs.mortgageBalance > 0
        ? round2(
            ((velocity.totalInterest + velocity.totalFees) / inputs.mortgageBalance) * 100,
          )
        : 0,
    baselineEffectiveCostPct:
      inputs.mortgageBalance > 0
        ? round2((baseline.totalInterest / inputs.mortgageBalance) * 100)
        : 0,
  };
}
