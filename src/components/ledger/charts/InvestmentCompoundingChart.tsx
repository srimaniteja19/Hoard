"use client";

import React, { useMemo, useState } from "react";
import { formatCurrency, formatCompactCurrency, getCurrencySymbol } from "@/lib/ledger/formatters";
import { calculateCompoundWealth } from "@/lib/ledger/investmentMetrics";
import { TrendingUp } from "lucide-react";

interface InvestmentCompoundingChartProps {
  monthlyInvestment: number;
  initialReturnRate: number;
  initialPrincipal?: number;
  currency?: string;
}

const MILESTONES = [0, 1, 3, 5, 10, 15, 20, 25, 30];

export const InvestmentCompoundingChart: React.FC<InvestmentCompoundingChartProps> = ({
  monthlyInvestment,
  initialReturnRate,
  initialPrincipal = 0,
  currency = "INR",
}) => {
  const [returnRate, setReturnRate] = useState<number>(
    initialReturnRate > 0 ? initialReturnRate : 10.0
  );
  const [hoveredYear, setHoveredYear] = useState<number | null>(15);

  const points = useMemo(() => {
    return MILESTONES.map((years) => {
      if (years === 0) {
        return {
          years: 0,
          totalInvested: initialPrincipal,
          projectedWealth: initialPrincipal,
          interestEarned: 0,
        };
      }
      const res = calculateCompoundWealth(
        monthlyInvestment,
        returnRate,
        years,
        initialPrincipal
      );
      return { years, ...res };
    });
  }, [monthlyInvestment, returnRate, initialPrincipal]);

  const W = 660;
  const H = 225;
  const pad = { top: 20, right: 20, bottom: 30, left: 60 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const maxWealth = Math.max(...points.map((p) => p.projectedWealth), 1000) * 1.08;
  const getX = (years: number) => pad.left + (years / 30) * plotW;
  const getY = (val: number) => pad.top + plotH - (Math.max(0, val) / maxWealth) * plotH;

  const wealthPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${getX(p.years).toFixed(1)} ${getY(p.projectedWealth).toFixed(1)}`)
    .join(" ");

  const principalPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${getX(p.years).toFixed(1)} ${getY(p.totalInvested).toFixed(1)}`)
    .join(" ");

  const principalArea = `${principalPath} L ${getX(30).toFixed(1)} ${getY(0).toFixed(1)} L ${getX(0).toFixed(1)} ${getY(0).toFixed(1)} Z`;

  const reversePrincipal = [...points]
    .reverse()
    .map((p) => `L ${getX(p.years).toFixed(1)} ${getY(p.totalInvested).toFixed(1)}`)
    .join(" ");
  const alphaWedgeArea = `${wealthPath} ${reversePrincipal} Z`;

  const activePoint =
    points.find((p) => p.years === hoveredYear) ||
    points.find((p) => p.years === 15) ||
    points[points.length - 1];

  const multiplier =
    activePoint.totalInvested > 0
      ? activePoint.projectedWealth / activePoint.totalInvested
      : 1;
  const sym = getCurrencySymbol(currency);

  return (
    <div className="lg-chart-panel-inner lg-stack">
      <div className="lg-subview-hero__controls">
        <div className="lg-chart-inline-legend">
          <span className="lg-legend-key">
            <span className="lg-legend-line" style={{ background: "var(--cyan)" }} />
            Principal
          </span>
          <span className="lg-legend-key">
            <span className="lg-legend-line" style={{ background: "var(--mint)" }} />
            Compound Wealth
          </span>
        </div>

        <label className="lg-inline-slider tabular-nums">
          <TrendingUp size={13} aria-hidden="true" />
          <span>Rate: <b>{returnRate.toFixed(1)}%</b></span>
          <input
            type="range"
            min={4}
            max={24}
            step={0.5}
            value={returnRate}
            onChange={(e) => setReturnRate(Number(e.target.value))}
            aria-label="Annual return rate percentage"
            className="lg-range"
          />
        </label>
      </div>

      <div className="lg-chart-plot lg-svg-scroll">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="lg-amort-svg"
          role="img"
          aria-label="30-year compound investment growth curve"
        >
          <defs>
            <linearGradient id="invAlphaWedgeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--mint)" stopOpacity="0.42" />
              <stop offset="100%" stopColor="var(--mint)" stopOpacity="0.08" />
            </linearGradient>
            <linearGradient id="invPrincipalGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--cyan)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--cyan)" stopOpacity="0.04" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const val = maxWealth * t;
            const y = pad.top + plotH * (1 - t);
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
                  {val >= 1_000_000
                    ? `${(val / 1_000_000).toFixed(1)}M`
                    : val >= 1000
                      ? `${(val / 1000).toFixed(0)}k`
                      : val.toFixed(0)}
                </text>
              </g>
            );
          })}

          {/* Areas */}
          <path d={principalArea} fill="url(#invPrincipalGrad)" />
          <path d={alphaWedgeArea} fill="url(#invAlphaWedgeGrad)" />

          {/* Strokes */}
          <path
            d={principalPath}
            fill="none"
            stroke="var(--cyan)"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <path d={wealthPath} fill="none" stroke="var(--mint)" strokeWidth="2.75" />

          {/* Active Crosshair */}
          <line
            x1={getX(activePoint.years)}
            y1={pad.top}
            x2={getX(activePoint.years)}
            y2={pad.top + plotH}
            stroke="var(--ink)"
            strokeOpacity="0.3"
            strokeDasharray="2 2"
          />

          {/* Interactive Milestone Nodes */}
          {points.map((p) => {
            const cx = getX(p.years);
            const cyWealth = getY(p.projectedWealth);
            const cyPrin = getY(p.totalInvested);
            const isActive = activePoint.years === p.years;

            return (
              <g
                key={p.years}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHoveredYear(p.years)}
                onClick={() => setHoveredYear(p.years)}
              >
                <rect
                  x={cx - 14}
                  y={pad.top}
                  width={28}
                  height={plotH + 20}
                  fill="transparent"
                />
                <circle
                  cx={cx}
                  cy={cyPrin}
                  r={isActive ? 4 : 2.5}
                  fill="var(--cyan)"
                  stroke="var(--card)"
                  strokeWidth="1.5"
                />
                <circle
                  cx={cx}
                  cy={cyWealth}
                  r={isActive ? 6 : 3.5}
                  fill="var(--mint)"
                  stroke="var(--ink)"
                  strokeWidth={isActive ? 2 : 1}
                />
                {p.years > 0 && (
                  <text
                    x={cx}
                    y={H - 10}
                    textAnchor="middle"
                    fontFamily="var(--mono)"
                    fontSize={isActive ? "10.5" : "9.5"}
                    fontWeight={isActive ? "800" : "600"}
                    fill="var(--ink)"
                    opacity={isActive ? 1 : 0.62}
                  >
                    {p.years}Y
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live Milestone Inspector */}
      <div className="lg-chart-scrubber-bar tabular-nums">
        <div className="lg-chart-scrubber-bar__left">
          <span className="lg-pill lg-pill-mint">Year {activePoint.years}</span>
          <span className="lg-pill">{multiplier.toFixed(2)}x capital</span>
        </div>
        <div className="lg-chart-scrubber-bar__right">
          <span>
            Invested: <strong>{formatCompactCurrency(activePoint.totalInvested, currency)}</strong>
          </span>
          <span>
            Compound gain:{" "}
            <strong className="is-pos">+{formatCompactCurrency(activePoint.interestEarned, currency)}</strong>
          </span>
          <span>
            Total: <strong>{formatCurrency(activePoint.projectedWealth, 0, currency)}</strong>
          </span>
        </div>
      </div>
    </div>
  );
};
