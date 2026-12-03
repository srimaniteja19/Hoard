"use client";

import React, { useMemo, useState } from "react";
import {
  FinancialInvestmentRow,
  INVESTMENT_THEMES,
  InvestmentAssetType,
  InvestmentCadence,
} from "@/lib/ledger/types";
import {
  calculateInvestmentMetrics,
  calculateDetailedCompoundProjection,
  normalizeInvestmentCadenceToMonthly,
} from "@/lib/ledger/investmentMetrics";
import { formatCurrency, formatCompactCurrency } from "@/lib/ledger/formatters";
import { convertToUsd, convertFromUsd } from "@/lib/ledger/fx";
import { InvestmentCompoundingChart } from "./charts/InvestmentCompoundingChart";
import { getCategoryToneVar, getInvestmentCategoryIcon } from "./ledgerIcons";
import { Plus } from "lucide-react";

interface InvestmentRealtimeAnalysisProps {
  investments: FinancialInvestmentRow[];
  currency?: string;
  onAddInvestment?: () => void;
}

const HORIZONS = [1, 3, 5, 10, 15, 20, 25, 30];

export const InvestmentRealtimeAnalysis: React.FC<InvestmentRealtimeAnalysisProps> = ({
  investments,
  currency = "INR",
  onAddInvestment,
}) => {
  const metrics = useMemo(() => calculateInvestmentMetrics(investments), [investments]);
  const effectiveInrRate = metrics.fxRateInrPerUsd || 86.85;
  const displayCurrency = metrics.currency || currency;

  const convertDisplay = (usdAmount: number) => {
    if (displayCurrency === "USD") return usdAmount;
    return convertFromUsd(usdAmount, displayCurrency, effectiveInrRate);
  };

  const totalPortfolioValuationDisplay = metrics.totalValuation;
  const totalMonthlySipDisplay = metrics.monthlyTotal;
  const totalYearlySipDisplay = metrics.yearlyTotal;

  const pausedMonthlyDisplay = useMemo(() => {
    return investments
      .filter((i) => i.status === "PAUSED")
      .reduce((sum, inv) => {
        const monthlyRaw = normalizeInvestmentCadenceToMonthly(
          inv.amount,
          inv.cadence as InvestmentCadence
        );
        const usd = convertToUsd(monthlyRaw, inv.currency || displayCurrency, effectiveInrRate);
        return sum + convertDisplay(usd);
      }, 0);
  }, [investments, displayCurrency, effectiveInrRate]);

  // Interactive Compound Simulator State
  const [simMonthly, setSimMonthly] = useState<number>(() =>
    Math.round(totalMonthlySipDisplay > 0 ? totalMonthlySipDisplay : 1000)
  );
  const [simPrincipal, setSimPrincipal] = useState<number>(() =>
    Math.round(totalPortfolioValuationDisplay)
  );
  const [simRatePct, setSimRatePct] = useState<number>(
    metrics.weightedReturnRatePct > 0 ? metrics.weightedReturnRatePct : 12.0
  );
  const [simYears, setSimYears] = useState<number>(15);
  const [simInflationPct, setSimInflationPct] = useState<number>(4.0);
  const [useRealDollars, setUseRealDollars] = useState<boolean>(false);

  const syncWithPortfolio = () => {
    setSimMonthly(Math.round(totalMonthlySipDisplay));
    setSimPrincipal(Math.round(totalPortfolioValuationDisplay));
    setSimRatePct(metrics.weightedReturnRatePct > 0 ? metrics.weightedReturnRatePct : 12.0);
  };

  const simResult = useMemo(() => {
    return calculateDetailedCompoundProjection(
      simMonthly,
      simRatePct,
      simYears,
      simPrincipal,
      useRealDollars ? simInflationPct : 0
    );
  }, [simMonthly, simRatePct, simYears, simPrincipal, useRealDollars, simInflationPct]);

  const categoryRows = useMemo(() => {
    return (Object.keys(metrics.categoryBreakdown) as InvestmentAssetType[])
      .map((type) => metrics.categoryBreakdown[type])
      .filter((stat) => stat && stat.count > 0)
      .sort((a, b) => b.monthlyTotal - a.monthlyTotal || b.totalValuation - a.totalValuation);
  }, [metrics.categoryBreakdown]);

  return (
    <div className="lg-book-root">
      {/* ── 4-CELL HARD-RULED PORTFOLIO HERO BAND ── */}
      <section className="lg-hero-band lg-hero-band--4" aria-label="Recurring investment summary">
        <div className="lg-hero-cell lg-hero-plate--mint">
          <span className="lg-cell-label">Active Monthly SIP</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(totalMonthlySipDisplay, 0, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>
              {formatCompactCurrency(totalYearlySipDisplay, currency)}/yr across {metrics.activeCount} active
            </span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--paper">
          <span className="lg-cell-label">Tracked Corpus</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(totalPortfolioValuationDisplay, 0, currency)}
          </div>
          <div className="lg-cell-foot">
            <span>Linked across {metrics.totalCount} positions</span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--paper">
          <span className="lg-cell-label">Weighted CAGR</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {metrics.weightedReturnRatePct.toFixed(1)}%
          </div>
          <div className="lg-cell-foot">
            <span>Blended expected annual return</span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--ink">
          <span className="lg-cell-label lg-cell-label--accent">Paused &amp; Intake</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(pausedMonthlyDisplay, 0, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums" style={{ justifyContent: "space-between", width: "100%" }}>
            <span>
              {metrics.pausedCount} paused plan{metrics.pausedCount === 1 ? "" : "s"}
            </span>
            {onAddInvestment && (
              <button
                type="button"
                className="btn-ledger btn-ledger-primary btn-ledger-sm"
                onClick={onAddInvestment}
              >
                <Plus size={13} strokeWidth={2} aria-hidden="true" />
                New SIP
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ── 2:1 SPLIT TRAJECTORY & COMPOUNDING DESK ── */}
      <div className="lg-desk">
        <section className="lg-desk__stream" aria-label="Growth trajectory, asset allocation and horizon table">
          <div className="lg-stream-head">
            <h3 className="lg-section-heading">30-Year Compound Trajectory</h3>
            <span className="lg-panel-badge">Interactive rate</span>
          </div>

          <InvestmentCompoundingChart
            monthlyInvestment={totalMonthlySipDisplay}
            initialReturnRate={metrics.weightedReturnRatePct}
            initialPrincipal={totalPortfolioValuationDisplay}
            currency={currency}
          />

          <div className="lg-statement-block">
            <div className="lg-stream-head">
              <h3 className="lg-section-subheading">Asset Class Allocation</h3>
              <span className="lg-panel-badge tabular-nums">{categoryRows.length} classes</span>
            </div>

            {categoryRows.length === 0 ? (
              <div className="lg-empty-inline">
                Add a recurring investment plan to view allocation weights.
              </div>
            ) : (
              <div className="inv-category-list">
                {categoryRows.map((stat) => {
                  const theme = INVESTMENT_THEMES[stat.assetType];
                  const Icon = getInvestmentCategoryIcon(stat.assetType);
                  const toneVar = getCategoryToneVar(stat.assetType);
                  const share = stat.monthlySharePct > 0 ? stat.monthlySharePct : stat.valuationSharePct;
                  return (
                    <div key={stat.assetType} className="inv-category-row">
                      <div className="inv-category-row-head">
                        <div className="inv-category-row-id">
                          <span
                            className="lg-icon-badge"
                            style={{
                              borderColor: `color-mix(in srgb, ${toneVar} 45%, var(--border-ink))`,
                              backgroundColor: `color-mix(in srgb, ${toneVar} 20%, var(--card))`,
                              color: "var(--ink)",
                            }}
                          >
                            <Icon size={14} strokeWidth={2} aria-hidden="true" />
                          </span>
                          <div>
                            <div className="inv-category-name">{theme.label}</div>
                            <div className="inv-category-meta tabular-nums">
                              {stat.activeCount} active · {stat.weightedReturnRatePct.toFixed(1)}% CAGR
                            </div>
                          </div>
                        </div>
                        <div className="inv-category-values tabular-nums">
                          <div className="inv-category-amt">
                            {formatCurrency(stat.monthlyTotal, 2, currency)}/mo
                          </div>
                          <div className="inv-category-corpus">
                            {formatCompactCurrency(stat.totalValuation, currency)} corpus ({share.toFixed(0)}%)
                          </div>
                        </div>
                      </div>
                      <div className="inv-bar-track" aria-hidden="true">
                        <div
                          className="inv-bar-fill"
                          style={{
                            width: `${Math.min(100, Math.max(4, share))}%`,
                            backgroundColor: toneVar,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg-statement-block">
            <div className="lg-stream-head">
              <h3 className="lg-section-subheading">Projected Milestone Schedule</h3>
              <span className="lg-panel-badge tabular-nums">
                {simYears}Y target active
              </span>
            </div>

            <div className="lg-stream-table-wrap">
              <table className="lg-stream-table tabular-nums">
                <thead>
                  <tr>
                    <th>Horizon</th>
                    <th className="lg-col-hide-sm">Invested</th>
                    <th>Compound Gain</th>
                    <th className="lg-col-right">Projected Total</th>
                  </tr>
                </thead>
                <tbody>
                  {HORIZONS.map((yr) => {
                    const row = calculateDetailedCompoundProjection(
                      simMonthly,
                      simRatePct,
                      yr,
                      simPrincipal,
                      useRealDollars ? simInflationPct : 0
                    );
                    return (
                      <tr key={yr} className={yr === simYears ? "lg-table-row-active" : undefined}>
                        <td className="lg-mono-cell">{yr} yr</td>
                        <td className="lg-mono-cell lg-col-hide-sm">
                          {formatCompactCurrency(row.totalInvested, currency)}
                        </td>
                        <td className="lg-mono-cell is-pos">
                          +{formatCompactCurrency(row.interestEarned, currency)}
                        </td>
                        <td className="lg-col-right lg-mono-cell">
                          {formatCompactCurrency(row.projectedWealth, currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <aside className="lg-inspector" aria-label="Compounding scenario sandbox">
          <div className="lg-inspector__top">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
              <h3 className="lg-inspector__title">Compounding Sandbox</h3>
              <button
                type="button"
                className="lg-inspector-btn"
                onClick={syncWithPortfolio}
              >
                Reset
              </button>
            </div>
            <p className="lg-inspector__desc">
              Scrub monthly SIP volume, initial corpus, and return assumptions to recompute ending wealth and milestone rows live.
            </p>

            <div className="lg-inspector-box">
              <div className="lg-inspector-box__head">
                <label htmlFor="inv-sim-monthly">MONTHLY CONTRIBUTION</label>
                <strong className="tabular-nums">{formatCurrency(simMonthly, 0, currency)}/mo</strong>
              </div>
              <input
                id="inv-sim-monthly"
                type="range"
                min={0}
                max={Math.max(10000, Math.round(totalMonthlySipDisplay * 4))}
                step={Math.max(10, Math.round(totalMonthlySipDisplay / 50) || 25)}
                value={simMonthly}
                onChange={(e) => setSimMonthly(Number(e.target.value))}
                className="lg-inspector-range"
              />
            </div>

            <div className="lg-inspector-box">
              <div className="lg-inspector-box__head">
                <label htmlFor="inv-sim-principal">STARTING CORPUS</label>
                <strong className="tabular-nums">{formatCurrency(simPrincipal, 0, currency)}</strong>
              </div>
              <input
                id="inv-sim-principal"
                type="range"
                min={0}
                max={Math.max(100000, Math.round(totalPortfolioValuationDisplay * 3))}
                step={Math.max(100, Math.round(totalPortfolioValuationDisplay / 50) || 500)}
                value={simPrincipal}
                onChange={(e) => setSimPrincipal(Number(e.target.value))}
                className="lg-inspector-range"
              />
            </div>

            <div className="lg-inspector-box">
              <div className="lg-inspector-box__head">
                <label htmlFor="inv-sim-rate">EXPECTED ANNUAL RETURN</label>
                <strong className="tabular-nums">{simRatePct.toFixed(1)}%</strong>
              </div>
              <input
                id="inv-sim-rate"
                type="range"
                min={1}
                max={28}
                step={0.5}
                value={simRatePct}
                onChange={(e) => setSimRatePct(Number(e.target.value))}
                className="lg-inspector-range"
              />
            </div>

            <div className="lg-inspector-box">
              <div className="lg-inspector-box__head">
                <label htmlFor="inv-sim-years">HORIZON</label>
                <strong className="tabular-nums">{simYears} years</strong>
              </div>
              <input
                id="inv-sim-years"
                type="range"
                min={1}
                max={35}
                step={1}
                value={simYears}
                onChange={(e) => setSimYears(Number(e.target.value))}
                className="lg-inspector-range"
              />
            </div>

            <label
              className="lg-inline-toggle"
              style={{ color: "var(--paper)", fontFamily: "var(--mono)", fontSize: "11px" }}
            >
              <input
                type="checkbox"
                checked={useRealDollars}
                onChange={(e) => setUseRealDollars(e.target.checked)}
              />
              <span>Inflation-adjusted real dollars ({simInflationPct.toFixed(1)}%)</span>
            </label>

            {useRealDollars && (
              <div className="lg-inspector-box">
                <div className="lg-inspector-box__head">
                  <label htmlFor="inv-sim-infl">ANNUAL INFLATION</label>
                  <strong className="tabular-nums">{simInflationPct.toFixed(1)}%</strong>
                </div>
                <input
                  id="inv-sim-infl"
                  type="range"
                  min={1}
                  max={10}
                  step={0.5}
                  value={simInflationPct}
                  onChange={(e) => setSimInflationPct(Number(e.target.value))}
                  className="lg-inspector-range"
                />
              </div>
            )}
          </div>

          <div className="lg-inspector-readout tabular-nums">
            <span className="lg-inspector-readout__label">PROJECTED VALUE ({simYears}Y)</span>
            <div className="lg-inspector-readout__val">
              {formatCurrency(simResult.projectedWealth, 0, currency)}
            </div>
            <div className="lg-inspector-readout__meta">
              {simResult.wealthMultiplier.toFixed(2)}x invested capital · {simResult.effectiveAnnualRatePct.toFixed(1)}% net rate
            </div>
            <div className="lg-inspector-debt-impact">
              <span>
                Principal put in: {formatCurrency(simResult.totalInvested, 0, currency)} (+
                {formatCompactCurrency(simResult.futureContributions, currency)} future SIPs)
              </span>
              <span className="lg-rev-pos">
                Compound gains: +{formatCurrency(simResult.interestEarned, 0, currency)} (
                {simResult.projectedWealth > 0
                  ? Math.round((simResult.interestEarned / simResult.projectedWealth) * 100)
                  : 0}
                %)
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
