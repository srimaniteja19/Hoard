"use client";

import React, { useMemo, useState } from "react";
import { FinancialOverviewPayload } from "@/lib/ledger/types";
import { formatCurrency, formatSignedCurrency } from "@/lib/ledger/formatters";
import { calculateDebtPayoff } from "@/lib/ledger/debtPayoff";
import { playSound } from "@/lib/sound";
import {
  ArrowRight,
  BellRing,
  ChevronRight,
  Coins,
  CreditCard,
  Flame,
  Landmark,
  Plus,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { SubscriptionBreakdownChart } from "./charts/SubscriptionBreakdownChart";
import { CashFlowVelocityWaterfall } from "./charts/CashFlowVelocityWaterfall";
import { MarketTickerTape } from "./MarketTickerTape";

interface LedgerOverviewProps {
  overview: FinancialOverviewPayload;
  onNavigateTab: (
    tab:
      | "OVERVIEW"
      | "DAILY"
      | "SUBSCRIPTIONS"
      | "INVESTMENTS"
      | "DEBTS"
      | "CASHFLOW"
      | "NETWORTH"
  ) => void;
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
  const [hoveredAssetSeg, setHoveredAssetSeg] = useState<string | null>(null);

  const { metrics, debts, incomes, assets, investments = [] } = overview;
  const {
    subscriptionMetrics,
    investmentMetrics,
    cashFlow,
    netWorth,
    avalanchePayoff,
    dailyMetrics,
  } = metrics;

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
      { key: "other", label: "Other Assets", value: netWorth.totalOtherAssets, tone: "var(--orange)" },
    ].filter((s) => s.value > 0);
  }, [netWorth]);

  const activeAssetSeg = hoveredAssetSeg
    ? assetSegments.find((s) => s.key === hoveredAssetSeg)
    : null;

  const spentTodayPct =
    dailyMetrics && dailyMetrics.baseDailyAllowance > 0
      ? Math.min(100, Math.round((dailyMetrics.spentToday / dailyMetrics.baseDailyAllowance) * 100))
      : 0;

  const recentFourteenDays = useMemo(() => {
    if (!dailyMetrics?.monthDailyBreakdown?.length) return [];
    const pastAndToday = dailyMetrics.monthDailyBreakdown.filter((d) => !d.isFuture);
    return pastAndToday.slice(-14);
  }, [dailyMetrics]);

  const maxRecentSpend = useMemo(() => {
    const cap = dailyMetrics?.baseDailyAllowance || 50;
    const maxDay = recentFourteenDays.reduce((m, d) => Math.max(m, d.spent), 0);
    return Math.max(cap * 1.15, maxDay * 1.08, 10);
  }, [recentFourteenDays, dailyMetrics?.baseDailyAllowance]);

  const auditAnalysis = overview.latestAudit?.analysis as
    | { healthScore?: number; subscriptionCullList?: unknown[] }
    | undefined;

  // Semi-circular Savings Velocity & Solvency Dial geometry
  const gaugeRadius = 56;
  const gaugeCx = 74;
  const gaugeCy = 66;
  const gaugeArcLen = Math.PI * gaugeRadius;
  const clampedSavingsPct = Math.max(0, Math.min(100, cashFlow.savingsRatePct));
  const gaugeFillLen = (clampedSavingsPct / 100) * gaugeArcLen;

  return (
    <div className="lg-overview-root">
      {/* ── MARKET WIRE STRIP ── */}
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
                  .map(
                    (r) =>
                      `${r.name} (${formatCurrency(r.amount, 2, currency)} ${r.daysUntil === 0 ? "today" : `in ${r.daysUntil}d`})`
                  )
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

      {/* ── SOVEREIGN HERO FOLIO PLATE ── */}
      <section className="lg-hero-folio" aria-label="Sovereign financial summary">
        <div className="lg-hero-folio__grid">
          {/* Primary Net Worth & Cash Flow Readout */}
          <div className="lg-hero-folio__lead">
            <div className="lg-hero-folio__head">
              <span className="lg-panel-title-wrap">
                <Landmark size={16} aria-hidden="true" />
                <h3>Balance Sheet Position</h3>
              </span>
              <span className={`lg-pill ${netWorth.netWorth >= 0 ? "is-pos" : "is-neg"}`}>
                {netWorth.netWorth >= 0 ? "Solvent" : "Net deficit"}
              </span>
            </div>

            <div className="lg-hero-folio__figures tabular-nums">
              <div>
                <div className={`lg-hero-networth ${netWorth.netWorth >= 0 ? "" : "is-neg"}`}>
                  {formatCurrency(netWorth.netWorth, 2, currency)}
                </div>
                <div className="lg-figure-caption">
                  {formatCurrency(netWorth.totalAssets, 0, currency)} gross assets less{" "}
                  {formatCurrency(netWorth.totalLiabilities, 0, currency)} debt principal
                </div>
              </div>

              <div className="lg-hero-chips">
                <button
                  type="button"
                  className="lg-hero-chip"
                  onClick={() => {
                    playSound.click();
                    onNavigateTab("NETWORTH");
                  }}
                >
                  <span>Liquid Cash</span>
                  <strong className="is-info">{formatCurrency(cashFlow.liquidCashTotal, 0, currency)}</strong>
                </button>
                <button
                  type="button"
                  className="lg-hero-chip"
                  onClick={() => {
                    playSound.click();
                    onNavigateTab("CASHFLOW");
                  }}
                >
                  <span>Monthly Surplus</span>
                  <strong className={cashFlow.monthlyNetSurplus >= 0 ? "is-pos" : "is-neg"}>
                    {formatSignedCurrency(cashFlow.monthlyNetSurplus, 0, currency)}
                  </strong>
                </button>
                <button
                  type="button"
                  className="lg-hero-chip"
                  onClick={() => {
                    playSound.click();
                    onNavigateTab("INVESTMENTS");
                  }}
                >
                  <span>Wealth Velocity</span>
                  <strong style={{ color: "var(--lg-violet)" }}>
                    {cashFlow.wealthVelocityPct.toFixed(1)}%
                  </strong>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Semi-Circular Savings Velocity Dial */}
          <div className="lg-solvency-dial tabular-nums" aria-label="Savings rate dial">
            <svg viewBox="0 0 148 84" className="lg-solvency-dial__svg" aria-hidden="true">
              <path
                d={`M ${gaugeCx - gaugeRadius} ${gaugeCy} A ${gaugeRadius} ${gaugeRadius} 0 0 1 ${gaugeCx + gaugeRadius} ${gaugeCy}`}
                fill="none"
                stroke="var(--ink)"
                strokeOpacity="0.12"
                strokeWidth="11"
                strokeLinecap="round"
              />
              <path
                d={`M ${gaugeCx - gaugeRadius} ${gaugeCy} A ${gaugeRadius} ${gaugeRadius} 0 0 1 ${gaugeCx + gaugeRadius} ${gaugeCy}`}
                fill="none"
                stroke={cashFlow.savingsRatePct >= 20 ? "var(--mint)" : cashFlow.savingsRatePct >= 0 ? "var(--yel)" : "var(--pink)"}
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={`${gaugeFillLen.toFixed(1)} ${gaugeArcLen.toFixed(1)}`}
              />
            </svg>
            <div className="lg-solvency-dial__readout">
              <strong>{cashFlow.savingsRatePct.toFixed(1)}%</strong>
              <span>Savings Rate</span>
            </div>
            <div className="lg-solvency-dial__meta">
              <span>Runway {cashFlow.runwayMonths.toFixed(1)} mo</span>
              <span>·</span>
              <span>Debt Ratio {netWorth.debtToAssetRatioPct.toFixed(0)}%</span>
            </div>
          </div>
        </div>

        {/* Interactive Asset Class Strip */}
        {assetSegments.length > 0 && (
          <div className="lg-hero-folio__alloc">
            <div className="lg-alloc-bar lg-alloc-bar--tall" role="img" aria-label="Asset allocation breakdown">
              {assetSegments.map((seg) => {
                const pct = (seg.value / netWorth.totalAssets) * 100;
                const isHovered = hoveredAssetSeg === seg.key;
                return (
                  <div
                    key={seg.key}
                    className="lg-alloc-seg"
                    style={{
                      width: `${Math.max(2, pct)}%`,
                      background: seg.tone,
                      opacity: hoveredAssetSeg && !isHovered ? 0.4 : 1,
                      cursor: "pointer",
                    }}
                    onMouseEnter={() => setHoveredAssetSeg(seg.key)}
                    onMouseLeave={() => setHoveredAssetSeg(null)}
                    title={`${seg.label}: ${formatCurrency(seg.value, 0, currency)} (${Math.round(pct)}%)`}
                  />
                );
              })}
            </div>
            <div className="lg-hero-folio__alloc-foot tabular-nums">
              <div className="lg-alloc-legend">
                {assetSegments.map((seg) => {
                  const pct = Math.round((seg.value / netWorth.totalAssets) * 100);
                  return (
                    <button
                      key={seg.key}
                      type="button"
                      className={`lg-alloc-legend-item lg-alloc-legend-btn ${hoveredAssetSeg === seg.key ? "active" : ""}`}
                      onMouseEnter={() => setHoveredAssetSeg(seg.key)}
                      onMouseLeave={() => setHoveredAssetSeg(null)}
                      onClick={() => onNavigateTab("NETWORTH")}
                    >
                      <span className="lg-swatch" style={{ background: seg.tone }} aria-hidden="true" />
                      <span>{seg.label}</span>
                      <b>{pct}%</b>
                    </button>
                  );
                })}
              </div>
              {activeAssetSeg && (
                <div className="lg-pill">
                  {activeAssetSeg.label}:{" "}
                  <strong>{formatCurrency(activeAssetSeg.value, 0, currency)}</strong>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ── TWO-COLUMN WORKBENCH: FLOW STREAM + STATEMENT | DAILY RHYTHM + HORIZON + STUDIO ── */}
      <div className="lg-overview-grid">
        {/* LEFT COLUMN */}
        <div className="lg-stack">
          {/* 1. Cash-Flow Stream & Stepped Bridge */}
          {(overview.incomes.length > 0 || cashFlow.totalFixedOutflow > 0) && (
            <CashFlowVelocityWaterfall
              cashFlow={overview.metrics.cashFlow}
              incomes={overview.incomes}
              currency={currency}
              investmentCurrency={investmentCurrency}
              onNavigateTab={(tab) => {
                playSound.click();
                onNavigateTab(tab);
              }}
            />
          )}

          {/* 2. Monthly Accounting Statement */}
          <section className="lg-panel" aria-label="Monthly cash flow statement">
            <div className="lg-panel-head">
              <div className="lg-panel-title-wrap">
                <TrendingUp size={16} aria-hidden="true" />
                <h3>Monthly Accounting Statement</h3>
              </div>
              <div className="lg-panel-actions">
                <span className={`lg-pill ${cashFlow.monthlyNetSurplus >= 0 ? "is-pos" : "is-neg"}`}>
                  {cashFlow.savingsRatePct}% retained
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

              <div className="lg-ledger-row is-summary">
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
                      {investments.length > 0 ? ` · ${investmentMetrics.weightedReturnRatePct}% CAGR` : ""}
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
                <span
                  className={`lg-ledger-row__val lg-ledger-row__val--lg ${
                    cashFlow.monthlyNetSurplus >= 0 ? "is-pos" : "is-neg"
                  }`}
                >
                  {formatSignedCurrency(cashFlow.monthlyNetSurplus, 2, currency)}
                </span>
              </div>
            </div>
          </section>

          {/* 3. Recurring Burn Ring */}
          {overview.subscriptions.length > 0 && (
            <SubscriptionBreakdownChart
              subscriptions={overview.subscriptions}
              onSelectCategory={() => onNavigateTab("SUBSCRIPTIONS")}
              currency={currency}
            />
          )}
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg-stack">
          {/* 1. Safe-to-Spend Today + 14-Day Spend Rhythm */}
          <section className="lg-panel" aria-label="Daily spending allowance">
            <div className="lg-panel-head">
              <div className="lg-panel-title-wrap">
                <Receipt size={16} style={{ color: "var(--orange)" }} aria-hidden="true" />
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
                <div
                  className={`lg-pacing-plate ${
                    dailyMetrics.isOverBudgetToday ? "is-over" : "is-under"
                  }`}
                >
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

                  <div className="lg-figure-caption tabular-nums">
                    {formatCurrency(dailyMetrics.spentToday, 0, currency)} spent of{" "}
                    {formatCurrency(dailyMetrics.baseDailyAllowance, 0, currency)}/day ·{" "}
                    {dailyMetrics.daysRemaining}d left in cycle
                  </div>
                </div>

                {/* 14-Day Spend Rhythm Spark Bars */}
                {recentFourteenDays.length > 0 && (
                  <div className="lg-spark14-wrap" aria-label="14-day daily spend rhythm">
                    <div className="lg-spark14-head">
                      <span>Recent Daily Rhythm</span>
                      <span className="tabular-nums">
                        Limit {formatCurrency(dailyMetrics.baseDailyAllowance, 0, currency)}
                      </span>
                    </div>
                    <div className="lg-spark14-bars">
                      {recentFourteenDays.map((day) => {
                        const hPct = Math.max(8, Math.round((day.spent / maxRecentSpend) * 100));
                        return (
                          <div
                            key={day.date}
                            className="lg-spark14-col"
                            title={`${day.date}: ${formatCurrency(day.spent, 2, currency)}`}
                          >
                            <div
                              className={`lg-spark14-bar ${
                                day.isOverBudget
                                  ? "is-over"
                                  : day.isToday
                                    ? "is-today"
                                    : ""
                              }`}
                              style={{ height: `${hPct}%` }}
                            />
                            <span className="lg-spark14-lbl">{day.dayOfMonth}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </section>

          {/* 2. Liquid Runway & Debt Payoff Horizon */}
          <section className="lg-panel" aria-label="Runway and debt payoff">
            <div className="lg-panel-head">
              <div className="lg-panel-title-wrap">
                <ShieldCheck size={16} style={{ color: "var(--cyan)" }} aria-hidden="true" />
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
                <div className="lg-runway-val tabular-nums">{cashFlow.runwayMonths.toFixed(1)} months</div>
                <div className="lg-figure-caption tabular-nums">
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
                {cashFlow.runwayMonths >= 6 ? "Fortress" : cashFlow.runwayMonths >= 3 ? "Stable" : "Thin buffer"}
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
                  <span className="lg-pill is-neg tabular-nums">{avalanchePayoff.monthsToPayoff} mos</span>
                </div>

                {extra100Simulation && extra100Simulation.interestSavedVsMinimums > 0 && (
                  <div className="lg-callout-note tabular-nums">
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
                        <span className="lg-inline-meta tabular-nums">{d.interestRate}% APR</span>
                      </span>
                      <span className="lg-ledger-row__val">{formatCurrency(d.balance, 0, currency)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 3. Chromatic Planning Studio Tiles */}
          <section className="lg-panel" aria-label="Planning tools and exports">
            <div className="lg-panel-head">
              <div className="lg-panel-title-wrap">
                <SlidersHorizontal size={16} aria-hidden="true" />
                <h3>Planning Studio</h3>
              </div>
            </div>

            <div className="lg-studio-grid">
              <button
                type="button"
                className="lg-studio-tile"
                style={{ "--tile-tone": "var(--violet)" } as React.CSSProperties}
                onClick={() => {
                  playSound.click();
                  onOpenAudit();
                }}
              >
                <div className="lg-studio-tile__top">
                  <span className="lg-tool-row__icon">
                    <Sparkles size={15} aria-hidden="true" />
                  </span>
                  {auditAnalysis?.healthScore != null && (
                    <span className="lg-pill tabular-nums">{auditAnalysis.healthScore}/100</span>
                  )}
                </div>
                <strong>AI Health Audit</strong>
                <small>Burn scorecard &amp; 10Y delta</small>
              </button>

              <button
                type="button"
                className="lg-studio-tile"
                style={{ "--tile-tone": "var(--orange)" } as React.CSSProperties}
                onClick={() => {
                  playSound.click();
                  onOpenFireWarRoom();
                }}
              >
                <div className="lg-studio-tile__top">
                  <span className="lg-tool-row__icon">
                    <Flame size={15} aria-hidden="true" />
                  </span>
                </div>
                <strong>FIRE Simulator</strong>
                <small>Model crossover &amp; SWR levers</small>
              </button>

              <button
                type="button"
                className="lg-studio-tile"
                style={{ "--tile-tone": "var(--cyan)" } as React.CSSProperties}
                onClick={() => {
                  playSound.click();
                  onOpenSurplusSweeper();
                }}
              >
                <div className="lg-studio-tile__top">
                  <span className="lg-tool-row__icon">
                    <CreditCard size={15} aria-hidden="true" />
                  </span>
                </div>
                <strong>Surplus Allocator</strong>
                <small>
                  Deploy {formatSignedCurrency(cashFlow.monthlyNetSurplus, 0, currency)}/mo
                </small>
              </button>

              <button
                type="button"
                className="lg-studio-tile"
                style={{ "--tile-tone": "var(--mint)" } as React.CSSProperties}
                onClick={() => {
                  playSound.click();
                  onOpenReceipt();
                }}
              >
                <div className="lg-studio-tile__top">
                  <span className="lg-tool-row__icon">
                    <Receipt size={15} aria-hidden="true" />
                  </span>
                </div>
                <strong>Statement Slip</strong>
                <small>Print, copy, or export PNG</small>
              </button>
            </div>

            <button
              type="button"
              className="lg-tool-row"
              onClick={() => {
                playSound.click();
                onOpenMarketOracle();
              }}
            >
              <span className="lg-tool-row__icon" style={{ color: "var(--lg-warn)" }}>
                <Coins size={15} aria-hidden="true" />
              </span>
              <span className="lg-tool-row__text">
                <strong>Market Quotes &amp; Lookup</strong>
                <span>Spot metals, crypto, mutual funds, and equities in USD &amp; INR</span>
              </span>
              <ChevronRight size={15} className="lg-tool-row__chev" aria-hidden="true" />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
