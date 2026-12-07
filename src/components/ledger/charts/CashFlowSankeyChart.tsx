"use client";

import React, { useMemo, useState } from "react";
import { CashFlowSummary } from "@/lib/ledger/types";
import { formatCurrency } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";

type NavTabTarget = "SUBSCRIPTIONS" | "DEBTS" | "INVESTMENTS" | "CASHFLOW" | "DAILY";

interface CashFlowSankeyChartProps {
  cashFlow: CashFlowSummary;
  currency?: string;
  investmentCurrency?: string;
  dailySpendUsd?: number;
  onNavigateTab?: (tab: NavTabTarget) => void;
}

interface FlowNode {
  id: string;
  label: string;
  value: number;
  tone: string;
  tabTarget?: NavTabTarget;
  subLabel?: string;
}

export const CashFlowSankeyChart: React.FC<CashFlowSankeyChartProps> = ({
  cashFlow,
  currency = "USD",
  investmentCurrency = "INR",
  dailySpendUsd = 0,
  onNavigateTab,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const sipUsd = Math.max(0, cashFlow.monthlyRecurringInvestmentsUsd ?? 0);
  const netSurplus = cashFlow.monthlyNetSurplus - dailySpendUsd;
  const surplusPositive = Math.max(0, netSurplus);
  const deficitAmount = netSurplus < 0 ? Math.abs(netSurplus) : 0;

  const nodes = useMemo<FlowNode[]>(() => {
    const items: FlowNode[] = [
      {
        id: "tax",
        label: "Tax Withholding",
        value: Math.max(0, cashFlow.monthlyTaxWithholding),
        tone: "var(--orange)",
        tabTarget: "CASHFLOW",
      },
      {
        id: "subs",
        label: "Subscriptions",
        value: Math.max(0, cashFlow.monthlySubscriptions),
        tone: "var(--violet)",
        tabTarget: "SUBSCRIPTIONS",
      },
      {
        id: "debt",
        label: "Debt Minimums",
        value: Math.max(0, cashFlow.monthlyDebtMinimums),
        tone: "var(--pink)",
        tabTarget: "DEBTS",
      },
      {
        id: "sip",
        label: "Recurring SIPs",
        value: sipUsd,
        tone: "var(--cyan)",
        tabTarget: "INVESTMENTS",
        subLabel:
          cashFlow.monthlyRecurringInvestments > 0 && investmentCurrency !== "USD"
            ? formatCurrency(cashFlow.monthlyRecurringInvestments, 0, investmentCurrency)
            : undefined,
      },
      {
        id: "daily",
        label: "Daily Spend",
        value: Math.max(0, dailySpendUsd),
        tone: "var(--yel)",
        tabTarget: "DAILY",
      },
      {
        id: "surplus",
        label: "Free Surplus",
        value: surplusPositive,
        tone: "var(--mint)",
        tabTarget: "CASHFLOW",
      },
    ];
    return items.filter((n) => n.value > 0);
  }, [
    cashFlow.monthlyTaxWithholding,
    cashFlow.monthlySubscriptions,
    cashFlow.monthlyDebtMinimums,
    cashFlow.monthlyRecurringInvestments,
    investmentCurrency,
    sipUsd,
    dailySpendUsd,
    surplusPositive,
  ]);

  const totalFlow = useMemo(() => {
    const sumNodes = nodes.reduce((s, n) => s + n.value, 0);
    return Math.max(cashFlow.monthlyGrossIncome, sumNodes, 1);
  }, [cashFlow.monthlyGrossIncome, nodes]);

  if (cashFlow.monthlyGrossIncome <= 0 && nodes.length === 0) {
    return (
      <div className="lg-empty-inline">
        Add an active income stream or recurring expense to visualize your monthly cash-flow stream.
      </div>
    );
  }

  const W = 760;
  const H = 290;
  const padY = 20;
  const usableH = H - padY * 2;
  const leftX = 12;
  const leftW = 148;
  const ribbonStartX = leftX + leftW;
  const rightBarX = W - 224;
  const rightBarW = 12;
  const labelStartX = rightBarX + rightBarW + 18;

  const nodeGap = nodes.length > 1 ? 12 : 0;
  const maxRibbonTotalH = Math.max(40, usableH - nodeGap * Math.max(0, nodes.length - 1));
  const totalSourceH = Math.max(36, maxRibbonTotalH);
  const sourceTopY = padY + (usableH - totalSourceH) / 2;

  let curSourceY = sourceTopY;
  let curTargetY = padY + (usableH - (maxRibbonTotalH + nodeGap * Math.max(0, nodes.length - 1))) / 2;

  const rawRibbons = nodes.map((node) => {
    const share = node.value / totalFlow;
    const h = Math.max(10, share * maxRibbonTotalH);
    const sY0 = curSourceY;
    const sY1 = sY0 + h;
    curSourceY = sY1;

    const tY0 = curTargetY;
    const tY1 = tY0 + h;
    curTargetY = tY1 + nodeGap;

    const c1X = ribbonStartX + (rightBarX - ribbonStartX) * 0.44;
    const c2X = ribbonStartX + (rightBarX - ribbonStartX) * 0.56;

    const d = [
      `M ${ribbonStartX} ${sY0.toFixed(1)}`,
      `C ${c1X.toFixed(1)} ${sY0.toFixed(1)}, ${c2X.toFixed(1)} ${tY0.toFixed(1)}, ${rightBarX} ${tY0.toFixed(1)}`,
      `L ${rightBarX} ${tY1.toFixed(1)}`,
      `C ${c2X.toFixed(1)} ${tY1.toFixed(1)}, ${c1X.toFixed(1)} ${sY1.toFixed(1)}, ${ribbonStartX} ${sY1.toFixed(1)}`,
      "Z",
    ].join(" ");

    return {
      ...node,
      sharePct: (node.value / Math.max(cashFlow.monthlyGrossIncome, totalFlow)) * 100,
      d,
      tY0,
      tY1,
      midY: (tY0 + tY1) / 2,
      labelY: (tY0 + tY1) / 2,
      h,
    };
  });

  // Resolve vertical collisions among adjacent right-side labels
  const minLabelStep = 34;
  for (let i = 1; i < rawRibbons.length; i++) {
    const prev = rawRibbons[i - 1];
    const curr = rawRibbons[i];
    if (curr.labelY - prev.labelY < minLabelStep) {
      curr.labelY = prev.labelY + minLabelStep;
    }
  }
  const bottomLimit = H - 14;
  if (rawRibbons.length > 0 && rawRibbons[rawRibbons.length - 1].labelY > bottomLimit) {
    rawRibbons[rawRibbons.length - 1].labelY = bottomLimit;
    for (let i = rawRibbons.length - 2; i >= 0; i--) {
      if (rawRibbons[i + 1].labelY - rawRibbons[i].labelY < minLabelStep) {
        rawRibbons[i].labelY = rawRibbons[i + 1].labelY - minLabelStep;
      }
    }
  }
  const ribbons = rawRibbons;

  const activeNode = hoveredId ? ribbons.find((r) => r.id === hoveredId) : null;

  return (
    <div className="lg-sankey-wrap">
      <div className="lg-chart-plot lg-svg-scroll lg-sankey-plot-desktop">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="lg-sankey-svg"
          role="img"
          aria-label="Monthly cash flow distribution stream"
        >
          <defs>
            <linearGradient id="sankeySourceGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--mint)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--cyan)" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          {/* Left Source Plate */}
          <rect
            x={leftX}
            y={sourceTopY}
            width={leftW}
            height={totalSourceH}
            rx={0}
            fill="url(#sankeySourceGrad)"
            stroke="var(--border-ink, var(--ink))"
            strokeWidth={1.75}
          />
          <rect
            x={leftX + leftW - 6}
            y={sourceTopY}
            width={6}
            height={totalSourceH}
            rx={0}
            fill="var(--mint)"
          />
          <text
            x={leftX + 12}
            y={sourceTopY + totalSourceH / 2 - 10}
            fontFamily="var(--mono)"
            fontSize="10"
            fontWeight="700"
            fill="var(--ink)"
            opacity="0.7"
          >
            GROSS INFLOW
          </text>
          <text
            x={leftX + 12}
            y={sourceTopY + totalSourceH / 2 + 12}
            fontFamily="var(--display)"
            fontSize="18"
            fontWeight="800"
            fill="var(--ink)"
          >
            {formatCurrency(cashFlow.monthlyGrossIncome, 0, currency)}
          </text>
          <text
            x={leftX + 12}
            y={sourceTopY + totalSourceH / 2 + 28}
            fontFamily="var(--mono)"
            fontSize="10"
            fill="var(--ink)"
            opacity="0.65"
          >
            {formatCurrency(cashFlow.monthlyGrossIncome * 12, 0, currency)}/yr
          </text>

          {/* Flow Ribbons + Destination Bars */}
          {ribbons.map((r) => {
            const isHovered = hoveredId === r.id;
            const dimmed = hoveredId !== null && !isHovered;
            return (
              <g
                key={r.id}
                style={{
                  cursor: r.tabTarget && onNavigateTab ? "pointer" : "default",
                  opacity: dimmed ? 0.28 : 1,
                  transition: "opacity 160ms ease",
                }}
                onMouseEnter={() => setHoveredId(r.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => {
                  if (r.tabTarget && onNavigateTab) {
                    playSound.click();
                    onNavigateTab(r.tabTarget);
                  }
                }}
              >
                <path
                  d={r.d}
                  fill={r.tone}
                  fillOpacity={isHovered ? 0.42 : 0.24}
                  stroke={r.tone}
                  strokeOpacity={isHovered ? 0.95 : 0.52}
                  strokeWidth={isHovered ? 1.75 : 1}
                />
                <rect
                  x={rightBarX}
                  y={r.tY0}
                  width={rightBarW}
                  height={r.h}
                  rx={0}
                  fill={r.tone}
                />
                {Math.abs(r.labelY - r.midY) > 1 && (
                  <polyline
                    points={`${rightBarX + rightBarW},${r.midY.toFixed(1)} ${(rightBarX + rightBarW + 8).toFixed(1)},${r.labelY.toFixed(1)} ${(labelStartX - 4).toFixed(1)},${r.labelY.toFixed(1)}`}
                    fill="none"
                    stroke="var(--border-ink, var(--ink))"
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                  />
                )}
                <text
                  x={labelStartX}
                  y={r.labelY - (r.subLabel ? 4 : 2)}
                  fontFamily="var(--body)"
                  fontSize="11.5"
                  fontWeight="700"
                  fill="var(--ink)"
                >
                  {r.label}
                </text>
                <text
                  x={labelStartX}
                  y={r.labelY + 12}
                  fontFamily="var(--mono)"
                  fontSize="11"
                  fontWeight="700"
                  fill="var(--ink)"
                  opacity="0.78"
                >
                  {formatCurrency(r.value, 0, currency)} ({r.sharePct.toFixed(0)}%)
                  {r.subLabel ? ` · ${r.subLabel}` : ""}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Mobile Responsive Broadsheet Cash-Flow Allocation Breakdown */}
      <div className="lg-sankey-mobile-flow" aria-label="Monthly cash flow distribution breakdown">
        <div className="lg-sankey-mobile-summary tabular-nums">
          <span>GROSS MONTHLY INFLOW</span>
          <span>
            {formatCurrency(cashFlow.monthlyGrossIncome, 0, currency)} ({formatCurrency(cashFlow.monthlyGrossIncome * 12, 0, currency)}/yr)
          </span>
        </div>
        {ribbons.map((node) => (
          <div key={`mob-${node.id}`} className="lg-sankey-mobile-row tabular-nums">
            <div className="lg-sankey-mobile-row__top">
              <span className="lg-sankey-mobile-row__name">
                <span className="lg-swatch" style={{ backgroundColor: node.tone }} aria-hidden="true" />
                <span>{node.label}</span>
              </span>
              <span>
                {formatCurrency(node.value, 0, currency)} ({node.sharePct.toFixed(0)}%)
              </span>
            </div>
            <div className="lg-meter-track" aria-hidden="true">
              <div
                className="lg-meter-fill"
                style={{ width: `${Math.max(3, node.sharePct)}%`, backgroundColor: node.tone }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Live Inspector Strip */}
      <div className="lg-chart-scrubber-bar tabular-nums">
        <div className="lg-chart-scrubber-bar__left">
          {activeNode ? (
            <>
              <span
                className="lg-swatch"
                style={{ backgroundColor: activeNode.tone }}
                aria-hidden="true"
              />
              <strong>{activeNode.label}</strong>
              <span className="lg-pill">{activeNode.sharePct.toFixed(1)}% of inflow</span>
              {activeNode.tabTarget && onNavigateTab && (
                <span className="lg-inline-meta">Click ribbon to open sector</span>
              )}
            </>
          ) : (
            <>
              <span className="lg-pill lg-pill-mint">
                Savings rate {cashFlow.savingsRatePct.toFixed(1)}%
              </span>
              <span className="lg-inline-meta">
                Hover any stream to inspect monthly &amp; annualized allocation
              </span>
            </>
          )}
        </div>
        <div className="lg-chart-scrubber-bar__right">
          {activeNode ? (
            <>
              <span>
                Monthly: <strong>{formatCurrency(activeNode.value, 2, currency)}</strong>
              </span>
              <span>
                Annual: <strong>{formatCurrency(activeNode.value * 12, 0, currency)}/yr</strong>
              </span>
            </>
          ) : deficitAmount > 0 ? (
            <span className="is-neg">
              Monthly deficit: <strong>-{formatCurrency(deficitAmount, 0, currency)}</strong>
            </span>
          ) : (
            <span>
              Invested velocity: <strong>{cashFlow.wealthVelocityPct.toFixed(1)}%</strong>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
