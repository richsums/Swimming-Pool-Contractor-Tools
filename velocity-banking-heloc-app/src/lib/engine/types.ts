/**
 * Core domain types for the calculation engine.
 * The engine is pure TypeScript with no UI dependencies — every function is
 * deterministic and unit tested.
 */

export type IncomeFrequency =
  | 'weekly'
  | 'biweekly'
  | 'semimonthly'
  | 'monthly'
  | 'annual';

export type ExpenseFrequency = 'monthly' | 'quarterly' | 'semiannual' | 'annual';

export interface IncomeProfile {
  /** Gross income per pay period at `frequency` */
  gross: number;
  /** Net (take-home) income per pay period at `frequency` */
  net: number;
  /** Additional monthly income (side income, rental, etc.) */
  additionalMonthly: number;
  frequency: IncomeFrequency;
}

export interface Expense {
  id: string;
  name: string;
  category: string;
  amount: number;
  frequency: ExpenseFrequency;
  required: boolean;
  /** Day of month payment is due (1-31), informational */
  dueDay?: number;
  notes?: string;
  /** True when this row is a debt payment (counts toward DTI) */
  isDebt?: boolean;
}

export type MortgageType =
  | '30-fixed'
  | '20-fixed'
  | '15-fixed'
  | '10-fixed'
  | 'arm'
  | 'interest-only'
  | 'custom';

export type PaymentFrequency = 'monthly' | 'biweekly' | 'weekly' | 'custom';

export interface MortgageInfo {
  originalAmount: number;
  currentBalance: number;
  /** Annual interest rate, percent (e.g. 6.5) */
  annualRatePct: number;
  type: MortgageType;
  /** Total current monthly payment as billed (may include escrow) */
  monthlyPayment: number;
  escrowIncluded: boolean;
  /** Monthly escrow components (only meaningful when escrowIncluded) */
  propertyTaxesMonthly: number;
  insuranceMonthly: number;
  pmiMonthly: number;
  remainingTermMonths: number;
  extraPrincipalMonthly: number;
  paymentFrequency: PaymentFrequency;
}

export interface PropertyInfo {
  appraisedValue: number;
  marketValue: number;
  purchasePrice: number;
  state: string;
  county: string;
  /** Annual appreciation rate, percent */
  appreciationRatePct: number;
}

export type MinPaymentRule =
  | 'interest-only'
  | 'percent-of-balance'
  | 'fixed-amount';

export interface HelocConfig {
  desiredAmount: number;
  /** Maximum combined loan-to-value, percent (e.g. 80) */
  maxCltvPct: number;
  /** Annual interest rate, percent */
  annualRatePct: number;
  rateType: 'fixed' | 'variable';
  /** Margin over prime for variable-rate lines, percent */
  variableMarginPct: number;
  interestOnlyDraw: boolean;
  drawPeriodYears: number;
  repaymentPeriodYears: number;
  /** Origination fee, percent of line */
  originationFeePct: number;
  annualFee: number;
  closingCosts: number;
  minimumDraw: number;
  maximumDraw: number;
  minPaymentRule: MinPaymentRule;
  /** For percent-of-balance rule, percent per month (e.g. 1.5) */
  minPaymentPct: number;
  /** For fixed-amount rule */
  minPaymentFixed: number;
}

export type ChunkFrequency =
  | 'one-time'
  | 'monthly'
  | 'quarterly'
  | 'semiannual'
  | 'annual';

export type MortgageStrategy =
  | 'normal'
  | 'extra-principal'
  | 'chunk'
  | 'hybrid';

export interface VelocityConfig {
  /** Net monthly income deposited into the HELOC */
  monthlyIncomeToHeloc: number;
  /** Monthly bills paid out of the HELOC */
  monthlyBillsFromHeloc: number;
  chunkAmount: number;
  chunkFrequency: ChunkFrequency;
  emergencyFund: number;
  /** Maximum HELOC utilization, percent of the credit line (default 80) */
  maxUtilizationPct: number;
  strategy: MortgageStrategy;
  monthlyExtraPrincipal: number;
  /** Expected annual income growth, percent */
  incomeGrowthPct: number;
  /** Expected annual expense growth (inflation on bills), percent */
  expenseGrowthPct: number;
  /** Expected HELOC rate drift per year, percentage points */
  rateIncreasePctPerYear: number;
  /** Cap on total HELOC rate, percent */
  maxHelocRatePct: number;
}

export interface AmortizationRow {
  month: number;
  payment: number;
  interest: number;
  principal: number;
  extra: number;
  balance: number;
  cumulativeInterest: number;
}

export interface AmortizationResult {
  rows: AmortizationRow[];
  months: number;
  totalInterest: number;
  totalPaid: number;
  /** True if balance did not reach zero within the simulation cap */
  truncated: boolean;
}

export interface HelocCapacity {
  /** Maximum first-lien HELOC line at the given CLTV */
  maxLine: number;
  /** Credit remaining on the line after paying off the existing mortgage */
  availableAfterPayoff: number;
  /** Current CLTV using the existing mortgage balance, percent */
  currentCltvPct: number;
  /** CLTV if the full line were drawn, percent */
  fullDrawCltvPct: number;
  remainingEquity: number;
  /** False when the mortgage balance exceeds the allowed line */
  qualifies: boolean;
}

export interface VelocityMonth {
  month: number;
  mortgageBalance: number;
  helocBalance: number;
  mortgageInterest: number;
  helocInterest: number;
  principalPaid: number;
  chunkApplied: number;
  cashFlow: number;
  cashReserves: number;
  availableCredit: number;
  utilizationPct: number;
  equity: number;
  netWorth: number;
  cumulativeInterest: number;
  homeValue: number;
}

export interface VelocityResult {
  months: VelocityMonth[];
  /** Months until both mortgage and HELOC are fully paid */
  payoffMonths: number;
  totalMortgageInterest: number;
  totalHelocInterest: number;
  totalInterest: number;
  totalFees: number;
  /** True when the simulation hit the cap without paying off */
  failed: boolean;
  failureReason?: string;
  peakHelocBalance: number;
  peakUtilizationPct: number;
}

export interface VelocityComparison {
  baseline: AmortizationResult;
  velocity: VelocityResult;
  monthsSaved: number;
  yearsSaved: number;
  interestSaved: number;
  /** First month where cumulative velocity cost falls below baseline */
  breakEvenMonth: number | null;
  /** Total interest as a share of starting principal, percent */
  effectiveCostPct: number;
  baselineEffectiveCostPct: number;
}

export interface CashFlowSummary {
  grossMonthlyIncome: number;
  netMonthlyIncome: number;
  totalMonthlyExpenses: number;
  monthlyDebtPayments: number;
  remainingCashFlow: number;
  savingsRatePct: number;
  /** Debt payments / gross income, percent */
  dtiPct: number;
  /** Total expenses / net income, percent */
  expenseRatioPct: number;
  /** Cash flow / net income, percent */
  financialMarginPct: number;
}

export type HealthLevel = 'healthy' | 'caution' | 'danger';

export interface RiskWarning {
  id: string;
  level: HealthLevel;
  title: string;
  why: string;
  impact: string;
  improve: string;
}

export interface PassFailItem {
  label: string;
  pass: boolean;
  detail: string;
}

export interface RiskAssessment {
  warnings: RiskWarning[];
  /** 0 (no risk) to 100 (maximum risk) */
  riskScore: number;
  overallLevel: HealthLevel;
  passFail: PassFailItem[];
  qualifies: boolean;
}
