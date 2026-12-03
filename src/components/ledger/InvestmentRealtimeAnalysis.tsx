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
import {
  Activity,
  BarChart3,
  Coins,
  Layers,
  PauseCircle,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";

interface InvestmentRealtimeAnalysisProps {
  investments: FinancialInvestmentRow[];
  currency?: string;
}

const HORIZONS = [1, 3, 5, 10, 15, 20, 25, 30];

export const InvestmentRealtimeAnalysis: React.FC<InvestmentRealtimeAnalysisProps> = ({
  investments,
  currency = "INR",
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
    <div className="inv-analysis-stack">
      {/* KPI Summary Strip */}
      <div className="lg-stats-grid lg-stats-grid-4">
        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Active Monthly SIP</span>
            <span className="lg-stat-icon" style={{ color: "var(--mint)" }}>
              <TrendingUp size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="lg-stat-value tabular-nums">
            {formatCurrency(totalMonthlySipDisplay, 2, currency)}
          </div>
          <div className="lg-stat-sub tabular-nums">
            {formatCurrency(totalYearlySipDisplay, 2, currency)} / yr across {metrics.activeCount} active
          </div>
        </div>

        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Tracked Corpus</span>
            <span className="lg-stat-icon" style={{ color: "var(--cyan)" }}>
              <Coins size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="lg-stat-value tabular-nums">
            {formatCurrency(totalPortfolioValuationDisplay, 2, currency)}
          </div>
          <div className="lg-stat-sub">
            Linked holdings across {metrics.totalCount} positions
          </div>
        </div>

        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Blended Expected Return</span>
            <span className="lg-stat-icon" style={{ color: "var(--violet)" }}>
              <Activity size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="lg-stat-value tabular-nums">
            {metrics.weightedReturnRatePct.toFixed(1)}%
          </div>
          <div className="lg-stat-sub">Weighted annual CAGR</div>
        </div>

        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Paused Commitments</span>
            <span className="lg-stat-icon" style={{ color: "var(--orange)" }}>
              <PauseCircle size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="lg-stat-value tabular-nums">
            {formatCurrency(pausedMonthlyDisplay, 2, currency)}
          </div>
          <div className="lg-stat-sub tabular-nums">
            {metrics.pausedCount} paused plan{metrics.pausedCount === 1 ? "" : "s"}
          </div>
        </div>
      </div>

      {/* Category Breakdown & Chart Grid */}
      <div className="inv-analysis-grid">
        <section className="lg-panel">
          <div className="lg-panel-header">
            <div className="lg-panel-title-wrap">
              <Layers size={15} strokeWidth={2} aria-hidden="true" />
              <h3 className="lg-panel-title">Asset Class Allocation</h3>
            </div>
            <span className="lg-panel-badge">{categoryRows.length} classes</span>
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
                            backgroundColor: `color-mix(in srgb, ${toneVar} 14%, var(--card))`,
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
        </section>

        <section className="lg-panel">
          <div className="lg-panel-header">
            <div className="lg-panel-title-wrap">
              <BarChart3 size={15} strokeWidth={2} aria-hidden="true" />
              <h3 className="lg-panel-title">Trajectory Curve</h3>
            </div>
            <span className="lg-panel-badge">Interactive rate</span>
          </div>
          <InvestmentCompoundingChart
            monthlyInvestment={totalMonthlySipDisplay}
            initialReturnRate={metrics.weightedReturnRatePct}
            initialPrincipal={totalPortfolioValuationDisplay}
            currency={currency}
          />
        </section>
      </div>

      {/* Compound Wealth Scenario Simulator */}
      <section className="lg-panel">
        <div className="lg-panel-header">
          <div className="lg-panel-title-wrap">
            <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" />
            <h3 className="lg-panel-title">Compounding Sandbox</h3>
          </div>
          <div className="lg-panel-actions">
            <label className="lg-inline-toggle">
              <input
                type="checkbox"
                checked={useRealDollars}
                onChange={(e) => setUseRealDollars(e.target.checked)}
              />
              <span>Inflation adjusted ({simInflationPct.toFixed(1)}%)</span>
            </label>
            <button
              type="button"
              className="btn-ledger btn-ledger-secondary btn-ledger-sm"
              onClick={syncWithPortfolio}
            >
              Reset to portfolio
            </button>
          </div>
        </div>

        <div className="inv-sim-grid">
          <div className="inv-sim-controls">
            <div className="inv-sim-field">
              <div className="inv-sim-field-head">
                <label htmlFor="inv-sim-monthly">Monthly Contribution</label>
                <span className="tabular-nums">{formatCurrency(simMonthly, 2, currency)}/mo</span>
              </div>
              <input
                id="inv-sim-monthly"
                type="range"
                min={0}
                max={Math.max(10000, Math.round(totalMonthlySipDisplay * 4))}
                step={Math.max(10, Math.round(totalMonthlySipDisplay / 50) || 25)}
                value={simMonthly}
                onChange={(e) => setSimMonthly(Number(e.target.value))}
                className="lg-range"
              />
            </div>

            <div className="inv-sim-field">
              <div className="inv-sim-field-head">
                <label htmlFor="inv-sim-principal">Starting Corpus</label>
                <span className="tabular-nums">{formatCurrency(simPrincipal, 2, currency)}</span>
              </div>
              <input
                id="inv-sim-principal"
                type="range"
                min={0}
                max={Math.max(100000, Math.round(totalPortfolioValuationDisplay * 3))}
                step={Math.max(100, Math.round(totalPortfolioValuationDisplay / 50) || 500)}
                value={simPrincipal}
                onChange={(e) => setSimPrincipal(Number(e.target.value))}
                className="lg-range"
              />
            </div>

            <div className="inv-sim-field">
              <div className="inv-sim-field-head">
                <label htmlFor="inv-sim-rate">Expected Annual Return</label>
                <span className="tabular-nums">{simRatePct.toFixed(1)}%</span>
              </div>
              <input
                id="inv-sim-rate"
                type="range"
                min={1}
                max={28}
                step={0.5}
                value={simRatePct}
                onChange={(e) => setSimRatePct(Number(e.target.value))}
                className="lg-range"
              />
            </div>

            <div className="inv-sim-field">
              <div className="inv-sim-field-head">
                <label htmlFor="inv-sim-years">Horizon</label>
                <span className="tabular-nums">{simYears} years</span>
              </div>
              <input
                id="inv-sim-years"
                type="range"
                min={1}
                max={35}
                step={1}
                value={simYears}
                onChange={(e) => setSimYears(Number(e.target.value))}
                className="lg-range"
              />
            </div>

            {useRealDollars && (
              <div className="inv-sim-field">
                <div className="inv-sim-field-head">
                  <label htmlFor="inv-sim-infl">Annual Inflation</label>
                  <span className="tabular-nums">{simInflationPct.toFixed(1)}%</span>
                </div>
                <input
                  id="inv-sim-infl"
                  type="range"
                  min={1}
                  max={10}
                  step={0.5}
                  value={simInflationPct}
                  onChange={(e) => setSimInflationPct(Number(e.target.value))}
                  className="lg-range"
                />
              </div>
            )}
          </div>

          <div className="inv-sim-output">
            <div className="inv-sim-headline-grid">
              <div className="inv-sim-metric">
                <span className="inv-sim-metric-label">
                  Projected Value ({simYears}y)
                </span>
                <strong className="inv-sim-metric-value tabular-nums">
                  {formatCurrency(simResult.projectedWealth, 2, currency)}
                </strong>
                <span className="inv-sim-metric-sub tabular-nums">
                  {simResult.wealthMultiplier.toFixed(2)}x invested capital ({simResult.effectiveAnnualRatePct.toFixed(1)}% net rate)
                </span>
              </div>
              <div className="inv-sim-metric">
                <span className="inv-sim-metric-label">Total Principal Put In</span>
                <strong className="inv-sim-metric-value tabular-nums">
                  {formatCurrency(simResult.totalInvested, 2, currency)}
                </strong>
                <span className="inv-sim-metric-sub tabular-nums">
                  +{formatCompactCurrency(simResult.futureContributions, currency)} future SIPs
                </span>
              </div>
              <div className="inv-sim-metric">
                <span className="inv-sim-metric-label">Compound Gains</span>
                <strong className="inv-sim-metric-value tabular-nums" style={{ color: "var(--mint)" }}>
                  +{formatCurrency(simResult.interestEarned, 2, currency)}
                </strong>
                <span className="inv-sim-metric-sub tabular-nums">
                  {simResult.projectedWealth > 0
                    ? Math.round((simResult.interestEarned / simResult.projectedWealth) * 100)
                    : 0}
                  % of ending wealth
                </span>
              </div>
            </div>

            <div className="lg-table-wrap">
              <table className="lg-table tabular-nums">
                <thead>
                  <tr>
                    <th>Horizon</th>
                    <th>Invested</th>
                    <th>Compound Gain</th>
                    <th>Projected Total</th>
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
                        <td>{yr} yr</td>
                        <td>{formatCompactCurrency(row.totalInvested, currency)}</td>
                        <td style={{ color: "var(--mint)" }}>
                          +{formatCompactCurrency(row.interestEarned, currency)}
                        </td>
                        <td>
                          <strong>{formatCompactCurrency(row.projectedWealth, currency)}</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
