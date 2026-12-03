"use client";

import React, { useMemo, useState } from "react";
import { AuditTrajectoryPoint } from "@/lib/ledger/types";
import { formatCurrency, formatCompactCurrency, getCurrencySymbol } from "@/lib/ledger/formatters";
import { TrendingUp } from "lucide-react";

interface AuditTrajectoryChartProps {
  projections: AuditTrajectoryPoint[];
  currency?: string;
}

export const AuditTrajectoryChart: React.FC<AuditTrajectoryChartProps> = ({
  projections,
  currency = "USD",
}) => {
  const safeProjections = useMemo(() => {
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

  const [hoveredIndex, setHoveredIndex] = useState<number>(
    Math.max(0, safeProjections.length - 1)
  );

  if (safeProjections.length === 0) return null;

  const W = 680;
  const H = 230;
  const pad = { top: 22, right: 24, bottom: 32, left: 64 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const minVal = Math.min(
    0,
    ...safeProjections.map((p) => Math.min(p.statusQuoNetWorth, p.optimizedNetWorth))
  );
  const maxRaw = Math.max(
    1000,
    ...safeProjections.map((p) => Math.max(p.statusQuoNetWorth, p.optimizedNetWorth))
  );
  const maxVal = maxRaw * 1.1;
  const rangeVal = Math.max(1, maxVal - minVal);
  const maxYr = Math.max(...safeProjections.map((p) => p.year), 10);

  const getX = (yr: number) =>
    safeProjections.length === 1
      ? pad.left + plotW / 2
      : pad.left + (yr / maxYr) * plotW;
  const getY = (val: number) => pad.top + plotH - ((val - minVal) / rangeVal) * plotH;

  const optPath = safeProjections
    .map((p, i) => `${i === 0 ? "M" : "L"} ${getX(p.year).toFixed(1)} ${getY(p.optimizedNetWorth).toFixed(1)}`)
    .join(" ");
  const statusPath = safeProjections
    .map((p, i) => `${i === 0 ? "M" : "L"} ${getX(p.year).toFixed(1)} ${getY(p.statusQuoNetWorth).toFixed(1)}`)
    .join(" ");

  const reverseStatus = [...safeProjections]
    .reverse()
    .map((p) => `L ${getX(p.year).toFixed(1)} ${getY(p.statusQuoNetWorth).toFixed(1)}`)
    .join(" ");
  const deltaFanArea = `${optPath} ${reverseStatus} Z`;

  const finalPoint = safeProjections[safeProjections.length - 1];
  const activeIdx = Math.min(hoveredIndex, safeProjections.length - 1);
  const activePoint = safeProjections[activeIdx];
  const sym = getCurrencySymbol(currency);

  return (
    <section className="lg-panel lg-chart-panel" aria-label="Audit net worth trajectory">
      <div className="lg-panel-head">
        <div className="lg-panel-title-wrap">
          <TrendingUp size={15} strokeWidth={2} aria-hidden="true" />
          <h3>Wealth Trajectory Fan: Optimized vs. Status Quo</h3>
        </div>
        <div className="lg-chart-inline-legend">
          <span className="lg-legend-key">
            <span className="lg-legend-line" style={{ background: "var(--cyan)" }} />
            Status quo
          </span>
          <span className="lg-legend-key">
            <span className="lg-legend-line" style={{ background: "var(--mint)" }} />
            Optimized audit plan
          </span>
        </div>
      </div>

      <div className="lg-chart-plot lg-svg-scroll">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="lg-amort-svg"
          role="img"
          aria-label="Status quo versus optimized net worth projection"
        >
          <defs>
            <linearGradient id="auditAlphaFan" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--mint)" stopOpacity="0.38" />
              <stop offset="100%" stopColor="var(--mint)" stopOpacity="0.06" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const val = minVal + rangeVal * t;
            const y = getY(val);
            return (
              <g key={t}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={W - pad.right}
                  y2={y}
                  stroke="var(--ink)"
                  strokeOpacity="0.1"
                  strokeDasharray="3 3"
                />
                <text
                  x={pad.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontFamily="var(--mono)"
                  fontSize="9.5"
                  fill="var(--ink)"
                  opacity="0.62"
                >
                  {sym}
                  {Math.abs(val) >= 1_000_000
                    ? `${(val / 1_000_000).toFixed(1)}M`
                    : Math.abs(val) >= 1000
                      ? `${(val / 1000).toFixed(0)}k`
                      : val.toFixed(0)}
                </text>
              </g>
            );
          })}

          <path d={deltaFanArea} fill="url(#auditAlphaFan)" />
          <path
            d={statusPath}
            fill="none"
            stroke="var(--cyan)"
            strokeWidth="2.2"
            strokeDasharray="5 4"
          />
          <path d={optPath} fill="none" stroke="var(--mint)" strokeWidth="2.8" />

          {safeProjections.map((p, idx) => {
            const cx = getX(p.year);
            const cyOpt = getY(p.optimizedNetWorth);
            const cyStatus = getY(p.statusQuoNetWorth);
            const isSelected = idx === activeIdx;

            return (
              <g
                key={p.year}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHoveredIndex(idx)}
                onClick={() => setHoveredIndex(idx)}
              >
                <line
                  x1={cx}
                  y1={cyStatus}
                  x2={cx}
                  y2={cyOpt}
                  stroke="var(--mint)"
                  strokeWidth={isSelected ? 2 : 1}
                  strokeOpacity={isSelected ? 0.85 : 0.35}
                />
                <circle
                  cx={cx}
                  cy={cyStatus}
                  r={isSelected ? 5 : 3.5}
                  fill="var(--cyan)"
                  stroke="var(--card)"
                  strokeWidth="1.5"
                />
                <circle
                  cx={cx}
                  cy={cyOpt}
                  r={isSelected ? 6 : 4}
                  fill="var(--mint)"
                  stroke="var(--ink)"
                  strokeWidth={isSelected ? 2 : 1.2}
                />
                <text
                  x={cx}
                  y={H - 10}
                  textAnchor="middle"
                  fontFamily="var(--mono)"
                  fontSize={isSelected ? "10.5" : "9.5"}
                  fontWeight={isSelected ? "800" : "600"}
                  fill="var(--ink)"
                  opacity={isSelected ? 1 : 0.65}
                >
                  Year {p.year}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="lg-chart-scrubber-bar tabular-nums">
        <div className="lg-chart-scrubber-bar__left">
          <span className="lg-pill lg-pill-mint">Year {activePoint.year}</span>
          <span>
            Status quo: <strong>{formatCompactCurrency(activePoint.statusQuoNetWorth, currency)}</strong>
          </span>
          <span>
            Optimized: <strong className="is-pos">{formatCompactCurrency(activePoint.optimizedNetWorth, currency)}</strong>
          </span>
        </div>
        <div className="lg-chart-scrubber-bar__right">
          <span>
            Cumulative audit gain:{" "}
            <strong className="is-pos">+{formatCurrency(finalPoint.deltaGain, 0, currency)}</strong>
          </span>
        </div>
      </div>
    </section>
  );
};
