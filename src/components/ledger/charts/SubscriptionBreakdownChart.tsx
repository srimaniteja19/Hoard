"use client";

import React, { useMemo, useState } from "react";
import {
  CATEGORY_THEMES,
  FinancialSubscriptionRow,
  SubscriptionCadence,
  SubscriptionCategory,
} from "@/lib/ledger/types";
import { normalizeCadenceToMonthly } from "@/lib/ledger/subscriptionMetrics";
import { formatCurrency } from "@/lib/ledger/formatters";
import { convertToUsd } from "@/lib/ledger/fx";
import { playSound } from "@/lib/sound";
import { Repeat } from "lucide-react";
import { getCategoryToneVar } from "../ledgerIcons";

interface SubscriptionBreakdownChartProps {
  subscriptions: FinancialSubscriptionRow[];
  onSelectCategory?: (cat: string) => void;
  currency?: string;
}

export const SubscriptionBreakdownChart: React.FC<SubscriptionBreakdownChartProps> = ({
  subscriptions,
  onSelectCategory,
  currency = "USD",
}) => {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [cadenceView, setCadenceView] = useState<"MONTHLY" | "YEARLY">("MONTHLY");

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === "ACTIVE" || s.status === "TRIAL"),
    [subscriptions]
  );

  const subMonthlyInBase = (s: FinancialSubscriptionRow) => {
    const raw = normalizeCadenceToMonthly(s.amount, s.cadence as SubscriptionCadence);
    if (currency === "USD" && (s.currency || "USD").toUpperCase() !== "USD") {
      return convertToUsd(raw, s.currency);
    }
    return raw;
  };

  const totalMonthlyBurn = useMemo(
    () => activeSubs.reduce((sum, s) => sum + subMonthlyInBase(s), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeSubs, currency]
  );

  const categoryStats = useMemo(() => {
    const map: Record<string, { totalMonthly: number; count: number }> = {};
    for (const sub of activeSubs) {
      const cat = sub.category || "OTHER";
      if (!map[cat]) map[cat] = { totalMonthly: 0, count: 0 };
      map[cat].totalMonthly += subMonthlyInBase(sub);
      map[cat].count += 1;
    }

    return Object.entries(map)
      .map(([category, data]) => {
        const theme = CATEGORY_THEMES[category as SubscriptionCategory] || CATEGORY_THEMES.OTHER;
        const pct = totalMonthlyBurn > 0 ? (data.totalMonthly / totalMonthlyBurn) * 100 : 0;
        return {
          category,
          totalMonthly: data.totalMonthly,
          yearly: data.totalMonthly * 12,
          count: data.count,
          pct,
          theme,
          tone: getCategoryToneVar(category),
        };
      })
      .sort((a, b) => b.totalMonthly - a.totalMonthly);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubs, totalMonthlyBurn, currency]);

  if (activeSubs.length === 0 || totalMonthlyBurn === 0) return null;

  const size = 204;
  const center = size / 2;
  const radius = 84;
  const innerRadius = 56;

  let currentAngle = -Math.PI / 2;
  const slices = categoryStats.map((item) => {
    const sliceAngle = Math.min(2 * Math.PI - 0.002, (item.pct / 100) * (2 * Math.PI));
    const startAngle = currentAngle;
    const endAngle = currentAngle + sliceAngle;
    currentAngle = endAngle;

    const x1 = center + radius * Math.cos(startAngle);
    const y1 = center + radius * Math.sin(startAngle);
    const x2 = center + radius * Math.cos(endAngle);
    const y2 = center + radius * Math.sin(endAngle);

    const x3 = center + innerRadius * Math.cos(endAngle);
    const y3 = center + innerRadius * Math.sin(endAngle);
    const x4 = center + innerRadius * Math.cos(startAngle);
    const y4 = center + innerRadius * Math.sin(startAngle);

    const largeArc = sliceAngle > Math.PI ? 1 : 0;

    const pathData = [
      `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
      `A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
      `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
      "Z",
    ].join(" ");

    return { ...item, pathData };
  });

  const activeItem = hoveredCategory
    ? categoryStats.find((c) => c.category === hoveredCategory)
    : null;
  const factor = cadenceView === "YEARLY" ? 12 : 1;

  return (
    <section className="lg-panel lg-chart-panel" aria-label="Recurring burn distribution">
      <div className="lg-panel-head">
        <div className="lg-panel-title-wrap">
          <Repeat size={15} strokeWidth={2} style={{ color: "var(--violet)" }} aria-hidden="true" />
          <h3>Recurring Burn Ring</h3>
        </div>
        <div className="lg-panel-actions">
          <div className="lg-segmented" role="group" aria-label="Subscription burn cadence">
            <button
              type="button"
              className={`lg-seg-btn ${cadenceView === "MONTHLY" ? "active" : ""}`}
              onClick={() => {
                playSound.click();
                setCadenceView("MONTHLY");
              }}
            >
              Monthly
            </button>
            <button
              type="button"
              className={`lg-seg-btn ${cadenceView === "YEARLY" ? "active" : ""}`}
              onClick={() => {
                playSound.click();
                setCadenceView("YEARLY");
              }}
            >
              Annual
            </button>
          </div>
          <span className="lg-pill tabular-nums">{categoryStats.length} sectors</span>
        </div>
      </div>

      <div className="lg-donut-layout">
        <div className="lg-donut-wrap" style={{ width: `${size}px`, height: `${size}px` }}>
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="lg-donut-svg"
            role="img"
            aria-label="Subscription breakdown chart"
          >
            {slices.map((slice) => {
              const isHovered = hoveredCategory === slice.category;
              return (
                <path
                  key={slice.category}
                  d={slice.pathData}
                  fill={slice.tone}
                  stroke="var(--card)"
                  strokeWidth="2.5"
                  style={{
                    cursor: "pointer",
                    transition: "transform 0.16s ease, opacity 0.15s ease",
                    transformOrigin: `${center}px ${center}px`,
                    transform: isHovered ? "scale(1.045)" : "scale(1)",
                    opacity: hoveredCategory && !isHovered ? 0.34 : 1,
                  }}
                  onMouseEnter={() => setHoveredCategory(slice.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  onClick={() => onSelectCategory && onSelectCategory(slice.category)}
                />
              );
            })}
          </svg>

          <div className="lg-donut-center tabular-nums">
            <div className="lg-donut-center-label">
              {activeItem
                ? activeItem.theme.label.slice(0, 14)
                : cadenceView === "YEARLY"
                  ? "Annual Burn"
                  : "Monthly Burn"}
            </div>
            <div className="lg-donut-center-val">
              {formatCurrency(
                (activeItem ? activeItem.totalMonthly : totalMonthlyBurn) * factor,
                0,
                currency
              )}
            </div>
            <div className="lg-donut-center-sub">
              {activeItem ? `${activeItem.pct.toFixed(0)}% · ${activeItem.count} plans` : `${activeSubs.length} active`}
            </div>
          </div>
        </div>

        <div className="lg-chart-legend-list tabular-nums">
          {categoryStats.map((item) => {
            const isHovered = hoveredCategory === item.category;
            return (
              <div
                key={item.category}
                className={`lg-chart-legend-row ${isHovered ? "is-accent" : ""}`}
                onMouseEnter={() => setHoveredCategory(item.category)}
                onMouseLeave={() => setHoveredCategory(null)}
                onClick={() => onSelectCategory && onSelectCategory(item.category)}
                style={{ cursor: "pointer" }}
              >
                <div className="lg-chart-legend-row__top">
                  <span className="lg-chart-legend-row__name">
                    <span className="lg-swatch" style={{ background: item.tone }} aria-hidden="true" />
                    <span>{item.theme.label}</span>
                    <span className="lg-pill">{item.count}</span>
                  </span>
                  <span className="lg-chart-legend-row__val">
                    {formatCurrency(item.totalMonthly * factor, 0, currency)}
                    <span className="lg-inline-meta"> ({item.pct.toFixed(0)}%)</span>
                  </span>
                </div>
                <div className="lg-meter-track">
                  <div
                    className="lg-meter-fill"
                    style={{ width: `${Math.max(4, item.pct)}%`, background: item.tone }}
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
