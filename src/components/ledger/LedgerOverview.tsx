"use client";

import React, { useMemo, useState } from "react";
import { FinancialOverviewPayload } from "@/lib/ledger/types";
import type { LiveMarketPricesPayload } from "@/lib/ledger/marketTypes";
import { convertToUsd } from "@/lib/ledger/fx";
import {
  formatCompactCurrency,
  formatCurrency,
  formatSignedCurrency,
  getAssetCurrency,
} from "@/lib/ledger/formatters";
import { calculateDebtPayoff } from "@/lib/ledger/debtPayoff";
import { calculateDaysUntilRenewal } from "@/lib/ledger/subscriptionMetrics";
import { playSound } from "@/lib/sound";
import {
  ArrowRight,
  BellRing,
  CreditCard,
  Flame,
  Plus,
  Receipt,
  Sparkles,
} from "lucide-react";
import { SubscriptionBreakdownChart } from "./charts/SubscriptionBreakdownChart";
import { CashFlowVelocityWaterfall } from "./charts/CashFlowVelocityWaterfall";
import { MarketTickerTape } from "./MarketTickerTape";

type NavTab =
  | "OVERVIEW"
  | "DAILY"
  | "SUBSCRIPTIONS"
  | "INVESTMENTS"
  | "DEBTS"
  | "CASHFLOW"
  | "NETWORTH";

type StreamSector = "ALL" | "INVEST" | "DEBTS" | "SUBS" | "DAILY" | "ASSETS";

interface StreamEntry {
  id: string;
  name: string;
  sector: Exclude<StreamSector, "ALL">;
  tab: NavTab;
  cadenceOrDue: string;
  amountText: string;
  sortWeight: number;
  toneClass: "is-pos" | "is-neg" | "is-info" | "";
}

interface LedgerOverviewProps {
  overview: FinancialOverviewPayload;
  onNavigateTab: (tab: NavTab) => void;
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
  initialMarketData?: LiveMarketPricesPayload | null;
}

export const LedgerOverview: React.FC<LedgerOverviewProps> = ({
  overview,
  onNavigateTab,
  onAddSubscription,
  onAddDebt,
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
  initialMarketData,
}) => {
  const [sectorFilter, setSectorFilter] = useState<StreamSector>("ALL");
  const [horizonYears, setHorizonYears] = useState<number>(10);
  const [extraSweepUsd, setExtraSweepUsd] = useState<number>(250);

  const {
    metrics,
    debts,
    incomes,
    assets,
    investments = [],
    subscriptions,
    dailyExpenses = [],
  } = overview;

  const {
    subscriptionMetrics,
    investmentMetrics,
    cashFlow,
    netWorth,
    dailyMetrics,
  } = metrics;

  const urgentRenewals = subscriptionMetrics.upcomingRenewals.filter((r) => r.daysUntil <= 7);
  const activeDebts = debts.filter((d) => !d.isPaidOff && d.balance > 0);
  const hasIncomeOrAssets = incomes.length > 0 || assets.length > 0;

  // Live sweep simulation in the Inspector
  const sweepPayoffSimulation = useMemo(() => {
    if (activeDebts.length === 0) return null;
    return calculateDebtPayoff(debts, "AVALANCHE", extraSweepUsd, 0);
  }, [debts, activeDebts.length, extraSweepUsd]);

  // Live FIRE compounding projection in the Inspector (8% nominal growth)
  const projectionScenario = useMemo(() => {
    const monthlyRate = 0.08 / 12;
    const months = horizonYears * 12;
    const monthlyContribution =
      Math.max(0, cashFlow.monthlyNetSurplus) +
      (cashFlow.monthlyRecurringInvestmentsUsd ?? 0) +
      extraSweepUsd;

    let corpus = netWorth.netWorth;
    for (let m = 0; m < months; m += 1) {
      corpus = corpus * (1 + monthlyRate) + monthlyContribution;
    }

    const monthlyCoreOutflow =
      cashFlow.monthlySubscriptions +
      cashFlow.monthlyDebtMinimums +
      (dailyMetrics?.totalSpentThisMonth ?? 0);
    const fireTarget = Math.max(100_000, monthlyCoreOutflow * 12 * 25);
    const pctToTarget = Math.min(100, Math.max(0, Math.round((corpus / fireTarget) * 100)));

    return {
      projectedCorpus: Math.round(corpus),
      monthlyContribution: Math.round(monthlyContribution),
      fireTarget: Math.round(fireTarget),
      pctToTarget,
    };
  }, [horizonYears, extraSweepUsd, cashFlow, netWorth.netWorth, dailyMetrics]);

  // Edge-to-edge Marimekko monthly allocation segments
  const mekkoSegments = useMemo(() => {
    const tax = Math.max(0, cashFlow.monthlyTaxWithholding);
    const subs = Math.max(0, cashFlow.monthlySubscriptions);
    const debt = Math.max(0, cashFlow.monthlyDebtMinimums);
    const sip = Math.max(0, cashFlow.monthlyRecurringInvestmentsUsd ?? 0);
    const spend = Math.max(0, dailyMetrics?.totalSpentThisMonth ?? 0);
    const residual = Math.max(0, cashFlow.monthlyNetSurplus - spend);

    const rawSegments = [
      {
        key: "tax",
        label: "Taxes",
        filterKey: "ALL" as StreamSector,
        amount: tax,
        bg: "var(--shelf)",
        inkClass: "on-light",
      },
      {
        key: "subs",
        label: "Subs",
        filterKey: "SUBS" as StreamSector,
        amount: subs,
        bg: "color-mix(in oklab, var(--orange) var(--lg-plate-mix, 100%), var(--paper))",
        inkClass: "on-plate",
      },
      {
        key: "debt",
        label: "Debt",
        filterKey: "DEBTS" as StreamSector,
        amount: debt,
        bg: "color-mix(in oklab, var(--pink) var(--lg-plate-mix, 100%), var(--paper))",
        inkClass: "on-dark-plate",
      },
      {
        key: "invest",
        label: "SIPs",
        filterKey: "INVEST" as StreamSector,
        amount: sip,
        bg: "color-mix(in oklab, var(--mint) var(--lg-plate-mix, 100%), var(--paper))",
        inkClass: "on-dark-plate",
      },
      {
        key: "daily",
        label: "Spend",
        filterKey: "DAILY" as StreamSector,
        amount: spend,
        bg: "color-mix(in oklab, var(--yel) var(--lg-plate-mix, 100%), var(--paper))",
        inkClass: "on-plate",
      },
      {
        key: "surplus",
        label: "Surplus",
        filterKey: "ASSETS" as StreamSector,
        amount: residual,
        bg: "color-mix(in oklab, var(--lime) var(--lg-plate-mix, 100%), var(--paper))",
        inkClass: "on-plate",
      },
    ];

    const nonZero = rawSegments.filter((s) => s.amount > 0.5);
    const activeSet = nonZero.length > 0 ? nonZero : rawSegments;
    const sum = activeSet.reduce((acc, item) => acc + item.amount, 0);

    return activeSet.map((seg) => {
      const exactPct = sum > 0 ? (seg.amount / sum) * 100 : 100 / activeSet.length;
      return {
        ...seg,
        pct: Math.round(exactPct),
        flexWeight: Math.max(1.5, exactPct),
      };
    });
  }, [cashFlow, dailyMetrics]);

  const dailySpendThisMonth = Math.max(0, dailyMetrics?.totalSpentThisMonth ?? 0);
  const netSurplusAfterSpend = cashFlow.monthlyNetSurplus - dailySpendThisMonth;

  // Unified sortable stream across all books
  const streamEntries = useMemo<StreamEntry[]>(() => {
    const entries: StreamEntry[] = [];

    for (const inv of investments.slice(0, 4)) {
      if (inv.status === "COMPLETED") continue;
      entries.push({
        id: `inv-${inv.id}`,
        name: inv.name,
        sector: "INVEST",
        tab: "INVESTMENTS",
        cadenceOrDue: `${inv.cadence} · Day ${inv.investmentDay ?? 1}`,
        amountText: formatSignedCurrency(inv.amount, 0, inv.currency || investmentCurrency),
        sortWeight: 4,
        toneClass: "is-info",
      });
    }

    for (const debt of activeDebts.slice(0, 4)) {
      entries.push({
        id: `debt-${debt.id}`,
        name: debt.name,
        sector: "DEBTS",
        tab: "DEBTS",
        cadenceOrDue: `Due day ${debt.dueDay ?? 1} · ${debt.interestRate}% APR`,
        amountText: formatCurrency(-debt.minPayment, 0, currency),
        sortWeight: 5,
        toneClass: "is-neg",
      });
    }

    const sortedSubs = [...subscriptions]
      .filter((s) => s.status === "ACTIVE" || s.status === "TRIAL")
      .sort(
        (a, b) =>
          calculateDaysUntilRenewal(a.billingDay, a.nextRenewalDate).daysUntil -
          calculateDaysUntilRenewal(b.billingDay, b.nextRenewalDate).daysUntil
      );

    for (const sub of sortedSubs.slice(0, 4)) {
      const renewalInfo = calculateDaysUntilRenewal(sub.billingDay, sub.nextRenewalDate);
      const days = renewalInfo.daysUntil;
      entries.push({
        id: `sub-${sub.id}`,
        name: sub.name,
        sector: "SUBS",
        tab: "SUBSCRIPTIONS",
        cadenceOrDue: days === 0 ? "Renews today" : `Renews in ${days}d`,
        amountText: formatCurrency(-sub.amount, 2, sub.currency || currency),
        sortWeight: days <= 7 ? 6 : 3,
        toneClass: "is-neg",
      });
    }

    for (const exp of dailyExpenses.slice(0, 4)) {
      entries.push({
        id: `daily-${exp.id}`,
        name: exp.note || "Daily Expense",
        sector: "DAILY",
        tab: "DAILY",
        cadenceOrDue: `${exp.date} · ${exp.time}`,
        amountText: formatCurrency(-exp.amount, 2, exp.currency || currency),
        sortWeight: 4,
        toneClass: "is-neg",
      });
    }

    const sortedAssets = [...assets].sort((a, b) => b.value - a.value);
    for (const asset of sortedAssets.slice(0, 4)) {
      entries.push({
        id: `asset-${asset.id}`,
        name: asset.name,
        sector: "ASSETS",
        tab: "NETWORTH",
        cadenceOrDue: asset.expectedYield ? `Yield ${asset.expectedYield}% APY` : asset.category.replace(/_/g, " "),
        amountText: formatCurrency(asset.value, 0, getAssetCurrency(asset, currency)),
        sortWeight: 2,
        toneClass: "is-pos",
      });
    }

    return entries.sort((a, b) => b.sortWeight - a.sortWeight);
  }, [investments, activeDebts, subscriptions, dailyExpenses, assets, currency, investmentCurrency]);

  const filteredStreamEntries = useMemo(() => {
    const list =
      sectorFilter === "ALL"
        ? streamEntries
        : streamEntries.filter((item) => item.sector === sectorFilter);
    return list.slice(0, 8);
  }, [streamEntries, sectorFilter]);

  const recentFourteenDays = useMemo(() => {
    const cap = dailyMetrics?.baseDailyAllowance || 50;
    const spentByDate: Record<string, number> = {};
    for (const exp of dailyExpenses) {
      const dateStr = exp.date;
      if (!dateStr) continue;
      const amtUsd =
        (exp.currency || "USD").toUpperCase() !== "USD"
          ? convertToUsd(exp.amount, exp.currency, overview.fxSnapshot?.inrPerUsd)
          : exp.amount;
      spentByDate[dateStr] = (spentByDate[dateStr] || 0) + amtUsd;
    }

    const days: Array<{
      date: string;
      dayOfMonth: number;
      spent: number;
      isOverBudget: boolean;
      isToday: boolean;
    }> = [];
    const today = new Date();
    for (let offset = 13; offset >= 0; offset -= 1) {
      const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const dNum = dt.getDate();
      const dPad = String(dNum).padStart(2, "0");
      const iso = `${y}-${m}-${dPad}`;
      const spent = spentByDate[iso] || 0;
      days.push({
        date: iso,
        dayOfMonth: dNum,
        spent,
        isOverBudget: cap > 0 && spent > cap,
        isToday: offset === 0,
      });
    }
    return days;
  }, [dailyExpenses, dailyMetrics?.baseDailyAllowance, overview.fxSnapshot?.inrPerUsd]);

  const maxRecentSpend = useMemo(() => {
    const cap = dailyMetrics?.baseDailyAllowance || 50;
    const maxDay = recentFourteenDays.reduce((m, d) => Math.max(m, d.spent), 0);
    return Math.max(cap * 1.15, maxDay * 1.08, 10);
  }, [recentFourteenDays, dailyMetrics?.baseDailyAllowance]);

  const auditAnalysis = overview.latestAudit?.analysis as
    | { healthScore?: number }
    | undefined;

  return (
    <div className="lg-overview-root">
      {/* ── BROADSHEET MARKET WIRE ── */}
      <MarketTickerTape
        onOpenOracle={onOpenMarketOracle}
        pinnedIds={pinnedTickerIds}
        marketData={initialMarketData}
      />

      {/* ── UPCOMING 7-DAY RENEWAL NOTICE ── */}
      {urgentRenewals.length > 0 && (
        <div className="ledger-alert-banner" role="status">
          <div className="ledger-alert-banner__left">
            <BellRing size={16} aria-hidden="true" />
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
            <span>Manage</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ── 3-CELL ARCHITECTURAL HERO BAND ── */}
      <section className="lg-hero-band" aria-label="Primary financial position">
        {/* Cell 1: Monumental Net Worth on crisp paper */}
        <div className="lg-hero-cell lg-hero-plate--paper">
          <div className="lg-cell-label">Verified Net Worth</div>
          <div className={`lg-hero-num tabular-nums ${netWorth.netWorth < 0 ? "is-neg" : ""}`}>
            {formatCurrency(netWorth.netWorth, 0, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            <button
              type="button"
              className="lg-inline-link"
              onClick={() => {
                playSound.click();
                onNavigateTab("NETWORTH");
              }}
            >
              Assets {formatCompactCurrency(netWorth.totalAssets, currency)}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="lg-inline-link"
              onClick={() => {
                playSound.click();
                onNavigateTab("DEBTS");
              }}
            >
              Debt {formatCompactCurrency(netWorth.totalLiabilities, currency)}
            </button>
          </div>
        </div>

        {/* Cell 2: Solid Chromatic Safe-to-Spend Today Plate */}
        <button
          type="button"
          className={`lg-hero-cell lg-hero-cell--interactive ${
            dailyMetrics?.isOverBudgetToday ? "lg-hero-plate--alert" : "lg-hero-plate--gold"
          }`}
          onClick={() => {
            playSound.click();
            onNavigateTab("DAILY");
          }}
        >
          <div className="lg-cell-label">
            {dailyMetrics?.isOverBudgetToday ? "Over Daily Pace Today" : "Safe-to-Spend Today"}
          </div>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {dailyMetrics
              ? formatCurrency(Math.abs(dailyMetrics.safeToSpendToday), 2, currency)
              : formatCurrency(0, 2, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            {hasIncomeOrAssets && dailyMetrics ? (
              <span>
                {dailyMetrics.daysRemaining}d left in cycle ·{" "}
                {formatCurrency(
                  Math.max(0, dailyMetrics.discretionaryPool - dailyMetrics.totalSpentThisMonth),
                  0,
                  currency
                )}{" "}
                pool left
              </span>
            ) : (
              <span>Add income or asset to activate daily pacing</span>
            )}
          </div>
        </button>

        {/* Cell 3: Solid Reversed Ink Plate — Solvency & Velocity */}
        <button
          type="button"
          className="lg-hero-cell lg-hero-cell--interactive lg-hero-plate--ink"
          onClick={() => {
            playSound.click();
            onNavigateTab("CASHFLOW");
          }}
        >
          <div className="lg-cell-label lg-cell-label--accent">Solvency &amp; Velocity</div>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {cashFlow.savingsRatePct.toFixed(1)}%
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>
              {formatSignedCurrency(netSurplusAfterSpend, 0, currency)}/mo ·{" "}
              {cashFlow.runwayMonths.toFixed(1)} mo runway
            </span>
          </div>
        </button>
      </section>

      {/* ── EDGE-TO-EDGE PROPORTIONAL MARIMEKKO CASH-FLOW BAND ── */}
      <section className="lg-mekko-band" aria-label="Monthly cash-flow allocation">
        <div className="lg-mekko">
          {mekkoSegments.map((seg) => {
            const isSelected = sectorFilter === seg.filterKey && seg.filterKey !== "ALL";
            return (
              <button
                key={seg.key}
                type="button"
                className={`lg-mekko__seg ${seg.inkClass} ${isSelected ? "is-selected" : ""}`}
                style={{ flexGrow: seg.flexWeight, background: seg.bg }}
                onClick={() => {
                  playSound.click();
                  if (seg.filterKey === "ALL") {
                    setSectorFilter("ALL");
                  } else {
                    setSectorFilter((prev) => (prev === seg.filterKey ? "ALL" : seg.filterKey));
                  }
                }}
                title={`${seg.label}: ${formatCurrency(seg.amount, 0, currency)} (${seg.pct}%)`}
              >
                <span className="lg-mekko__label tabular-nums">
                  {seg.label} {seg.pct}%
                </span>
                <span className="lg-mekko__val tabular-nums">
                  {formatCompactCurrency(seg.amount, currency)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mobile crisp 2-column legend so thin slivers remain legible at 375px */}
        <div className="lg-mekko-mobile-grid tabular-nums">
          {mekkoSegments.map((seg) => {
            const isSelected = sectorFilter === seg.filterKey && seg.filterKey !== "ALL";
            return (
              <button
                key={seg.key}
                type="button"
                className={`lg-mekko-mobile-cell ${isSelected ? "is-selected" : ""}`}
                onClick={() => {
                  playSound.click();
                  setSectorFilter((prev) => (prev === seg.filterKey ? "ALL" : seg.filterKey));
                }}
              >
                <span className="lg-mekko-mobile-cell__top">
                  <span className="lg-swatch" style={{ background: seg.bg }} aria-hidden="true" />
                  <span>{seg.label}</span>
                  <span>{seg.pct}%</span>
                </span>
                <strong>{formatCurrency(seg.amount, 0, currency)}</strong>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── 2-ZONE SPLIT DESK: LEDGER STREAM + REVERSED PACING INSPECTOR ── */}
      <section className="lg-desk" aria-label="Ledger workbench">
        {/* LEFT ZONE: Active Stream + Double-Ruled Statement */}
        <div className="lg-desk__stream">
          <div className="lg-stream-head">
            <h2 className="lg-section-heading">Active Ledger Stream</h2>
            <div className="lg-filter-pills" role="group" aria-label="Filter active ledger stream">
              {(["ALL", "INVEST", "DEBTS", "SUBS", "DAILY", "ASSETS"] as StreamSector[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`lg-filter-pill ${sectorFilter === key ? "active" : ""}`}
                  onClick={() => {
                    playSound.click();
                    setSectorFilter(key);
                  }}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          {filteredStreamEntries.length === 0 ? (
            <div className="lg-empty-inline">
              <p>
                {sectorFilter === "ALL"
                  ? "No financial records logged yet. Start by adding an income stream, asset, subscription, or debt."
                  : `No active records match ${sectorFilter}.`}
              </p>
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
                  <span>Add Income</span>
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
                  <span>Add Asset</span>
                </button>
                {sectorFilter === "SUBS" && (
                  <button type="button" className="btn-ledger" onClick={onAddSubscription}>
                    <span>Add Subscription</span>
                  </button>
                )}
                {sectorFilter === "DEBTS" && (
                  <button type="button" className="btn-ledger" onClick={onAddDebt}>
                    <span>Add Debt</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="lg-stream-table-wrap">
              <table className="lg-stream-table">
                <thead>
                  <tr>
                    <th>Account / Entry</th>
                    <th className="lg-col-hide-sm">Sector</th>
                    <th className="lg-col-hide-sm">Due / Cadence</th>
                    <th className="lg-col-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStreamEntries.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => {
                        playSound.click();
                        onNavigateTab(row.tab);
                      }}
                    >
                      <td>
                        <div className="lg-stream-entry-name">{row.name}</div>
                        <div className="lg-stream-entry-mobile-meta">
                          <span>{row.sector}</span>
                          <span>·</span>
                          <span>{row.cadenceOrDue}</span>
                        </div>
                      </td>
                      <td className="lg-col-hide-sm lg-mono-cell">{row.sector}</td>
                      <td className="lg-col-hide-sm lg-mono-cell">{row.cadenceOrDue}</td>
                      <td className={`lg-col-right lg-mono-cell ${row.toneClass}`}>
                        {row.amountText}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Monthly Double-Ruled Accounting Statement */}
          <div className="lg-statement-block">
            <div className="lg-stream-head">
              <h3 className="lg-section-subheading">Monthly Accounting Statement</h3>
              <button
                type="button"
                className="lg-link-btn"
                onClick={() => {
                  playSound.click();
                  onNavigateTab("CASHFLOW");
                }}
              >
                <span>Income ({incomes.length})</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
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
                    Recurring SIP / DCA
                    <span className="lg-inline-meta">
                      {investments.length} {investments.length === 1 ? "plan" : "plans"} ·{" "}
                      {investmentMetrics.weightedReturnRatePct}% CAGR
                    </span>
                  </span>
                  <span className="lg-ledger-row__val is-info">
                    {formatCurrency(-cashFlow.monthlyRecurringInvestments, 2, investmentCurrency)}
                  </span>
                </button>
              )}

              {dailySpendThisMonth > 0 && (
                <button
                  type="button"
                  className="lg-ledger-row is-interactive"
                  onClick={() => {
                    playSound.click();
                    onNavigateTab("DAILY");
                  }}
                >
                  <span className="lg-ledger-row__label">
                    Logged daily discretionary spend
                    <span className="lg-inline-meta">{dailyExpenses.length} logged</span>
                  </span>
                  <span className="lg-ledger-row__val is-neg">
                    {formatCurrency(-dailySpendThisMonth, 2, currency)}
                  </span>
                </button>
              )}

              <div className="lg-ledger-row is-total">
                <span className="lg-ledger-row__label">Free monthly surplus</span>
                <span
                  className={`lg-ledger-row__val lg-ledger-row__val--lg ${
                    netSurplusAfterSpend >= 0 ? "is-pos" : "is-neg"
                  }`}
                >
                  {formatSignedCurrency(netSurplusAfterSpend, 2, currency)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT ZONE: Solid Reversed Live Pacing Inspector */}
        <aside className="lg-inspector" aria-label="Live pacing inspector">
          <div className="lg-inspector__top">
            <h2 className="lg-inspector__title">Live Pacing Inspector</h2>
            <p className="lg-inspector__desc">
              Adjust horizon or extra monthly sweep to project corpus velocity and debt elimination in place.
            </p>

            {/* Scrubber 1: Horizon */}
            <div className="lg-inspector-box">
              <div className="lg-inspector-box__head tabular-nums">
                <label htmlFor="lg-horizon-range">FIRE HORIZON SCENARIO</label>
                <strong>{horizonYears} YEARS</strong>
              </div>
              <input
                id="lg-horizon-range"
                type="range"
                min={1}
                max={30}
                step={1}
                value={horizonYears}
                onChange={(e) => setHorizonYears(Number(e.target.value))}
                className="lg-inspector-range"
              />
            </div>

            {/* Scrubber 2: Extra Sweep */}
            <div className="lg-inspector-box">
              <div className="lg-inspector-box__head tabular-nums">
                <label htmlFor="lg-sweep-range">EXTRA MONTHLY SWEEP</label>
                <strong>+{formatCurrency(extraSweepUsd, 0, currency)}/MO</strong>
              </div>
              <input
                id="lg-sweep-range"
                type="range"
                min={0}
                max={2000}
                step={50}
                value={extraSweepUsd}
                onChange={(e) => setExtraSweepUsd(Number(e.target.value))}
                className="lg-inspector-range"
              />
            </div>

            {/* Live Simulated Projection Block */}
            <div className="lg-inspector-readout tabular-nums">
              <div className="lg-inspector-readout__label">
                PROJECTED CORPUS IN {horizonYears}Y (8% REAL)
              </div>
              <div className="lg-inspector-readout__val">
                {formatCurrency(projectionScenario.projectedCorpus, 0, currency)}
              </div>
              <div className="lg-inspector-readout__meta">
                {projectionScenario.pctToTarget}% of {formatCompactCurrency(projectionScenario.fireTarget, currency)} FI target
              </div>

              {sweepPayoffSimulation && (
                <div className="lg-inspector-debt-impact">
                  <span>
                    Debt-free {sweepPayoffSimulation.debtFreeDate} (
                    {sweepPayoffSimulation.monthsToPayoff} mos)
                  </span>
                  {sweepPayoffSimulation.interestSavedVsMinimums > 0 && (
                    <span>
                      Saves {formatCurrency(sweepPayoffSimulation.interestSavedVsMinimums, 0, currency)} interest
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* 14-Day Discretionary Spend Rhythm */}
            {recentFourteenDays.length > 0 && dailyMetrics && (
              <div className="lg-inspector-rhythm" aria-label="14-day spend rhythm">
                <div className="lg-inspector-rhythm__head tabular-nums">
                  <span>14-DAY SPEND RHYTHM</span>
                  <span>CAP {formatCurrency(dailyMetrics.baseDailyAllowance, 0, currency)}</span>
                </div>
                <div className="lg-inspector-rhythm__bars">
                  {recentFourteenDays.map((day) => {
                    const hPct = Math.max(10, Math.round((day.spent / maxRecentSpend) * 100));
                    return (
                      <div
                        key={day.date}
                        className="lg-inspector-rhythm__col"
                        title={`${day.date}: ${formatCurrency(day.spent, 2, currency)}`}
                      >
                        <div
                          className={`lg-inspector-rhythm__bar ${
                            day.isOverBudget ? "is-over" : day.isToday ? "is-today" : ""
                          }`}
                          style={{ height: `${hPct}%` }}
                        />
                        <span>{day.dayOfMonth}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2x2 Hard-Ruled Studio Command Actions */}
          <div className="lg-inspector__actions">
            <button
              type="button"
              className="lg-inspector-btn"
              onClick={() => {
                playSound.click();
                onOpenFireWarRoom();
              }}
            >
              <Flame size={13} aria-hidden="true" />
              <span>FIRE Simulator</span>
            </button>
            <button
              type="button"
              className="lg-inspector-btn"
              onClick={() => {
                playSound.click();
                onOpenSurplusSweeper();
              }}
            >
              <CreditCard size={13} aria-hidden="true" />
              <span>Sweep Surplus</span>
            </button>
            <button
              type="button"
              className="lg-inspector-btn"
              onClick={() => {
                playSound.click();
                onOpenAudit();
              }}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>
                AI Audit{auditAnalysis?.healthScore != null ? ` · ${auditAnalysis.healthScore}` : ""}
              </span>
            </button>
            <button
              type="button"
              className="lg-inspector-btn"
              onClick={() => {
                playSound.click();
                onOpenReceipt();
              }}
            >
              <Receipt size={13} aria-hidden="true" />
              <span>Statement Slip</span>
            </button>
          </div>
        </aside>
      </section>

      {/* ── LOWER ANALYTICAL BROADSHEET BANDS ── */}
      {(overview.incomes.length > 0 || cashFlow.totalFixedOutflow > 0 || overview.subscriptions.length > 0) && (
        <section className="lg-analytics-band" aria-label="Cash flow and subscription analytics">
          {(overview.incomes.length > 0 || cashFlow.totalFixedOutflow > 0) && (
            <CashFlowVelocityWaterfall
              cashFlow={overview.metrics.cashFlow}
              incomes={overview.incomes}
              currency={currency}
              investmentCurrency={investmentCurrency}
              dailySpendUsd={dailySpendThisMonth}
              onNavigateTab={(tab) => {
                playSound.click();
                onNavigateTab(tab);
              }}
            />
          )}

          {overview.subscriptions.length > 0 && (
            <SubscriptionBreakdownChart
              subscriptions={overview.subscriptions}
              onSelectCategory={() => onNavigateTab("SUBSCRIPTIONS")}
              currency={currency}
            />
          )}
        </section>
      )}
    </div>
  );
};
