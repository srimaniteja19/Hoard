"use client";

import React, { useMemo } from "react";
import { FinancialOverviewPayload } from "@/lib/ledger/types";
import { formatCurrency, formatSignedCurrency } from "@/lib/ledger/formatters";
import { calculateDebtPayoff } from "@/lib/ledger/debtPayoff";
import { playSound } from "@/lib/sound";
import {
  Sparkles,
  ArrowRight,
  TrendingUp,
  CreditCard,
  BellRing,
  Coins,
  Flame,
  SlidersHorizontal,
  Receipt,
  Landmark,
  ShieldCheck,
  ChevronRight,
  Plus,
} from "lucide-react";
import { SubscriptionBreakdownChart } from "./charts/SubscriptionBreakdownChart";
import { CashFlowVelocityWaterfall } from "./charts/CashFlowVelocityWaterfall";
import { MarketTickerTape } from "./MarketTickerTape";

interface LedgerOverviewProps {
  overview: FinancialOverviewPayload;
  onNavigateTab: (tab: "OVERVIEW" | "DAILY" | "SUBSCRIPTIONS" | "INVESTMENTS" | "DEBTS" | "CASHFLOW" | "NETWORTH") => void;
  onAddSubscription: () => void;
  onAddDebt: () => void;
  onAddAsset: () => void;
  onAddIncome: () => void;
  onOpenAudit: () => void;
  onOpenFireWarRoom: () => void;
  onOpenSurplusSweeper: () => void;
  onOpenReceipt: () => void;
  onOpenMarketOracle: () => void;
  currency?: string;
  investmentCurrency?: string;
  pinnedTickerIds?: string[];
}

export const LedgerOverview: React.FC<LedgerOverviewProps> = ({
  overview,
  onNavigateTab,
  onAddAsset,
  onAddIncome,
  onOpenAudit,
  onOpenFireWarRoom,
  onOpenSurplusSweeper,
  onOpenReceipt,
  onOpenMarketOracle,
  currency = "USD",
  investmentCurrency = "INR",
  pinnedTickerIds,
}) => {
  const { metrics, debts, incomes, assets, investments = [] } = overview;
  const { subscriptionMetrics, investmentMetrics, cashFlow, netWorth, avalanchePayoff, dailyMetrics } = metrics;

  const urgentRenewals = subscriptionMetrics.upcomingRenewals.filter((r) => r.daysUntil <= 7);
  const activeDebts = debts.filter((d) => !d.isPaidOff && d.balance > 0);
  const hasIncomeOrAssets = incomes.length > 0 || assets.length > 0;

  const extra100Simulation = useMemo(() => {
    if (activeDebts.length === 0) return null;
    return calculateDebtPayoff(debts, "AVALANCHE", 100, 0);
  }, [debts, activeDebts.length]);

  const assetSegments = useMemo(() => {
    if (netWorth.totalAssets <= 0) return [];
    return [
      { key: "liquid", label: "Liquid Cash", value: netWorth.totalLiquidCash, tone: "var(--cyan)" },
      { key: "investments", label: "Investments", value: netWorth.totalInvestments, tone: "var(--yel)" },
      { key: "retirement", label: "Retirement", value: netWorth.totalRetirement, tone: "var(--violet)" },
      { key: "realestate", label: "Real Estate", value: netWorth.totalRealEstate, tone: "var(--mint)" },
      { key: "crypto", label: "Crypto", value: netWorth.totalCrypto, tone: "var(--pink)" },
      { key: "other", label: "Other", value: netWorth.totalOtherAssets, tone: "var(--orange)" },
    ].filter((s) => s.value > 0);
  }, [netWorth]);

  const spentTodayPct =
    dailyMetrics && dailyMetrics.baseDailyAllowance > 0
      ? Math.min(100, Math.round((dailyMetrics.spentToday / dailyMetrics.baseDailyAllowance) * 100))
      : 0;

  const auditAnalysis = overview.latestAudit?.analysis as
    | { healthScore?: number; subscriptionCullList?: unknown[] }
    | undefined;

  return (
    <div className="lg-overview-root">
      {/* ── MARKET QUOTES STRIP ── */}
      <MarketTickerTape onOpenOracle={onOpenMarketOracle} pinnedIds={pinnedTickerIds} />

      {/* ── UPCOMING 7-DAY RENEWAL NOTICE ── */}
      {urgentRenewals.length > 0 && (
        <div className="ledger-alert-banner" role="status">
          <div className="ledger-alert-banner__left">
            <BellRing size={17} aria-hidden="true" />
            <div>
              <h3 className="ledger-alert-banner__title">
                {urgentRenewals.length} {urgentRenewals.length === 1 ? "renewal" : "renewals"} due within 7 days
              </h3>
              <p className="ledger-alert-banner__body">
                {urgentRenewals
                  .map((r) => `${r.name} (${formatCurrency(r.amount, 2, currency)} in ${r.daysUntil === 0 ? "today" : `${r.daysUntil}d`})`)
                  .join(" · ")}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn-ledger"
            onClick={() => {
              playSound.click();
              onNavigateTab("SUBSCRIPTIONS");
            }}
          >
            <span>Manage subscriptions</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ── TWO-COLUMN WORKBENCH: BALANCE SHEET & PACING ── */}
      <div className="lg-overview-grid">
        {/* LEFT COLUMN: Balance Sheet + Cash Flow Statement + Charts */}
        <div className="lg-stack">
          {/* 1. Net Worth & Balance Sheet Composition */}
          <section className="lg-panel" aria-label="Balance sheet">
            <div className="lg-panel-head">
              <div className="lg-panel-title-wrap">
                <Landmark size={16} aria-hidden="true" />
                <h3>Balance Sheet</h3>
              </div>
              <div className="lg-panel-actions">
                <span className={`lg-pill ${netWorth.netWorth >= 0 ? "is-pos" : "is-neg"}`}>
                  {netWorth.netWorth >= 0 ? "Solvent" : "Net deficit"}
                </span>
                <button
                  type="button"
                  className="lg-link-btn"
                  onClick={() => {
                    playSound.click();
                    onNavigateTab("NETWORTH");
                  }}
                >
                  <span>Assets ({assets.length})</span>
                  <ChevronRight size={13} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg-balance-hero">
              <div>
                <div className={`lg-big-figure ${netWorth.netWorth >= 0 ? "" : "is-neg"}`}>
                  {formatCurrency(netWorth.netWorth, 2, currency)}
                </div>
                <div className="lg-figure-caption">
                  {formatCurrency(netWorth.totalAssets, 0, currency)} assets minus{" "}
                  {formatCurrency(netWorth.totalLiabilities, 0, currency)} liabilities
                </div>
              </div>

              <div className="lg-balance-pair">
                <button
                  type="button"
                  className="lg-mini-stat"
                  onClick={() => {
                    playSound.click();
                    onNavigateTab("NETWORTH");
                  }}
                >
                  <span className="lg-mini-stat__label">Total assets</span>
                  <span className="lg-mini-stat__val is-pos">
                    {formatCurrency(netWorth.totalAssets, 0, currency)}
                  </span>
                </button>
                <button
                  type="button"
                  className="lg-mini-stat"
                  onClick={() => {
                    playSound.click();
                    onNavigateTab("DEBTS");
                  }}
                >
                  <span className="lg-mini-stat__label">Total debt</span>
                  <span className={`lg-mini-stat__val ${netWorth.totalLiabilities > 0 ? "is-neg" : "is-pos"}`}>
                    {formatCurrency(netWorth.totalLiabilities, 0, currency)}
                  </span>
                </button>
              </div>
            </div>

            {assetSegments.length > 0 && (
              <div className="lg-alloc-block">
                <div className="lg-alloc-bar" role="img" aria-label="Asset allocation breakdown">
                  {assetSegments.map((seg) => {
                    const pct = (seg.value / netWorth.totalAssets) * 100;
                    return (
                      <div
                        key={seg.key}
                        className="lg-alloc-seg"
                        style={{ width: `${pct}%`, background: seg.tone }}
                        title={`${seg.label}: ${formatCurrency(seg.value, 0, currency)} (${Math.round(pct)}%)`}
                      />
                    );
                  })}
                </div>
                <div className="lg-alloc-legend">
                  {assetSegments.map((seg) => {
                    const pct = Math.round((seg.value / netWorth.totalAssets) * 100);
                    return (
                      <span key={seg.key} className="lg-alloc-legend-item">
                        <span className="lg-swatch" style={{ background: seg.tone }} aria-hidden="true" />
                        <span>{seg.label}</span>
                        <b>{pct}%</b>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 2. Monthly Cash Flow Statement */}
          <section className="lg-panel" aria-label="Monthly cash flow statement">
            <div className="lg-panel-head">
              <div className="lg-panel-title-wrap">
                <TrendingUp size={16} aria-hidden="true" />
                <h3>Monthly Cash Flow</h3>
              </div>
              <div className="lg-panel-actions">
                <span className={`lg-pill ${cashFlow.monthlyNetSurplus >= 0 ? "is-pos" : "is-neg"}`}>
                  {cashFlow.savingsRatePct}% savings rate
                </span>
                <button
                  type="button"
                  className="lg-link-btn"
                  onClick={() => {
                    playSound.click();
                    onNavigateTab("CASHFLOW");
                  }}
                >
                  <span>Income ({incomes.length})</span>
                  <ChevronRight size={13} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg-ledger-table">
              <div className="lg-ledger-row">
                <span className="lg-ledger-row__label">Gross monthly inflow</span>
                <span className="lg-ledger-row__val is-pos">
                  {formatSignedCurrency(cashFlow.monthlyGrossIncome, 2, currency)}
                </span>
              </div>

              {cashFlow.monthlyTaxWithholding > 0 && (
                <div className="lg-ledger-row is-sub">
                  <span className="lg-ledger-row__label">Estimated tax withholding</span>
                  <span className="lg-ledger-row__val is-neg">
                    {formatCurrency(-cashFlow.monthlyTaxWithholding, 2, currency)}
                  </span>
                </div>
              )}

              <div className="lg-ledger-row">
                <span className="lg-ledger-row__label">Net take-home pay</span>
                <span className="lg-ledger-row__val">
                  {formatSignedCurrency(cashFlow.monthlyNetTakeHome, 2, currency)}
                </span>
              </div>

              <button
                type="button"
                className="lg-ledger-row is-interactive"
                onClick={() => {
                  playSound.click();
                  onNavigateTab("SUBSCRIPTIONS");
                }}
              >
                <span className="lg-ledger-row__label">
                  Subscriptions
                  <span className="lg-inline-meta">{subscriptionMetrics.activeCount} active</span>
                </span>
                <span className="lg-ledger-row__val is-neg">
                  {formatCurrency(-cashFlow.monthlySubscriptions, 2, currency)}
                </span>
              </button>

              <button
                type="button"
                className="lg-ledger-row is-interactive"
                onClick={() => {
                  playSound.click();
                  onNavigateTab("DEBTS");
                }}
              >
                <span className="lg-ledger-row__label">
                  Debt minimum payments
                  <span className="lg-inline-meta">{activeDebts.length} active</span>
                </span>
                <span className="lg-ledger-row__val is-neg">
                  {formatCurrency(-cashFlow.monthlyDebtMinimums, 2, currency)}
                </span>
              </button>

              {(cashFlow.monthlyRecurringInvestments > 0 || investments.length > 0) && (
                <button
                  type="button"
                  className="lg-ledger-row is-interactive"
                  onClick={() => {
                    playSound.click();
                    onNavigateTab("INVESTMENTS");
                  }}
                >
                  <span className="lg-ledger-row__label">
                    Recurring investments (SIP/DCA)
                    <span className="lg-inline-meta">
                      {investments.length} {investments.length === 1 ? "plan" : "plans"}
                      {investments.length > 0 ? ` · ${investmentMetrics.weightedReturnRatePct}% avg CAGR` : ""}
                    </span>
                  </span>
                  <span className="lg-ledger-row__val is-info">
                    {formatCurrency(-cashFlow.monthlyRecurringInvestments, 2, investmentCurrency)}
                    {(cashFlow.monthlyRecurringInvestmentsUsd ?? 0) > 0 && investmentCurrency !== "USD" && (
                      <span className="lg-inline-meta">
                        ({formatCurrency(-(cashFlow.monthlyRecurringInvestmentsUsd ?? 0), 2, "USD")})
                      </span>
                    )}
                  </span>
                </button>
              )}

              <div className="lg-ledger-row is-total">
                <span className="lg-ledger-row__label">Free monthly surplus</span>
                <span className={`lg-ledger-row__val lg-ledger-row__val--lg ${cashFlow.monthlyNetSurplus >= 0 ? "is-pos" : "is-neg"}`}>
                  {formatSignedCurrency(cashFlow.monthlyNetSurplus, 2, currency)}
                </span>
              </div>
            </div>
          </section>

          {/* 3. Charts when data exists */}
          {overview.subscriptions.length > 0 && (
            <SubscriptionBreakdownChart
              subscriptions={overview.subscriptions}
              onSelectCategory={() => onNavigateTab("SUBSCRIPTIONS")}
              currency={currency}
            />
          )}

          {overview.incomes.length > 0 && (
            <CashFlowVelocityWaterfall
              cashFlow={overview.metrics.cashFlow}
              incomes={overview.incomes}
              currency={currency}
              investmentCurrency={investmentCurrency}
            />
          )}
        </div>

        {/* RIGHT COLUMN: Daily Pacing, Runway & Debt Horizon, Workbench Tools */}
        <div className="lg-stack">
          {/* 1. Today's Daily Pacing */}
          <section className="lg-panel" aria-label="Daily spending allowance">
            <div className="lg-panel-head">
              <div className="lg-panel-title-wrap">
                <Receipt size={16} aria-hidden="true" />
                <h3>Safe to Spend Today</h3>
              </div>
              <button
                type="button"
                className="lg-link-btn"
                onClick={() => {
                  playSound.click();
                  onNavigateTab("DAILY");
                }}
              >
                <span>Daily log</span>
                <ChevronRight size={13} aria-hidden="true" />
              </button>
            </div>

            {!hasIncomeOrAssets ? (
              <div className="lg-empty-inline">
                <p>Add an income stream or liquid asset to calculate your daily discretionary allowance.</p>
                <div className="lg-empty-inline__actions">
                  <button
                    type="button"
                    className="btn-ledger btn-ledger-primary"
                    onClick={() => {
                      playSound.click();
                      onAddIncome();
                    }}
                  >
                    <Plus size={13} aria-hidden="true" />
                    Add income
                  </button>
                  <button
                    type="button"
                    className="btn-ledger"
                    onClick={() => {
                      playSound.click();
                      onAddAsset();
                    }}
                  >
                    <Plus size={13} aria-hidden="true" />
                    Add asset
                  </button>
                </div>
              </div>
            ) : dailyMetrics ? (
              <div className="lg-pacing-summary">
                <div className="lg-pacing-top">
                  <div className={`lg-big-figure ${dailyMetrics.isOverBudgetToday ? "is-neg" : "is-pos"}`}>
                    {formatCurrency(Math.abs(dailyMetrics.safeToSpendToday), 0, currency)}
                  </div>
                  <span className={`lg-pill ${dailyMetrics.isOverBudgetToday ? "is-neg" : "is-pos"}`}>
                    {dailyMetrics.isOverBudgetToday ? "Over today" : "Remaining"}
                  </span>
                </div>

                <div className="lg-progress-track" aria-hidden="true">
                  <div
                    className={`lg-progress-fill ${dailyMetrics.isOverBudgetToday ? "is-neg" : "is-pos"}`}
                    style={{ width: `${spentTodayPct}%` }}
                  />
                </div>

                <div className="lg-figure-caption">
                  {formatCurrency(dailyMetrics.spentToday, 0, currency)} spent of{" "}
                  {formatCurrency(dailyMetrics.baseDailyAllowance, 0, currency)}/day · {dailyMetrics.daysRemaining}d left in cycle
                </div>
              </div>
            ) : null}
          </section>

          {/* 2. Liquid Runway & Debt Payoff Horizon */}
          <section className="lg-panel" aria-label="Runway and debt payoff">
            <div className="lg-panel-head">
              <div className="lg-panel-title-wrap">
                <ShieldCheck size={16} aria-hidden="true" />
                <h3>Runway &amp; Debt Horizon</h3>
              </div>
              <button
                type="button"
                className="lg-link-btn"
                onClick={() => {
                  playSound.click();
                  onNavigateTab("DEBTS");
                }}
              >
                <span>Payoff simulator</span>
                <ChevronRight size={13} aria-hidden="true" />
              </button>
            </div>

            <div className="lg-runway-row">
              <div>
                <div className="lg-mini-stat__label">Liquid emergency runway</div>
                <div className="lg-runway-val">{cashFlow.runwayMonths.toFixed(1)} months</div>
                <div className="lg-figure-caption">
                  {formatCurrency(cashFlow.liquidCashTotal, 0, currency)} cash ÷{" "}
                  {formatCurrency(cashFlow.totalFixedOutflow, 0, currency)}/mo fixed outflow
                </div>
              </div>
              <span
                className={`lg-pill ${
                  cashFlow.runwayMonths >= 6
                    ? "is-pos"
                    : cashFlow.runwayMonths >= 3
                    ? "is-warn"
                    : "is-neg"
                }`}
              >
                {cashFlow.runwayMonths >= 6 ? "Strong" : cashFlow.runwayMonths >= 3 ? "Stable" : "Low buffer"}
              </span>
            </div>

            <div className="lg-divider" />

            {activeDebts.length === 0 ? (
              <div className="lg-debt-free-note">
                <span>Zero active debt liabilities recorded.</span>
              </div>
            ) : (
              <div className="lg-debt-summary">
                <div className="lg-debt-summary__head">
                  <div>
                    <div className="lg-mini-stat__label">Avalanche debt-free target</div>
                    <div className="lg-debt-summary__date">{avalanchePayoff.debtFreeDate}</div>
                  </div>
                  <span className="lg-pill is-neg">{avalanchePayoff.monthsToPayoff} mos</span>
                </div>

                {extra100Simulation && extra100Simulation.interestSavedVsMinimums > 0 && (
                  <div className="lg-callout-note">
                    Adding <b>+{formatCurrency(100, 0, currency)}/mo</b> saves{" "}
                    <b>{formatCurrency(extra100Simulation.interestSavedVsMinimums, 0, currency)}</b> in interest and{" "}
                    <b>{extra100Simulation.monthsSavedVsMinimums} months</b>.
                  </div>
                )}

                <div className="lg-debt-mini-list">
                  {activeDebts.slice(0, 3).map((d) => (
                    <div key={d.id} className="lg-ledger-row">
                      <span className="lg-ledger-row__label">
                        {d.name}
                        <span className="lg-inline-meta">{d.interestRate}% APR</span>
                      </span>
                      <span className="lg-ledger-row__val">{formatCurrency(d.balance, 0, currency)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 3. Planning Tools & Exports */}
          <section className="lg-panel" aria-label="Planning tools and exports">
            <div className="lg-panel-head">
              <div className="lg-panel-title-wrap">
                <SlidersHorizontal size={16} aria-hidden="true" />
                <h3>Planning &amp; Reports</h3>
              </div>
            </div>

            <div className="lg-tools-list">
              <button
                type="button"
                className="lg-tool-row"
                onClick={() => {
                  playSound.click();
                  onOpenAudit();
                }}
              >
                <span className="lg-tool-row__icon is-warn">
                  <Sparkles size={15} aria-hidden="true" />
                </span>
                <span className="lg-tool-row__text">
                  <strong>AI Financial Audit</strong>
                  <small>
                    {auditAnalysis
                      ? `Health score ${auditAnalysis.healthScore ?? 80}/100 · ${auditAnalysis.subscriptionCullList?.length ?? 0} flagged leaks`
                      : "Analyze burn, APR drag, and 10-year compounding trajectory"}
                  </small>
                </span>
                <ChevronRight size={15} className="lg-tool-row__chev" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="lg-tool-row"
                onClick={() => {
                  playSound.click();
                  onOpenFireWarRoom();
                }}
              >
                <span className="lg-tool-row__icon is-neg">
                  <Flame size={15} aria-hidden="true" />
                </span>
                <span className="lg-tool-row__text">
                  <strong>FIRE Horizon Simulator</strong>
                  <small>Model retirement target, withdrawal rate, and savings boosts</small>
                </span>
                <ChevronRight size={15} className="lg-tool-row__chev" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="lg-tool-row"
                onClick={() => {
                  playSound.click();
                  onOpenSurplusSweeper();
                }}
              >
                <span className="lg-tool-row__icon is-info">
                  <CreditCard size={15} aria-hidden="true" />
                </span>
                <span className="lg-tool-row__text">
                  <strong>Monthly Surplus Planner</strong>
                  <small>
                    Allocate {formatSignedCurrency(cashFlow.monthlyNetSurplus, 0, currency)}/mo across debt, SIPs, and cash
                  </small>
                </span>
                <ChevronRight size={15} className="lg-tool-row__chev" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="lg-tool-row"
                onClick={() => {
                  playSound.click();
                  onOpenReceipt();
                }}
              >
                <span className="lg-tool-row__icon is-pos">
                  <Receipt size={15} aria-hidden="true" />
                </span>
                <span className="lg-tool-row__text">
                  <strong>Balance Sheet Statement</strong>
                  <small>Export plain-text, print, or PNG summary voucher</small>
                </span>
                <ChevronRight size={15} className="lg-tool-row__chev" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="lg-tool-row"
                onClick={() => {
                  playSound.click();
                  onOpenMarketOracle();
                }}
              >
                <span className="lg-tool-row__icon is-violet">
                  <Coins size={15} aria-hidden="true" />
                </span>
                <span className="lg-tool-row__text">
                  <strong>Market Quotes</strong>
                  <small>Spot metals, crypto, mutual funds, and equities in USD &amp; INR</small>
                </span>
                <ChevronRight size={15} className="lg-tool-row__chev" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
