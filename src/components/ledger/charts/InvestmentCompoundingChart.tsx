"use client";

import React, { useState } from "react";
import { formatCurrency, formatCompactCurrency } from "@/lib/ledger/formatters";
import { calculateCompoundWealth } from "@/lib/ledger/investmentMetrics";
import { TrendingUp } from "lucide-react";

interface InvestmentCompoundingChartProps {
  monthlyInvestment: number;
  initialReturnRate: number;
  initialPrincipal?: number;
  currency?: string;
}

const MILESTONES = [1, 3, 5, 10, 15, 20, 25, 30];

export const InvestmentCompoundingChart: React.FC<InvestmentCompoundingChartProps> = ({
  monthlyInvestment,
  initialReturnRate,
  initialPrincipal = 0,
  currency = "INR",
}) => {
  const [returnRate, setReturnRate] = useState<number>(
    initialReturnRate > 0 ? initialReturnRate : 10.0
  );
  const [hoveredYear, setHoveredYear] = useState<number | null>(10);

  const projectionData = MILESTONES.map((years) => {
    const { totalInvested, projectedWealth, interestEarned } = calculateCompoundWealth(
      monthlyInvestment,
      returnRate,
      years,
      initialPrincipal
    );
    return {
      years,
      totalInvested,
      projectedWealth,
      interestEarned,
    };
  });

  const maxWealth = Math.max(...projectionData.map((d) => d.projectedWealth), 1000);
  const activePoint =
    projectionData.find((d) => d.years === hoveredYear) || projectionData[3] || projectionData[0];

  return (
    <section className="lg-panel lg-chart-panel" aria-label="Compound wealth simulation">
      <div className="lg-panel-head">
        <div className="lg-panel-title-wrap">
          <TrendingUp size={16} aria-hidden="true" />
          <h3>Compound Accumulation Simulation</h3>
        </div>
        <label className="lg-inline-slider">
          <span>
            CAGR: <b>{returnRate}%</b>
          </span>
          <input
            type="range"
            min="4"
            max="25"
            step="0.5"
            value={returnRate}
            onChange={(e) => setReturnRate(parseFloat(e.target.value))}
            aria-label="Expected annual return rate"
          />
        </label>
      </div>

      <div className="lg-audit-kpi-row">
        <div className="lg-sub-stat is-pos">
          <span className="lg-sub-stat__label">{activePoint.years}-year projected wealth</span>
          <strong className="lg-sub-stat__val is-pos">
            {formatCurrency(activePoint.projectedWealth, 0, currency)}
          </strong>
        </div>
        <div className="lg-sub-stat">
          <span className="lg-sub-stat__label">Total capital invested</span>
          <strong className="lg-sub-stat__val">
            {formatCurrency(activePoint.totalInvested, 0, currency)}
          </strong>
        </div>
        <div className="lg-sub-stat is-accent">
          <span className="lg-sub-stat__label">Compound gains</span>
          <strong className="lg-sub-stat__val">
            +{formatCurrency(activePoint.interestEarned, 0, currency)}{" "}
            <span className="lg-inline-meta">
              ({(activePoint.projectedWealth / Math.max(1, activePoint.totalInvested)).toFixed(1)}x)
            </span>
          </strong>
        </div>
      </div>

      <div className="lg-bar-chart-box">
        <div
          className="lg-bar-chart-grid"
          style={{ gridTemplateColumns: `repeat(${projectionData.length}, minmax(0, 1fr))` }}
        >
          {projectionData.map((item) => {
            const heightPct = Math.min(100, Math.max(10, (item.projectedWealth / maxWealth) * 100));
            const investedHeightPct = Math.min(100, Math.max(4, (item.totalInvested / maxWealth) * 100));
            const isSelected = hoveredYear === item.years;

            return (
              <button
                key={item.years}
                type="button"
                className={`lg-bar-group-col ${isSelected ? "is-selected" : ""}`}
                onMouseEnter={() => setHoveredYear(item.years)}
                onClick={() => setHoveredYear(item.years)}
                title={`${item.years}Y: ${formatCurrency(item.projectedWealth, 0, currency)}`}
              >
                {isSelected && (
                  <span className="lg-bar-callout">{formatCompactCurrency(item.projectedWealth, currency)}</span>
                )}
                <div className="lg-stacked-bar" style={{ height: `${heightPct}%` }}>
                  <span
                    className="lg-stacked-bar__base"
                    style={{ height: `${(investedHeightPct / heightPct) * 100}%` }}
                  />
                </div>
                <span className={`lg-bar-axis-lbl ${isSelected ? "is-selected" : ""}`}>{item.years}Y</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg-chart-scrubber-bar">
        <div className="lg-chart-scrubber-bar__left">
          <span className="lg-legend-key">
            <span className="lg-swatch is-ink" aria-hidden="true" />
            Capital contributed
          </span>
          <span className="lg-legend-key">
            <span className="lg-swatch" style={{ background: "var(--lime)" }} aria-hidden="true" />
            Compounded returns
          </span>
        </div>
        <div className="lg-chart-scrubber-bar__right">
          <span>
            {formatCurrency(monthlyInvestment, 0, currency)}/mo at {returnRate}% CAGR reaches{" "}
            <b className="is-pos">{formatCurrency(projectionData[3]?.projectedWealth || 0, 0, currency)}</b> in 10 yrs.
          </span>
        </div>
      </div>
    </section>
  );
};
