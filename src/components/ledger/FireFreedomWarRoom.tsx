"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  FireParameters,
  calculateFireMetrics,
  simulateFireDelta,
} from "@/lib/ledger/fireCalculator";
import { formatCurrency, getCurrencySymbol } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import {
  AlertTriangle,
  Check,
  Flame,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { useModalDialog } from "./useModalDialog";

interface FireFreedomWarRoomProps {
  isOpen: boolean;
  onClose: () => void;
  currentNetWorth: number;
  monthlyExpenses: number;
  loggedMonthlyLivingSpend?: number;
  monthlySurplus: number;
  currency?: string;
  inrRate?: number;
}

const LIVING_EXPENSES_STORAGE_KEY = "hoard_fire_monthly_living_expenses";

export const FireFreedomWarRoom: React.FC<FireFreedomWarRoomProps> = ({
  isOpen,
  onClose,
  currentNetWorth,
  monthlyExpenses,
  loggedMonthlyLivingSpend = 0,
  monthlySurplus,
  currency = "USD",
  inrRate = 86.85,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [livingExpenses, setLivingExpenses] = useState<number>(0);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(LIVING_EXPENSES_STORAGE_KEY);
      if (stored) setLivingExpenses(Math.max(0, parseFloat(stored) || 0));
    } catch {
      // ignore
    }
  }, []);

  const updateLivingExpenses = (value: number) => {
    const clean = Math.max(0, Number.isFinite(value) ? value : 0);
    setLivingExpenses(clean);
    try {
      localStorage.setItem(LIVING_EXPENSES_STORAGE_KEY, String(clean));
    } catch {
      // ignore
    }
  };

  const initialAnnualExpenses = Math.max(12000, (monthlyExpenses + livingExpenses) * 12);
  const initialContribution = Math.max(500, monthlySurplus);

  const [currentAge, setCurrentAge] = useState<number>(28);
  const [contributionBoost, setContributionBoost] = useState<number>(0);
  const [expenseCull, setExpenseCull] = useState<number>(0);
  const [cagrPct, setCagrPct] = useState<number>(10.0);
  const [swrPct, setSwrPct] = useState<number>(4.0);

  const baselineParams: FireParameters = useMemo(
    () => ({
      currentNetWorth,
      annualExpenses: initialAnnualExpenses,
      monthlyContribution: initialContribution,
      expectedCagrPct: 10.0,
      safeWithdrawalRatePct: 4.0,
      currentAge,
    }),
    [currentNetWorth, initialAnnualExpenses, initialContribution, currentAge]
  );

  const activeParams: FireParameters = useMemo(
    () => ({
      currentNetWorth,
      annualExpenses: Math.max(6000, initialAnnualExpenses - expenseCull * 12),
      monthlyContribution: Math.max(0, initialContribution + contributionBoost),
      expectedCagrPct: cagrPct,
      safeWithdrawalRatePct: swrPct,
      currentAge,
    }),
    [
      currentNetWorth,
      initialAnnualExpenses,
      expenseCull,
      initialContribution,
      contributionBoost,
      cagrPct,
      swrPct,
      currentAge,
    ]
  );

  const metrics = useMemo(() => calculateFireMetrics(activeParams), [activeParams]);
  const delta = useMemo(
    () => simulateFireDelta(baselineParams, activeParams),
    [baselineParams, activeParams]
  );

  if (!isOpen) return null;

  const handleReset = () => {
    playSound.click();
    setContributionBoost(0);
    setExpenseCull(0);
    setCagrPct(10.0);
    setSwrPct(4.0);
  };

  const currSym = getCurrencySymbol(currency);

  return (
    <div className="ledger-modal-overlay" onClick={onClose}>
      <div
        className="ledger-modal-box ledger-modal-box-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ledger-modal-header">
          <div className="ledger-modal-title-group">
            <Flame size={17} strokeWidth={2} style={{ color: "var(--orange)" }} aria-hidden="true" />
            <h2 id={titleId} className="ledger-modal-title">
              Financial Independence Projection
            </h2>
          </div>

          <div className="lg-panel-actions">
            <button
              type="button"
              className="btn-ledger btn-ledger-secondary btn-ledger-xs"
              onClick={handleReset}
            >
              <RotateCcw size={12} strokeWidth={2} aria-hidden="true" />
              Reset
            </button>
            <button
              type="button"
              className="ledger-modal-close-btn"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="ledger-modal-body lg-stack-lg">
          {/* Hero Horizon Banner */}
          <div className="lg-modal-hero-card">
            <div>
              <div className="lg-modal-hero-sub">
                <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
                Projected Crossover Horizon
              </div>
              <div className="lg-modal-hero-val tabular-nums">
                {metrics.projectedFireYear} · Age {metrics.projectedFireAge}
              </div>
              <div className="lg-modal-hero-meta tabular-nums">
                Target nest egg: <strong>{formatCurrency(metrics.targetFireNumber, 0, currency)}</strong>{" "}
                ({formatCurrency(metrics.monthlyPassiveIncomeAtFire, 0, currency)}/mo at{" "}
                {swrPct.toFixed(1)}% SWR)
              </div>
            </div>

            <div className={`lg-modal-delta-pill ${delta.yearsReclaimed > 0 ? "is-pos" : ""}`}>
              <span className="lg-modal-delta-label">Time delta</span>
              <strong className="lg-modal-delta-val tabular-nums">
                {delta.yearsReclaimed > 0
                  ? `+${delta.yearsReclaimed} yrs saved`
                  : delta.yearsReclaimed < 0
                    ? `${delta.yearsReclaimed} yrs`
                    : "Baseline"}
              </strong>
              <span className="lg-modal-delta-sub">
                {delta.yearsReclaimed > 0
                  ? "Earlier than status quo"
                  : "Adjust levers below"}
              </span>
            </div>
          </div>

          {/* Progress Track */}
          <div className="lg-panel lg-panel-compact">
            <div className="lg-panel-header">
              <span className="lg-panel-title tabular-nums">
                Progress Toward Target: {metrics.currentProgressPct}%
              </span>
              <span className="lg-panel-badge tabular-nums">
                {formatCurrency(currentNetWorth, 0, currency)} /{" "}
                {formatCurrency(metrics.targetFireNumber, 0, currency)}
              </span>
            </div>
            <div className="inv-bar-track lg-bar-track-tall" aria-hidden="true">
              <div
                className="inv-bar-fill"
                style={{
                  width: `${Math.max(2, Math.min(100, metrics.currentProgressPct))}%`,
                  backgroundColor: "var(--orange)",
                }}
              />
            </div>
          </div>

          {/* Living Expenses Input */}
          <div className="lg-panel lg-panel-compact">
            <div className="ledger-field">
              <label htmlFor="fire-living-expenses">
                Monthly Core Living Expenses (rent, food, utilities, transport)
              </label>
              <div className="lg-inline-input-row">
                <div className="ledger-input-amount-wrapper lg-input-narrow">
                  <span className="ledger-input-prefix">{currSym}</span>
                  <input
                    id="fire-living-expenses"
                    type="number"
                    min="0"
                    step="50"
                    value={livingExpenses || ""}
                    placeholder="0"
                    onChange={(e) => updateLivingExpenses(Number(e.target.value))}
                    className="ledger-input-number tabular-nums"
                  />
                </div>
                <span className="lg-inline-meta">/ month added to fixed obligations</span>
                {livingExpenses === 0 && loggedMonthlyLivingSpend > 0 && (
                  <button
                    type="button"
                    className="btn-ledger btn-ledger-secondary btn-ledger-xs tabular-nums"
                    onClick={() => {
                      playSound.click();
                      updateLivingExpenses(Math.round(loggedMonthlyLivingSpend));
                    }}
                  >
                    Use tracked spend ({formatCurrency(loggedMonthlyLivingSpend, 0, currency)}/mo)
                  </button>
                )}
              </div>
              {livingExpenses <= 0 && (
                <div className="lg-inline-banner lg-inline-banner-warn">
                  <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
                  <span>
                    Without core living expenses, this target only reflects subscriptions and debt minimums.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Scenario Levers */}
          <section className="lg-panel">
            <div className="lg-panel-header">
              <div className="lg-panel-title-wrap">
                <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" />
                <h3 className="lg-panel-title">Scenario Levers</h3>
              </div>
              <span className="lg-panel-badge">Interactive model</span>
            </div>

            <div className="inv-sim-controls lg-grid-2">
              <div className="inv-sim-field">
                <div className="inv-sim-field-head">
                  <label htmlFor="fire-boost">Monthly Contribution Boost</label>
                  <span className="tabular-nums" style={{ color: "var(--mint)" }}>
                    +{formatCurrency(contributionBoost, 0, currency)}/mo
                  </span>
                </div>
                <input
                  id="fire-boost"
                  type="range"
                  min={0}
                  max={3000}
                  step={100}
                  value={contributionBoost}
                  onChange={(e) => setContributionBoost(Number(e.target.value))}
                  className="lg-range"
                />
                <div className="lg-range-meta tabular-nums">
                  <span>+$0</span>
                  <span>+₹{Math.round(contributionBoost * inrRate).toLocaleString()} INR</span>
                  <span>+$3,000</span>
                </div>
              </div>

              <div className="inv-sim-field">
                <div className="inv-sim-field-head">
                  <label htmlFor="fire-cull">Monthly Expense Reduction</label>
                  <span className="tabular-nums" style={{ color: "var(--pink)" }}>
                    -{formatCurrency(expenseCull, 0, currency)}/mo
                  </span>
                </div>
                <input
                  id="fire-cull"
                  type="range"
                  min={0}
                  max={600}
                  step={25}
                  value={expenseCull}
                  onChange={(e) => setExpenseCull(Number(e.target.value))}
                  className="lg-range"
                />
                <div className="lg-range-meta tabular-nums">
                  <span>-$0</span>
                  <span>Lowers target by {formatCurrency(expenseCull * 12 * 25, 0, currency)}</span>
                  <span>-$600</span>
                </div>
              </div>

              <div className="inv-sim-field">
                <div className="inv-sim-field-head">
                  <label htmlFor="fire-cagr">Portfolio Annual Return (CAGR)</label>
                  <span className="tabular-nums">{cagrPct.toFixed(1)}%</span>
                </div>
                <input
                  id="fire-cagr"
                  type="range"
                  min={6}
                  max={16}
                  step={0.5}
                  value={cagrPct}
                  onChange={(e) => setCagrPct(Number(e.target.value))}
                  className="lg-range"
                />
                <div className="lg-range-meta">
                  <span>6% Conservative</span>
                  <span>10% Index Baseline</span>
                  <span>16% High Growth</span>
                </div>
              </div>

              <div className="inv-sim-field">
                <div className="inv-sim-field-head">
                  <label htmlFor="fire-age">Current Age</label>
                  <span className="tabular-nums">Age {currentAge}</span>
                </div>
                <input
                  id="fire-age"
                  type="range"
                  min={18}
                  max={65}
                  step={1}
                  value={currentAge}
                  onChange={(e) => setCurrentAge(Number(e.target.value))}
                  className="lg-range"
                />
                <div className="lg-range-meta">
                  <span>18</span>
                  <span>Age {currentAge}</span>
                  <span>65</span>
                </div>
              </div>
            </div>

            <div className="lg-swr-row">
              <span className="lg-swr-label">Safe Withdrawal Rate:</span>
              <div className="lg-filter-pills">
                {[
                  { label: "Standard (4.0%)", val: 4.0 },
                  { label: "Conservative (3.3%)", val: 3.3 },
                  { label: "Flexible (5.0%)", val: 5.0 },
                ].map((rule) => (
                  <button
                    key={rule.val}
                    type="button"
                    className={`lg-filter-pill ${swrPct === rule.val ? "active" : ""}`}
                    onClick={() => {
                      playSound.click();
                      setSwrPct(rule.val);
                    }}
                  >
                    {rule.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Milestones */}
          <section className="lg-panel">
            <div className="lg-panel-header">
              <div className="lg-panel-title-wrap">
                <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
                <h3 className="lg-panel-title">Independence Milestones</h3>
              </div>
            </div>

            <div className="lg-stats-grid lg-stats-grid-4">
              {metrics.milestones.map((m, idx) => (
                <div
                  key={idx}
                  className={`lg-stat-card ${m.achieved ? "is-achieved" : ""}`}
                >
                  <div className="lg-stat-head">
                    <span className="lg-stat-label">{m.label}</span>
                    {m.achieved && (
                      <Check size={14} strokeWidth={2.5} style={{ color: "var(--mint)" }} aria-hidden="true" />
                    )}
                  </div>
                  <div className="lg-stat-value tabular-nums">
                    {formatCurrency(m.targetAmount, 0, currency)}
                  </div>
                  <div className="lg-stat-sub tabular-nums">
                    {m.achieved
                      ? "Achieved"
                      : m.yearAtMilestone
                        ? `${m.yearAtMilestone} (Age ${m.ageAtMilestone})`
                        : "Pending"}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="ledger-modal-footer">
          <div className="lg-inline-meta tabular-nums">
            Deploying <strong>+{formatCurrency(activeParams.monthlyContribution, 0, currency)}/mo</strong> at{" "}
            <strong>{cagrPct.toFixed(1)}%</strong> CAGR
          </div>
          <button type="button" className="btn-ledger btn-ledger-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
