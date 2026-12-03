"use client";

import React, { useState } from "react";
import { NetWorthSummary, FinancialAssetRow } from "@/lib/ledger/types";
import { formatCurrency } from "@/lib/ledger/formatters";

interface NetWorthCompositionChartProps {
  netWorth: NetWorthSummary;
  assets: FinancialAssetRow[];
  currency?: string;
}

export const NetWorthCompositionChart: React.FC<NetWorthCompositionChartProps> = ({
  netWorth,
  currency = "USD",
}) => {
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null);

  const {
    totalAssets,
    totalLiabilities,
    totalLiquidCash,
    totalInvestments,
    totalRetirement,
    totalRealEstate,
    totalCrypto,
    totalOtherAssets,
  } = netWorth;

  if (totalAssets === 0 && totalLiabilities === 0) return null;

  const categories = [
    { label: "Liquid Cash & HYSA", shortLabel: "Liquid", value: totalLiquidCash, color: "var(--cyan)" },
    { label: "Brokerage & Equities", shortLabel: "Equities", value: totalInvestments, color: "var(--yel)" },
    { label: "Retirement", shortLabel: "Retirement", value: totalRetirement, color: "var(--violet)" },
    { label: "Real Estate", shortLabel: "Real Estate", value: totalRealEstate, color: "var(--mint)" },
    { label: "Crypto Assets", shortLabel: "Crypto", value: totalCrypto, color: "var(--pink)" },
    { label: "Other Holdings", shortLabel: "Other", value: totalOtherAssets, color: "var(--orange)" },
  ].filter((c) => c.value > 0);

  const debtToAssetRatio = totalAssets > 0 ? (totalLiabilities / totalAssets) * 100 : 0;
  const liquidRatio = totalAssets > 0 ? (totalLiquidCash / totalAssets) * 100 : 0;

  return (
    <section className="lg-panel lg-chart-panel" aria-label="Asset allocation breakdown">
      <div className="lg-panel-head">
        <h3>Asset Allocation &amp; Solvency</h3>
        <div className="lg-panel-actions">
          <span className={`lg-pill ${debtToAssetRatio > 50 ? "is-neg" : "is-pos"}`}>
            {debtToAssetRatio.toFixed(1)}% debt-to-asset
          </span>
          <span className="lg-pill is-info">{liquidRatio.toFixed(0)}% liquid</span>
          <span className="lg-chart-total-label">{formatCurrency(totalAssets, 0, currency)} gross</span>
        </div>
      </div>

      {categories.length > 0 && (
        <>
          <div className="lg-alloc-bar lg-alloc-bar--tall">
            {categories.map((cat) => {
              const pct = totalAssets > 0 ? (cat.value / totalAssets) * 100 : 0;
              const isHovered = hoveredSegment === cat.label;
              return (
                <div
                  key={cat.label}
                  className="lg-alloc-seg"
                  style={{
                    width: `${pct}%`,
                    background: cat.color,
                    opacity: hoveredSegment && !isHovered ? 0.35 : 1,
                  }}
                  onMouseEnter={() => setHoveredSegment(cat.label)}
                  onMouseLeave={() => setHoveredSegment(null)}
                  title={`${cat.label}: ${formatCurrency(cat.value, 0, currency)} (${pct.toFixed(1)}%)`}
                />
              );
            })}
          </div>

          <div className="lg-alloc-cards-grid">
            {categories.map((cat) => {
              const pct = totalAssets > 0 ? (cat.value / totalAssets) * 100 : 0;
              const isHovered = hoveredSegment === cat.label;
              return (
                <div
                  key={cat.label}
                  className={`lg-alloc-card ${isHovered ? "is-hovered" : ""}`}
                  onMouseEnter={() => setHoveredSegment(cat.label)}
                  onMouseLeave={() => setHoveredSegment(null)}
                >
                  <div className="lg-alloc-card__left">
                    <span className="lg-swatch" style={{ background: cat.color }} aria-hidden="true" />
                    <span>{cat.shortLabel}</span>
                  </div>
                  <div className="lg-alloc-card__right">
                    <b>{formatCurrency(cat.value, 0, currency)}</b>
                    <span className="lg-inline-meta">{pct.toFixed(0)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
