---
version: 1
slug: "src-app-app-ledger-page-tsx"
primary_target: "src/app/(app)/ledger/page.tsx"
related_targets:
  - "src/components/ledger/LedgerOverview.tsx"
  - "src/components/ledger/MarketTickerTape.tsx"
  - "src/components/ledger/DailyExpenseTracker.tsx"
  - "src/components/ledger/ExpenseArchiveView.tsx"
  - "src/components/ledger/ExpenseAnalyticsView.tsx"
  - "src/components/ledger/SubscriptionTracker.tsx"
  - "src/components/ledger/RecurringInvestmentsTracker.tsx"
  - "src/components/ledger/InvestmentRealtimeAnalysis.tsx"
  - "src/components/ledger/DebtPayoffTracker.tsx"
  - "src/components/ledger/DebtObligationBanner.tsx"
  - "src/components/ledger/DebtPaymentHistoryList.tsx"
  - "src/components/ledger/CashFlowPlanner.tsx"
  - "src/components/ledger/AssetsNetWorth.tsx"
  - "src/styles/ledger.css"
---

# Ledger (`/ledger`)

- **Mode:** Operate
- **Scope:** Personal financial ledger, daily discretionary pacing, recurring subscriptions, recurring investments (SIP/DCA), debt payoff simulator, monthly cash flow, and net worth balance sheet.

## Direction contract

- **THESIS:** Archival Sovereign Folio & Cash-Flow Workbench — crisp `1.5px`–`2px` architectural ink borders, classic accounting double-rule totals, dot-matrix canvas paper, 7-sector chromatic accents (`--yel`, `--orange`, `--violet`, `--mint`, `--pink`, `--cyan`, `--lime`), and interactive SVG visualizations (Sankey flow stream, stepped waterfall bridge, dual-ring solvency sunburst, compounding area wedge, trajectory fan chart, and 14-day spend rhythm bars) harmonized across all 6 Hoard editorial themes.
- **OWN-WORLD:** Uses Hoard's 6 curated editorial themes (`--cream`, `--paper`, `--card`, `--shelf`, `--ink`, `--border-ink`, `--shadow-ink`, and semantic accents `--yel`, `--yellow`, `--pink`, `--cyan`, `--lime`, `--orange`, `--violet`, `--mint`) mixed via `color-mix(in oklab, ...)` and `color-mix(in srgb, ...)` for rich tinted surfaces, graph-paper chart plots, and high-contrast typography.
- **STORY:** The owner opens `/ledger` to immediately read their Net Worth Hero Folio, Solvency & Savings Velocity dial, Cash-Flow Sankey Stream, Safe-to-Spend 14-day rhythm, Liquid Runway, and Debt Horizon, or switches across the 7 chromatic sectors (`1`–`7`) to log expenses, audit subscriptions, execute SIPs, simulate payoff curves, and rebalance net worth.
- **FIRST VIEWPORT:** Masthead (`Financial Ledger` `<h2>` + entry count + `AI Audit` + contextual `+ Add` action), sticky glassmorphic 7-sector switcher with per-sector color indicators, live broadsheet market tape, Sovereign Hero Folio (Net Worth + Savings Dial + Interactive Allocation Strip), and a 2-column Cash-Flow & Pacing workbench.
- **FORM:** Archival Sovereign Folio & Cash-Flow Workbench inside Hoard's 6-theme system.
- **FINISH:** Verified with `tsc --noEmit`, `vitest`, Impeccable mechanical detector, and hex-safety verification.
