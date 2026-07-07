# Velocity Banking & First-Lien HELOC Planner

A professional-grade financial planning application that combines:

1. **First-Lien HELOC Qualification Calculator** — max line, CLTV, available credit, payment-shock analysis
2. **Velocity Banking Simulator** — month-by-month engine for paycheck parking + chunk payments
3. **Mortgage Payoff Calculator** — full amortization baseline with extra-principal support
4. **Cash Flow Analyzer** — income, expenses, DTI, savings rate, health gauges
5. **Scenario Comparison** — unlimited what-if scenarios with charts and risk scores

> **Educational modeling only.** This application does not replace underwriting decisions and does
> not provide financial, lending, or tax advice.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 59 unit tests for the calculation engine
npm run build      # static export to ./out (deployable anywhere)
```

## Architecture

```
src/
├── lib/engine/          Pure TypeScript calculation engine — NO UI dependencies
│   ├── mortgage.ts      Amortization, payment formulas, daily/monthly interest
│   ├── heloc.ts         First-lien capacity, CLTV, min-payment rules, projections
│   ├── velocity.ts      Month-by-month velocity banking simulator + comparison
│   ├── cashflow.ts      Income/expense normalization, DTI, health bands
│   ├── risk.ts          Risk warnings (why / impact / improve) + pass/fail criteria
│   └── __tests__/       Vitest unit tests with analytical benchmarks
├── store/               Zustand store, persisted to localStorage
├── components/          UI primitives, charts (Recharts), app shell
└── app/                 Next.js App Router pages (static export)
```

**Engine/UI separation:** every calculation lives in `src/lib/engine` and is deterministic and unit
tested. The UI layer only formats and displays engine output. Calculations complete in well under
100 ms for 50-year simulations; results update instantly as inputs change.

## The simulation model

Each simulated month:

1. Annual escalations apply (income growth, expense inflation, HELOC rate drift, annual fee)
2. A **chunk payment** moves from the HELOC to mortgage principal when scheduled and utilization
   headroom allows (default cap: 80% of the line)
3. Mortgage interest accrues; the scheduled P&I payment (plus any extra principal) applies
4. HELOC interest accrues and capitalizes onto the balance
5. **Cash flow sweeps**: net income minus bills minus the mortgage payment pays the HELOC down;
   once the HELOC is clear, surplus builds cash reserves; shortfalls draw reserves, then the line
6. Balances, equity, net worth, utilization, and cumulative interest are recorded

The run ends when both balances reach zero, or at the 50-year cap (reported as a failure with the
reason). The baseline for every comparison is the same mortgage on its normal schedule.

## Human-factors design

- Progressive disclosure (advanced options behind expanders)
- Plain-English explanation under every module
- Tooltips on every financial term; no unexplained jargon
- Inline validation with visible error text
- Status = color **plus** icon and label, never color alone
- Keyboard-navigable native controls; WCAG-oriented contrast in light and dark themes
- Responsive: desktop, tablet, and mobile

## Exports

- Amortization schedule (CSV)
- Velocity banking timeline (CSV — every simulated month)
- Financial summary (CSV)
- Printable report (browser print → PDF)

## Tech stack

Next.js 15 (App Router, static export) · React 19 · TypeScript (strict) · Tailwind CSS ·
Zustand (persisted) · Recharts · Vitest

## Roadmap

Multiple mortgages, ARM forecasting, Monte Carlo rate/income simulation, refinance comparison,
debt avalanche/snowball, Plaid sync, collaborative planning, and native mobile apps — see the
project specification for the full list.
