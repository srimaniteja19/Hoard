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

- **THESIS:** Editorial Balance Sheet & Cash-Flow Workbench — replace performative dark-chrome terminal headers, zero-blur block shadows, hardcoded hex colors, and emoji clutter with crisp hairline-bordered paper surfaces, tabular accounting numerals, and unified Lucide iconography across all 6 Hoard themes.
- **OWN-WORLD:** Uses Hoard's 6 curated editorial themes (`--cream`, `--paper`, `--card`, `--shelf`, `--ink`, `--border-ink`, `--shadow-ink`, and semantic accents `--yel`, `--yellow`, `--pink`, `--cyan`, `--lime`, `--orange`, `--violet`, `--mint`) mixed via `color-mix(in srgb, ...)` for contrast-safe status chips, charts, and surfaces.
- **STORY:** The owner opens `/ledger` to immediately read their real Net Worth, Monthly Cash Flow Statement, Safe-to-Spend daily allowance, Liquid Runway, and Debt Horizon in one clean two-column overview, or switches across the 7 tabs (`1`–`7`) to log expenses, audit subscriptions, record SIPs, simulate debt payoff, and review assets.
- **FIRST VIEWPORT:** Masthead (`Financial Ledger` `<h2>` + entry count + `AI Auditor` + contextual `+ Add` action), clean segmented 7-tab switcher, compact theme-native market ticker strip, and a 2-column balance-sheet & pacing workbench (`minmax(0, 1.45fr) minmax(300px, 1fr)`).
- **FORM:** Editorial Balance Sheet & Cash-Flow Workbench inside Hoard's 6-theme system.
- **FINISH:** Verified with `tsc --noEmit`, `vitest`, Impeccable mechanical detector, and live browser inspection across light and dark themes at desktop and mobile viewports.
