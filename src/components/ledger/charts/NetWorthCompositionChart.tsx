"use client";

import React, { useState } from "react";
import { FinancialAssetRow, NetWorthSummary } from "@/lib/ledger/types";
import { formatCurrency } from "@/lib/ledger/formatters";
import { Landmark } from "lucide-react";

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

  const segments = [
    { key: "LIQUID", label: "Liquid Cash", value: totalLiquidCash, tone: "var(--cyan)" },
    { key: "INVESTMENT", label: "Investments", value: totalInvestments, tone: "var(--yel)" },
    { key: "RETIREMENT", label: "Retirement", value: totalRetirement, tone: "var(--violet)" },
    { key: "REAL_ESTATE", label: "Real Estate", value: totalRealEstate, tone: "var(--mint)" },
    { key: "CRYPTO", label: "Crypto", value: totalCrypto, tone: "var(--pink)" },
    { key: "OTHER", label: "Other Assets", value: totalOtherAssets, tone: "var(--orange)" },
  ]
    .filter((s) => s.value > 0)
    .map((s) => ({
      ...s,
      pct: totalAssets > 0 ? (s.value / totalAssets) * 100 : 0,
    }));

  const size = 224;
  const center = size / 2;
  const outerR = 96;
  const outerInnerR = 70;
  const solvencyR = 60;
  const solvencyInnerR = 48;

  const makeArcPath = (rOut: number, rIn: number, startAngle: number, endAngle: number) => {
    const x1 = center + rOut * Math.cos(startAngle);
    const y1 = center + rOut * Math.sin(startAngle);
    const x2 = center + rOut * Math.cos(endAngle);
    const y2 = center + rOut * Math.sin(endAngle);
    const x3 = center + rIn * Math.cos(endAngle);
    const y3 = center + rIn * Math.sin(endAngle);
    const x4 = center + rIn * Math.cos(startAngle);
    const y4 = center + rIn * Math.sin(startAngle);
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

    return [
      `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
      `A ${rOut} ${rOut} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
      `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
      `A ${rIn} ${rIn} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
      "Z",
    ].join(" ");
  };

  let curAngle = -Math.PI / 2;
  const outerSlices = segments.map((item) => {
    const sliceAngle = Math.min(2 * Math.PI - 0.002, (item.pct / 100) * 2 * Math.PI);
    const startAngle = curAngle;
    const endAngle = curAngle + sliceAngle;
    curAngle = endAngle;
    return {
      ...item,
      pathData: makeArcPath(outerR, outerInnerR, startAngle, endAngle),
    };
  });

  // Inner ring: Net Equity vs Debt Liabilities share
  const solvencyTotal = Math.max(totalAssets + totalLiabilities, 1);
  const debtShare = totalLiabilities / solvencyTotal;
  const assetShare = Math.max(0, 1 - debtShare);
  const assetEndAngle = -Math.PI / 2 + assetShare * 2 * Math.PI;
  const assetArcD =
    assetShare > 0.001
      ? makeArcPath(
          solvencyR,
          solvencyInnerR,
          -Math.PI / 2,
          Math.min(-Math.PI / 2 + 2 * Math.PI - 0.002, assetEndAngle)
        )
      : null;
  const debtArcD =
    debtShare > 0.001
      ? makeArcPath(
          solvencyR,
          solvencyInnerR,
          assetEndAngle,
          Math.min(assetEndAngle + 2 * Math.PI - 0.002, -Math.PI / 2 + 2 * Math.PI - 0.001)
        )
      : null;

  const activeItem = hoveredSegment ? segments.find((s) => s.key === hoveredSegment) : null;

  return (
    <section className="lg-panel lg-chart-panel" aria-label="Net worth composition sunburst">
      <div className="lg-panel-head">
        <div className="lg-panel-title-wrap">
          <Landmark size={15} strokeWidth={2} aria-hidden="true" />
          <h3>Asset Class &amp; Solvency Sunburst</h3>
        </div>
        <div className="lg-panel-actions">
          <span className="lg-pill lg-pill-mint tabular-nums">
            Assets {formatCurrency(totalAssets, 0, currency)}
          </span>
          {totalLiabilities > 0 && (
            <span className="lg-pill tabular-nums" style={{ color: "var(--lg-neg)" }}>
              Debt {formatCurrency(totalLiabilities, 0, currency)}
            </span>
          )}
        </div>
      </div>

      <div className="lg-donut-layout">
        <div className="lg-donut-wrap" style={{ width: `${size}px`, height: `${size}px` }}>
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="lg-donut-svg"
            role="img"
            aria-label="Dual-ring net worth solvency sunburst"
          >
            {/* Outer Asset Class Ring */}
            {outerSlices.map((slice) => {
              const isHovered = hoveredSegment === slice.key;
              return (
                <path
                  key={slice.key}
                  d={slice.pathData}
                  fill={slice.tone}
                  stroke="var(--card)"
                  strokeWidth="2.5"
                  style={{
                    cursor: "pointer",
                    transition: "transform 0.16s ease, opacity 0.15s ease",
                    transformOrigin: `${center}px ${center}px`,
                    transform: isHovered ? "scale(1.035)" : "scale(1)",
                    opacity: hoveredSegment && !isHovered ? 0.35 : 1,
                  }}
                  onMouseEnter={() => setHoveredSegment(slice.key)}
                  onMouseLeave={() => setHoveredSegment(null)}
                />
              );
            })}

            {/* Inner Solvency Ring */}
            {assetArcD && (
              <path
                d={assetArcD}
                fill="var(--mint)"
                fillOpacity="0.65"
                stroke="var(--card)"
                strokeWidth="2"
              />
            )}
            {debtArcD && (
              <path
                d={debtArcD}
                fill="var(--pink)"
                fillOpacity="0.85"
                stroke="var(--card)"
                strokeWidth="2"
              />
            )}
          </svg>

          <div className="lg-donut-center tabular-nums">
            <div className="lg-donut-center-label">
              {activeItem ? activeItem.label : "Net Worth"}
            </div>
            <div className="lg-donut-center-val">
              {formatCurrency(activeItem ? activeItem.value : netWorth.netWorth, 0, currency)}
            </div>
            <div className="lg-donut-center-sub">
              {activeItem
                ? `${activeItem.pct.toFixed(1)}% of assets`
                : `${netWorth.debtToAssetRatioPct.toFixed(0)}% debt ratio`}
            </div>
          </div>
        </div>

        <div className="lg-chart-legend-list tabular-nums">
          {segments.map((seg) => {
            const isHovered = hoveredSegment === seg.key;
            return (
              <div
                key={seg.key}
                className={`lg-chart-legend-row ${isHovered ? "is-accent" : ""}`}
                onMouseEnter={() => setHoveredSegment(seg.key)}
                onMouseLeave={() => setHoveredSegment(null)}
                style={{ cursor: "pointer" }}
              >
                <div className="lg-chart-legend-row__top">
                  <span className="lg-chart-legend-row__name">
                    <span className="lg-swatch" style={{ background: seg.tone }} aria-hidden="true" />
                    <span>{seg.label}</span>
                  </span>
                  <span className="lg-chart-legend-row__val">
                    {formatCurrency(seg.value, 0, currency)}{" "}
                    <span className="lg-inline-meta">({seg.pct.toFixed(1)}%)</span>
                  </span>
                </div>
                <div className="lg-meter-track">
                  <div
                    className="lg-meter-fill"
                    style={{ width: `${Math.max(3, seg.pct)}%`, background: seg.tone }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
