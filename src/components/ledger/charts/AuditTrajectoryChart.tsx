"use client";

import React, { useState } from "react";
import { AuditTrajectoryPoint } from "@/lib/ledger/types";
import { formatCurrency, formatCompactCurrency } from "@/lib/ledger/formatters";
import { TrendingUp } from "lucide-react";

interface AuditTrajectoryChartProps {
  projections: AuditTrajectoryPoint[];
  currency?: string;
}

export const AuditTrajectoryChart: React.FC<AuditTrajectoryChartProps> = ({
  projections,
  currency = "USD",
}) => {
  const safeProjections = React.useMemo(() => {
    if (!Array.isArray(projections) || projections.length === 0) return [];
    return projections.map((p, idx) => ({
      year: Number(p?.year) || (idx === 0 ? 1 : idx === 1 ? 3 : idx === 2 ? 5 : 10),
      statusQuoNetWorth: Number(p?.statusQuoNetWorth) || 0,
      optimizedNetWorth: Number(p?.optimizedNetWorth) || 0,
      deltaGain:
        Number(p?.deltaGain) ||
        Math.max(0, (Number(p?.optimizedNetWorth) || 0) - (Number(p?.statusQuoNetWorth) || 0)),
    }));
  }, [projections]);

  const [hoveredIndex, setHoveredIndex] = useState<number>(Math.max(0, safeProjections.length - 1));

  if (safeProjections.length === 0) {
    return null;
  }

  const maxVal = Math.max(
    ...safeProjections.map((p) => Math.max(p.optimizedNetWorth, p.statusQuoNetWorth, 1000)),
    1000
  );

  const activePoint = safeProjections[hoveredIndex] ||
    safeProjections[safeProjections.length - 1] || {
      year: 10,
      statusQuoNetWorth: 0,
      optimizedNetWorth: 0,
      deltaGain: 0,
    };

  const deltaPct =
    activePoint.statusQuoNetWorth > 0
      ? Math.round(
          ((activePoint.optimizedNetWorth - activePoint.statusQuoNetWorth) /
            activePoint.statusQuoNetWorth) *
            100
        )
      : activePoint.optimizedNetWorth > 0
      ? 100
      : 0;

  return (
    <div className="lg-panel lg-chart-panel">
      <div className="lg-panel-head">
        <div className="lg-panel-title-wrap">
          <TrendingUp size={16} aria-hidden="true" />
          <h3>Status Quo vs. Optimized Trajectory</h3>
        </div>
        <div className="lg-chart-inline-legend">
          <span className="lg-legend-key">
            <span className="lg-swatch is-muted" aria-hidden="true" />
            Status quo
          </span>
          <span className="lg-legend-key">
            <span className="lg-swatch" style={{ background: "var(--lime)" }} aria-hidden="true" />
            Optimized
          </span>
        </div>
      </div>

      <div className="lg-audit-kpi-row">
        <div className="lg-sub-stat">
          <span className="lg-sub-stat__label">Horizon</span>
          <strong className="lg-sub-stat__val">Year {activePoint.year}</strong>
        </div>
        <div className="lg-sub-stat">
          <span className="lg-sub-stat__label">Status quo net worth</span>
          <strong className="lg-sub-stat__val">
            {formatCurrency(activePoint.statusQuoNetWorth, 0, currency)}
          </strong>
        </div>
        <div className="lg-sub-stat is-pos">
          <span className="lg-sub-stat__label">Optimized net worth</span>
          <strong className="lg-sub-stat__val is-pos">
            {formatCurrency(activePoint.optimizedNetWorth, 0, currency)}
          </strong>
        </div>
        <div className="lg-sub-stat is-accent">
          <span className="lg-sub-stat__label">Net gain (+{deltaPct}%)</span>
          <strong className="lg-sub-stat__val">
            +{formatCurrency(activePoint.deltaGain, 0, currency)}
          </strong>
        </div>
      </div>

      <div className="lg-bar-chart-box">
        <div
          className="lg-bar-chart-grid"
          style={{ gridTemplateColumns: `repeat(${safeProjections.length}, minmax(0, 1fr))` }}
        >
          {safeProjections.map((p, idx) => {
            const sqHeightPct = Math.max(8, Math.min(95, (p.statusQuoNetWorth / maxVal) * 100));
            const optHeightPct = Math.max(12, Math.min(100, (p.optimizedNetWorth / maxVal) * 100));
            const isHovered = hoveredIndex === idx;

            return (
              <button
                key={p.year}
                type="button"
                className={`lg-bar-group-col ${isHovered ? "is-selected" : ""}`}
                onClick={() => setHoveredIndex(idx)}
                onMouseEnter={() => setHoveredIndex(idx)}
              >
                {isHovered && (
                  <span className="lg-bar-callout">+{formatCompactCurrency(p.deltaGain, currency)}</span>
                )}
                <div className="lg-bar-pair">
                  <span
                    className="lg-bar-col is-muted"
                    style={{ height: `${sqHeightPct}%` }}
                    title={`Year ${p.year} Status Quo: ${formatCurrency(p.statusQuoNetWorth, 0, currency)}`}
                  />
                  <span
                    className="lg-bar-col is-pos"
                    style={{ height: `${optHeightPct}%` }}
                    title={`Year ${p.year} Optimized: ${formatCurrency(p.optimizedNetWorth, 0, currency)}`}
                  />
                </div>
                <span className={`lg-bar-axis-lbl ${isHovered ? "is-selected" : ""}`}>Yr {p.year}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg-callout-note">
        Reducing high-APR debt drag and redirecting subscription savings into recurring SIPs adds{" "}
        <b>+{formatCurrency(safeProjections[safeProjections.length - 1]?.deltaGain || 0, 0, currency)}</b> by Year{" "}
        {safeProjections[safeProjections.length - 1]?.year || 10}.
      </div>
    </div>
  );
};
