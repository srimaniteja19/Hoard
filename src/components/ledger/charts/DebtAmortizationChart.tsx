"use client";

import React, { useMemo, useState } from "react";
import { DebtPayoffStrategy, FinancialDebtRow } from "@/lib/ledger/types";
import { calculateDebtPayoff } from "@/lib/ledger/debtPayoff";
import { formatCurrency, getCurrencySymbol } from "@/lib/ledger/formatters";
import { Flame } from "lucide-react";

interface DebtAmortizationChartProps {
  debts: FinancialDebtRow[];
  activeStrategy: DebtPayoffStrategy;
  extraPayment: number;
  oneTimeLumpSum?: number;
  currency?: string;
}

export const DebtAmortizationChart: React.FC<DebtAmortizationChartProps> = ({
  debts,
  activeStrategy,
  extraPayment,
  oneTimeLumpSum = 0,
  currency = "USD",
}) => {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const activeSim = useMemo(
    () => calculateDebtPayoff(debts, activeStrategy, extraPayment, oneTimeLumpSum),
    [debts, activeStrategy, extraPayment, oneTimeLumpSum]
  );
  const minSim = useMemo(
    () => calculateDebtPayoff(debts, activeStrategy, 0, 0),
    [debts, activeStrategy]
  );

  const activeSchedule = activeSim.monthlySchedule;
  const minSchedule = minSim.monthlySchedule;

  const maxMonths = Math.max(
    activeSchedule.length > 0 ? activeSchedule[activeSchedule.length - 1].monthIndex : 1,
    minSchedule.length > 0 ? minSchedule[minSchedule.length - 1].monthIndex : 1,
    12
  );

  const initialTotalBalance = useMemo(
    () => debts.filter((d) => !d.isPaidOff).reduce((sum, d) => sum + d.balance, 0),
    [debts]
  );

  const activeTimeline = useMemo(() => {
    const map = new Map<
      number,
      { balance: number; interest: number; payments: number; targetDebt: string }
    >();
    map.set(0, { balance: initialTotalBalance, interest: 0, payments: 0, targetDebt: "" });

    for (const snap of activeSchedule) {
      const topTarget = snap.debtPayments.find((p) => p.payment > p.interestCharged)?.name || "";
      map.set(snap.monthIndex, {
        balance: snap.totalRemainingBalance,
        interest: snap.totalInterestPaidThisMonth,
        payments: snap.totalPrincipalPaidThisMonth + snap.totalInterestPaidThisMonth,
        targetDebt: topTarget,
      });
    }
    return map;
  }, [activeSchedule, initialTotalBalance]);

  const minTimeline = useMemo(() => {
    const map = new Map<number, number>();
    map.set(0, initialTotalBalance);
    for (const snap of minSchedule) {
      map.set(snap.monthIndex, snap.totalRemainingBalance);
    }
    return map;
  }, [minSchedule, initialTotalBalance]);

  if (debts.length === 0 || initialTotalBalance === 0) return null;

  const width = 680;
  const height = 246;
  const padding = { top: 20, right: 24, bottom: 34, left: 62 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const maxObserved = Math.max(
    initialTotalBalance,
    ...Array.from(activeTimeline.values()).map((v) => v.balance),
    ...Array.from(minTimeline.values())
  );
  const maxBalance = Math.max(100, maxObserved * 1.06);

  const getX = (month: number) => padding.left + (month / maxMonths) * chartW;
  const getY = (balance: number) =>
    padding.top + chartH - (Math.max(0, balance) / maxBalance) * chartH;

  const activeMonths = Array.from(activeTimeline.keys()).sort((a, b) => a - b);
  const minMonths = Array.from(minTimeline.keys()).sort((a, b) => a - b);

  const activePathD = activeMonths
    .map((m, i) => `${i === 0 ? "M" : "L"} ${getX(m).toFixed(1)} ${getY(activeTimeline.get(m)?.balance ?? 0).toFixed(1)}`)
    .join(" ");
  const minPathD = minMonths
    .map((m, i) => `${i === 0 ? "M" : "L"} ${getX(m).toFixed(1)} ${getY(minTimeline.get(m) ?? 0).toFixed(1)}`)
    .join(" ");

  const activeLastMonth = activeSim.monthsToPayoff;
  const activeLastBal = activeTimeline.get(activeLastMonth)?.balance ?? 0;
  const activeAreaD = `${activePathD} L ${getX(activeLastMonth).toFixed(1)} ${getY(0).toFixed(1)} L ${getX(0).toFixed(1)} ${getY(0).toFixed(1)} Z`;

  // Shaded interest-savings zone between minimum curve and accelerated curve
  const reverseActivePts = [...activeMonths]
    .reverse()
    .map((m) => `L ${getX(m).toFixed(1)} ${getY(activeTimeline.get(m)?.balance ?? 0).toFixed(1)}`)
    .join(" ");
  const savingsWedgeD = `${minPathD} L ${getX(maxMonths).toFixed(1)} ${getY(0).toFixed(1)} ${reverseActivePts} Z`;

  const currentMonthIdx =
    hoveredMonth !== null ? hoveredMonth : Math.min(activeSim.monthsToPayoff, 3);
  const currentActiveData = activeTimeline.get(currentMonthIdx) || {
    balance: activeLastBal,
    interest: 0,
    payments: 0,
    targetDebt: "",
  };
  const currentMinBalance = minTimeline.get(currentMonthIdx) ?? 0;

  const sym = getCurrencySymbol(currency);

  const handleScrub = (clientX: number, rect: DOMRect) => {
    const svgX = ((clientX - rect.left) / rect.width) * width;
    if (svgX >= padding.left && svgX <= width - padding.right) {
      const relX = svgX - padding.left;
      const targetMonth = Math.round((relX / chartW) * maxMonths);
      setHoveredMonth(Math.min(maxMonths, Math.max(0, targetMonth)));
    }
  };

  return (
    <section className="lg-panel lg-chart-panel" aria-label="Debt amortization chart">
      <div className="lg-panel-head">
        <div className="lg-panel-title-wrap">
          <Flame size={15} strokeWidth={2} style={{ color: "var(--pink)" }} aria-hidden="true" />
          <h3>
            {activeStrategy === "AVALANCHE" ? "Avalanche" : "Snowball"} Payoff vs. Minimums
          </h3>
        </div>
        <div className="lg-chart-inline-legend">
          <span className="lg-legend-key">
            <span className="lg-legend-line" style={{ background: "var(--pink)" }} aria-hidden="true" />
            Minimums only
          </span>
          <span className="lg-legend-key">
            <span className="lg-legend-line" style={{ background: "var(--mint)" }} aria-hidden="true" />
            Accelerated (+{formatCurrency(extraPayment, 0, currency)}/mo)
          </span>
        </div>
      </div>

      <div className="lg-chart-plot lg-svg-scroll">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="lg-amort-svg"
          role="img"
          aria-label="Debt balance projection over months"
          onMouseMove={(e) => handleScrub(e.clientX, e.currentTarget.getBoundingClientRect())}
          onTouchStart={(e) => {
            if (e.touches[0]) handleScrub(e.touches[0].clientX, e.currentTarget.getBoundingClientRect());
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) handleScrub(e.touches[0].clientX, e.currentTarget.getBoundingClientRect());
          }}
          onMouseLeave={() => setHoveredMonth(null)}
        >
          <defs>
            <linearGradient id="activeDebtGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--mint)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--mint)" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="debtSavingsZone" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--cyan)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--pink)" stopOpacity="0.16" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
            const y = padding.top + chartH * (1 - pct);
            const val = maxBalance * pct;
            return (
              <g key={pct}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={width - padding.right}
                  y2={y}
                  stroke="var(--ink)"
                  strokeOpacity="0.1"
                  strokeDasharray="3 3"
                />
                <text
                  x={padding.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontFamily="var(--mono)"
                  fontSize="9.5"
                  fill="var(--ink)"
                  opacity="0.6"
                >
                  {sym}
                  {val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val.toFixed(0)}
                </text>
              </g>
            );
          })}

          {[0, Math.round(maxMonths / 3), Math.round((maxMonths * 2) / 3), maxMonths].map((m) => (
            <text
              key={m}
              x={getX(m)}
              y={height - 10}
              textAnchor="middle"
              fontFamily="var(--mono)"
              fontSize="9.5"
              fill="var(--ink)"
              opacity="0.6"
            >
              Mo {m}
            </text>
          ))}

          <path d={savingsWedgeD} fill="url(#debtSavingsZone)" />
          <path d={activeAreaD} fill="url(#activeDebtGradient)" />
          <path
            d={minPathD}
            fill="none"
            stroke="var(--pink)"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          <path d={activePathD} fill="none" stroke="var(--mint)" strokeWidth="2.8" />

          {activeSim.payoffMilestones.map((m) => {
            const mX = getX(m.payoffMonth);
            const mY = getY(0);
            return (
              <g key={m.debtId}>
                <line
                  x1={mX}
                  y1={padding.top}
                  x2={mX}
                  y2={mY}
                  stroke="var(--mint)"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                  opacity="0.55"
                />
                <circle
                  cx={mX}
                  cy={mY}
                  r="4.5"
                  fill="var(--mint)"
                  stroke="var(--card)"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}

          {hoveredMonth !== null && (
            <g>
              <line
                x1={getX(hoveredMonth)}
                y1={padding.top}
                x2={getX(hoveredMonth)}
                y2={padding.top + chartH}
                stroke="var(--ink)"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeDasharray="2 2"
              />
              <circle
                cx={getX(hoveredMonth)}
                cy={getY(currentMinBalance)}
                r="4"
                fill="var(--pink)"
                stroke="var(--card)"
                strokeWidth="1.5"
              />
              <circle
                cx={getX(hoveredMonth)}
                cy={getY(currentActiveData.balance)}
                r="5.5"
                fill="var(--mint)"
                stroke="var(--ink)"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>
      </div>

      <div className="lg-chart-scrubber-bar tabular-nums">
        <div className="lg-chart-scrubber-bar__left">
          <span className="lg-pill">Month {currentMonthIdx}</span>
          {currentActiveData.targetDebt && (
            <span className="lg-inline-meta">
              Attacking <b>{currentActiveData.targetDebt}</b>
            </span>
          )}
        </div>
        <div className="lg-chart-scrubber-bar__right">
          <span>
            Remaining: <b className="is-neg">{formatCurrency(currentActiveData.balance, 0, currency)}</b>
          </span>
          <span>
            Interest saved:{" "}
            <b className="is-pos">{formatCurrency(activeSim.interestSavedVsMinimums, 0, currency)}</b>
          </span>
        </div>
      </div>
    </section>
  );
};
