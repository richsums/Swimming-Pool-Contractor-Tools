'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useEffect, useState } from 'react';
import type {
  Expense,
  HelocConfig,
  IncomeProfile,
  MortgageInfo,
  PropertyInfo,
  VelocityConfig,
} from '@/lib/engine';

export interface ScenarioOverrides {
  helocRatePct?: number;
  chunkAmount?: number;
  chunkFrequency?: VelocityConfig['chunkFrequency'];
  strategy?: VelocityConfig['strategy'];
  monthlyExtraPrincipal?: number;
  incomeDeltaMonthly?: number;
  expenseDeltaMonthly?: number;
}

export interface Scenario {
  id: string;
  name: string;
  overrides: ScenarioOverrides;
}

export interface AppState {
  income: IncomeProfile;
  expenses: Expense[];
  customCategories: string[];
  mortgage: MortgageInfo;
  property: PropertyInfo;
  heloc: HelocConfig;
  velocity: VelocityConfig;
  scenarios: Scenario[];
  dtiThresholdPct: number;

  setIncome: (p: Partial<IncomeProfile>) => void;
  addExpense: (e?: Partial<Expense>) => void;
  updateExpense: (id: string, e: Partial<Expense>) => void;
  removeExpense: (id: string) => void;
  addCategory: (name: string) => void;
  setMortgage: (m: Partial<MortgageInfo>) => void;
  setProperty: (p: Partial<PropertyInfo>) => void;
  setHeloc: (h: Partial<HelocConfig>) => void;
  setVelocity: (v: Partial<VelocityConfig>) => void;
  addScenario: (name: string, overrides?: ScenarioOverrides) => void;
  updateScenario: (id: string, s: Partial<Scenario>) => void;
  removeScenario: (id: string) => void;
  setDtiThreshold: (pct: number) => void;
  resetAll: () => void;
}

export const DEFAULT_CATEGORIES = [
  'Mortgage',
  'Auto Loan',
  'Credit Card',
  'Student Loan',
  'Insurance',
  'Utilities',
  'Phone',
  'Internet',
  'Food',
  'Fuel',
  'Medical',
  'Child Support',
  'HOA',
  'Taxes',
  'Subscriptions',
  'Other',
];

let idCounter = 0;
function uid(): string {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter}`;
}

function sampleExpenses(): Expense[] {
  const rows: Array<[string, string, number]> = [
    ['Mortgage payment', 'Mortgage', 2346],
    ['Auto loan', 'Auto Loan', 450],
    ['Credit card minimums', 'Credit Card', 250],
    ['Utilities', 'Utilities', 280],
    ['Groceries', 'Food', 800],
    ['Auto & home insurance', 'Insurance', 220],
    ['Phone', 'Phone', 120],
    ['Internet', 'Internet', 90],
    ['Fuel', 'Fuel', 200],
    ['Subscriptions', 'Subscriptions', 60],
  ];
  return rows.map(([name, category, amount]) => ({
    id: uid(),
    name,
    category,
    amount,
    frequency: 'monthly' as const,
    required: category !== 'Subscriptions',
  }));
}

const initialState = () => ({
  income: {
    gross: 8500,
    net: 6800,
    additionalMonthly: 0,
    frequency: 'monthly' as const,
  },
  expenses: sampleExpenses(),
  customCategories: [] as string[],
  mortgage: {
    originalAmount: 300_000,
    currentBalance: 265_000,
    annualRatePct: 6.5,
    type: '30-fixed' as const,
    monthlyPayment: 2346.2,
    escrowIncluded: true,
    propertyTaxesMonthly: 300,
    insuranceMonthly: 100,
    pmiMonthly: 50,
    remainingTermMonths: 336,
    extraPrincipalMonthly: 0,
    paymentFrequency: 'monthly' as const,
  },
  property: {
    appraisedValue: 425_000,
    marketValue: 425_000,
    purchasePrice: 340_000,
    state: 'TX',
    county: '',
    appreciationRatePct: 3,
  },
  heloc: {
    desiredAmount: 75_000,
    maxCltvPct: 80,
    annualRatePct: 8.25,
    rateType: 'variable' as const,
    variableMarginPct: 0.75,
    interestOnlyDraw: true,
    drawPeriodYears: 10,
    repaymentPeriodYears: 20,
    originationFeePct: 1,
    annualFee: 75,
    closingCosts: 600,
    minimumDraw: 0,
    maximumDraw: 0,
    minPaymentRule: 'interest-only' as const,
    minPaymentPct: 1.5,
    minPaymentFixed: 100,
  },
  velocity: {
    monthlyIncomeToHeloc: 6800,
    monthlyBillsFromHeloc: 2470,
    chunkAmount: 10_000,
    chunkFrequency: 'semiannual' as const,
    emergencyFund: 12_000,
    maxUtilizationPct: 80,
    strategy: 'chunk' as const,
    monthlyExtraPrincipal: 0,
    incomeGrowthPct: 2,
    expenseGrowthPct: 2,
    rateIncreasePctPerYear: 0,
    maxHelocRatePct: 18,
  },
  scenarios: [
    { id: 'sc-base', name: 'Velocity plan (current inputs)', overrides: {} },
    { id: 'sc-extra', name: 'Extra $500/mo instead of chunks', overrides: { strategy: 'extra-principal' as const, monthlyExtraPrincipal: 500, chunkAmount: 0 } },
    { id: 'sc-rate', name: 'HELOC rate +2%', overrides: { helocRatePct: 10.25 } },
    { id: 'sc-chunk', name: 'Larger $15k chunks', overrides: { chunkAmount: 15_000 } },
  ] as Scenario[],
  dtiThresholdPct: 43,
});

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      ...initialState(),

      setIncome: (p) => set((s) => ({ income: { ...s.income, ...p } })),

      addExpense: (e) =>
        set((s) => ({
          expenses: [
            ...s.expenses,
            {
              id: uid(),
              name: '',
              category: 'Other',
              amount: 0,
              frequency: 'monthly',
              required: true,
              ...e,
            },
          ],
        })),

      updateExpense: (id, e) =>
        set((s) => ({
          expenses: s.expenses.map((x) => (x.id === id ? { ...x, ...e } : x)),
        })),

      removeExpense: (id) =>
        set((s) => ({ expenses: s.expenses.filter((x) => x.id !== id) })),

      addCategory: (name) =>
        set((s) =>
          name && !s.customCategories.includes(name) && !DEFAULT_CATEGORIES.includes(name)
            ? { customCategories: [...s.customCategories, name] }
            : s,
        ),

      setMortgage: (m) => set((s) => ({ mortgage: { ...s.mortgage, ...m } })),
      setProperty: (p) => set((s) => ({ property: { ...s.property, ...p } })),
      setHeloc: (h) => set((s) => ({ heloc: { ...s.heloc, ...h } })),
      setVelocity: (v) => set((s) => ({ velocity: { ...s.velocity, ...v } })),

      addScenario: (name, overrides = {}) =>
        set((s) => ({
          scenarios: [...s.scenarios, { id: uid(), name, overrides }],
        })),

      updateScenario: (id, sc) =>
        set((s) => ({
          scenarios: s.scenarios.map((x) => (x.id === id ? { ...x, ...sc } : x)),
        })),

      removeScenario: (id) =>
        set((s) => ({ scenarios: s.scenarios.filter((x) => x.id !== id) })),

      setDtiThreshold: (pct) => set({ dtiThresholdPct: pct }),

      resetAll: () => set(initialState()),
    }),
    { name: 'velocity-heloc-planner-v1' },
  ),
);

/**
 * Zustand persist rehydrates from localStorage after mount; gate any
 * state-dependent rendering on this to avoid hydration mismatches.
 */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
