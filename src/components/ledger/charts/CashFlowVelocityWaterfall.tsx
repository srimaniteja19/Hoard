"use client";

import React, { useMemo, useState } from "react";
import { CashFlowSummary, FinancialIncomeRow } from "@/lib/ledger/types";
import { formatCurrency, formatSignedCurrency } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { CashFlowSankeyChart } from "./CashFlowSankeyChart";
import { GitMerge, SlidersHorizontal, TrendingUp } from "lucide-react";

type NavTabTarget = "SUBSCRIPTIONS" | "DEBTS" | "INVESTMENTS" | "CASHFLOW" | "DAILY";

interface CashFlowVelocityWaterfallProps {
  cashFlow: CashFlowSummary;
  incomes: FinancialIncomeRow[];
  currency?: string;
  investmentCurrency?: string;
  dailySpendUsd?: number;
  onNavigateTab?: (tab: NavTabTarget) => void;
}

interface BridgeStep {
  id: string;
  label: string;
  shortLabel: string;
  amount: number;
  startVal: number;
  endVal: number;
  kind: "inflow" | "subtotal" | "outflow" | "total";
  tone: string;
}

export const CashFlowVelocityWaterfall: React.FC<CashFlowVelocityWaterfallProps> = ({
  cashFlow,
  currency = "USD",
  investmentCurrency = "INR",
  dailySpendUsd = 0,
  onNavigateTab,
}) => {
  const [mode, setMode] = useState<"STREAM" | "BRIDGE">("STREAM");
  const [hoveredStepId, setHoveredStepId] = useState<string | null>(null);

  const sipUsd = Math.max(0, cashFlow.monthlyRecurringInvestmentsUsd ?? 0);
  const netSurplusAfterDaily = cashFlow.monthlyNetSurplus - dailySpendUsd;

  const bridgeSteps = useMemo<BridgeStep[]>(() => {
    const gross = cashFlow.monthlyGrossIncome;
    const tax = Math.max(0, cashFlow.monthlyTaxWithholding);
    const net = cashFlow.monthlyNetTakeHome;
    const subs = Math.max(0, cashFlow.monthlySubscriptions);
    const debt = Math.max(0, cashFlow.monthlyDebtMinimums);
    const surplus = netSurplusAfterDaily;

    const steps: BridgeStep[] = [
      {
        id: "gross",
        label: "Gross Monthly Inflow",
        shortLabel: "Gross",
        amount: gross,
        startVal: 0,
        endVal: gross,
        kind: "inflow",
        tone: "var(--mint)",
      },
    ];

    let running = gross;

    if (tax > 0) {
      steps.push({
        id: "tax",
        label: "Tax Withholding",
        shortLabel: "-Tax",
        amount: -tax,
        startVal: running,
        endVal: running - tax,
        kind: "outflow",
        tone: "var(--orange)",
      });
      running -= tax;
      steps.push({
        id: "net",
        label: "Net Take-Home Pay",
        shortLabel: "=Net",
        amount: net,
        startVal: 0,
        endVal: net,
        kind: "subtotal",
        tone: "var(--cyan)",
      });
      running = net;
    }

    if (subs > 0) {
      steps.push({
        id: "subs",
        label: "Subscriptions",
        shortLabel: "-Subs",
        amount: -subs,
        startVal: running,
        endVal: running - subs,
        kind: "outflow",
        tone: "var(--violet)",
      });
      running -= subs;
    }

    if (debt > 0) {
      steps.push({
        id: "debt",
        label: "Debt Minimums",
        shortLabel: "-Debt",
        amount: -debt,
        startVal: running,
        endVal: running - debt,
        kind: "outflow",
        tone: "var(--pink)",
      });
      running -= debt;
    }

    if (sipUsd > 0) {
      steps.push({
        id: "sip",
        label: "Wealth SIPs",
        shortLabel: "-SIP",
        amount: -sipUsd,
        startVal: running,
        endVal: running - sipUsd,
        kind: "outflow",
        tone: "var(--cyan)",
      });
      running -= sipUsd;
    }

    if (dailySpendUsd > 0) {
      steps.push({
        id: "daily",
        label: "Daily Spend",
        shortLabel: "-Spend",
        amount: -dailySpendUsd,
        startVal: running,
        endVal: running - dailySpendUsd,
        kind: "outflow",
        tone: "var(--yel)",
      });
    }

    steps.push({
      id: "surplus",
      label: "Free Monthly Surplus",
      shortLabel: "=Surplus",
      amount: surplus,
      startVal: 0,
      endVal: surplus,
      kind: "total",
      tone: surplus >= 0 ? "var(--mint)" : "var(--pink)",
    });

    return steps;
  }, [cashFlow, sipUsd, dailySpendUsd, netSurplusAfterDaily]);

  const { minYVal, maxYVal } = useMemo(() => {
    const vals = bridgeSteps.flatMap((s) => [s.startVal, s.endVal, 0]);
    const min = Math.min(...vals);
    const max = Math.max(...vals, 100);
    return {
      minYVal: min < 0 ? min * 1.15 : 0,
      maxYVal: max * 1.12,
    };
  }, [bridgeSteps]);

  const W = 720;
  const H = 250;
  const pad = { top: 24, right: 20, bottom: 34, left: 60 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const rangeY = Math.max(1, maxYVal - minYVal);
  const toY = (v: number) => pad.top + plotH - ((v - minYVal) / rangeY) * plotH;
  const colSlot = plotW / Math.max(1, bridgeSteps.length);
  const colW = Math.min(62, colSlot * 0.62);

  const activeBridge = hoveredStepId
    ? bridgeSteps.find((s) => s.id === hoveredStepId)
    : bridgeSteps[bridgeSteps.length - 1];

  return (
    <section className="lg-panel lg-chart-panel" aria-label="Cash flow distribution and waterfall">
      <div className="lg-panel-head">
        <div className="lg-panel-title-wrap">
          <TrendingUp size={16} strokeWidth={2} aria-hidden="true" />
          <h3>Cash-Flow Velocity Engine</h3>
        </div>

        <div className="lg-panel-actions">
          <div className="lg-segmented" role="group" aria-label="Cash flow visualization mode">
            <button
              type="button"
              className={`lg-seg-btn ${mode === "STREAM" ? "active" : ""}`}
              onClick={() => {
                playSound.click();
                setMode("STREAM");
              }}
            >
              <GitMerge size={12} aria-hidden="true" />
              Flow Stream
            </button>
            <button
              type="button"
              className={`lg-seg-btn ${mode === "BRIDGE" ? "active" : ""}`}
              onClick={() => {
                playSound.click();
                setMode("BRIDGE");
              }}
            >
              <SlidersHorizontal size={12} aria-hidden="true" />
              Accounting Bridge
            </button>
          </div>
          <span
            className={`lg-pill tabular-nums ${
              netSurplusAfterDaily >= 0 ? "is-pos" : "is-neg"
            }`}
          >
            {formatSignedCurrency(netSurplusAfterDaily, 0, currency)} surplus
          </span>
        </div>
      </div>

      {mode === "STREAM" ? (
        <CashFlowSankeyChart
          cashFlow={cashFlow}
          currency={currency}
          investmentCurrency={investmentCurrency}
          dailySpendUsd={dailySpendUsd}
          onNavigateTab={onNavigateTab}
        />
      ) : (
        <div className="lg-sankey-wrap">
          <div className="lg-chart-plot lg-svg-scroll">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="lg-sankey-svg"
              role="img"
              aria-label="Stepped accounting waterfall bridge"
            >
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const val = minYVal + rangeY * t;
                const y = toY(val);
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
                      {val >= 1000 || val <= -1000
                        ? `${(val / 1000).toFixed(1)}k`
                        : val.toFixed(0)}
                    </text>
                  </g>
                );
              })}

              {/* Zero baseline */}
              <line
                x1={pad.left}
                y1={toY(0)}
                x2={W - pad.right}
                y2={toY(0)}
                stroke="var(--ink)"
                strokeOpacity="0.28"
                strokeWidth="1"
              />

              {/* Connectors & Waterfall Columns */}
              {bridgeSteps.map((step, i) => {
                const cx = pad.left + colSlot * i + colSlot / 2;
                const x = cx - colW / 2;
                const yA = toY(step.startVal);
                const yB = toY(step.endVal);
                const topY = Math.min(yA, yB);
                const barH = Math.max(4, Math.abs(yB - yA));
                const isHovered = hoveredStepId === step.id;

                const nextStep = bridgeSteps[i + 1];
                const nextCx = nextStep ? pad.left + colSlot * (i + 1) + colSlot / 2 : cx;
                const connectorY = toY(step.endVal);

                return (
                  <g
                    key={step.id}
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => setHoveredStepId(step.id)}
                    onMouseLeave={() => setHoveredStepId(null)}
                  >
                    {nextStep && (
                      <line
                        x1={x + colW}
                        y1={connectorY}
                        x2={nextCx - colW / 2}
                        y2={connectorY}
                        stroke="var(--ink)"
                        strokeOpacity="0.3"
                        strokeDasharray="3 3"
                        strokeWidth="1.2"
                      />
                    )}
                    <rect
                      x={x}
                      y={topY}
                      width={colW}
                      height={barH}
                      rx={0}
                      fill={step.tone}
                      fillOpacity={isHovered ? 0.92 : step.kind === "outflow" ? 0.68 : 0.8}
                      stroke="var(--ink)"
                      strokeOpacity={isHovered ? 0.85 : 0.28}
                      strokeWidth={isHovered ? 1.75 : 1}
                    />
                    <text
                      x={cx}
                      y={topY - 6}
                      textAnchor="middle"
                      fontFamily="var(--mono)"
                      fontSize="10"
                      fontWeight="700"
                      fill="var(--ink)"
                    >
                      {formatSignedCurrency(step.amount, 0, currency)}
                    </text>
                    <text
                      x={cx}
                      y={H - 12}
                      textAnchor="middle"
                      fontFamily="var(--mono)"
                      fontSize="10"
                      fontWeight="700"
                      fill="var(--ink)"
                      opacity="0.72"
                    >
                      {step.shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {activeBridge && (
            <div className="lg-chart-scrubber-bar tabular-nums">
              <div className="lg-chart-scrubber-bar__left">
                <span
                  className="lg-swatch"
                  style={{ backgroundColor: activeBridge.tone }}
                  aria-hidden="true"
                />
                <strong>{activeBridge.label}</strong>
                <span className="lg-pill">{activeBridge.kind}</span>
              </div>
              <div className="lg-chart-scrubber-bar__right">
                <span>
                  Step Delta:{" "}
                  <strong>{formatSignedCurrency(activeBridge.amount, 2, currency)}</strong>
                </span>
                <span>
                  Balance After:{" "}
                  <strong>{formatCurrency(activeBridge.endVal, 2, currency)}</strong>
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
