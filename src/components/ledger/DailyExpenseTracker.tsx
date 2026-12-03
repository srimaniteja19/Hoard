"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  FinancialOverviewPayload,
  FinancialDailyExpenseRow,
  DailyExpenseMetrics,
} from "@/lib/ledger/types";
import {
  calculateDailyMetrics,
  calculateExpenseAnalytics,
  formatLocalDate,
  formatLocalTime,
  detectExpenseCategory,
} from "@/lib/ledger/dailyExpenses";
import { playSound } from "@/lib/sound";
import { ExpenseArchiveView } from "./ExpenseArchiveView";
import { ExpenseAnalyticsView } from "./ExpenseAnalyticsView";
import { EditExpenseModal } from "./EditExpenseModal";
import { LogExpenseModal } from "./LogExpenseModal";
import { getExpenseCategoryIcon } from "./ledgerIcons";
import {
  Receipt,
  X,
  TrendingUp,
  ArrowRight,
  CalendarDays,
  BarChart3,
  Edit2,
  Zap,
  AlertCircle,
} from "lucide-react";

interface DailyExpenseTrackerProps {
  overview: FinancialOverviewPayload;
  onRefresh?: (silent?: boolean) => void;
  onExpenseCreated?: (expense: FinancialDailyExpenseRow) => void;
  onExpenseUpdated?: (expense: FinancialDailyExpenseRow) => void;
  onExpenseDeleted?: (id: string) => void;
  isAddExpenseOpen?: boolean;
  onCloseAddExpense?: () => void;
  onOpenAddExpense?: () => void;
}

const QUICK_TAGS: Array<{ key: string; label: string }> = [
  { key: "cafe", label: "Coffee" },
  { key: "dining", label: "Dining" },
  { key: "groceries", label: "Grocery" },
  { key: "shopping", label: "Shopping" },
  { key: "transit", label: "Transit" },
  { key: "entertainment", label: "Fun" },
  { key: "utilities", label: "Bills" },
  { key: "health", label: "Health" },
];

const INCREMENTS = [5, 10, 20, 40, 60, 100];

export const DailyExpenseTracker: React.FC<DailyExpenseTrackerProps> = ({
  overview,
  onRefresh,
  onExpenseCreated,
  onExpenseUpdated,
  onExpenseDeleted,
  isAddExpenseOpen = false,
  onCloseAddExpense,
}) => {
  const [activeView, setActiveView] = useState<"PACING" | "ARCHIVE" | "ANALYTICS">("PACING");
  const [editingExpense, setEditingExpense] = useState<FinancialDailyExpenseRow | null>(null);
  const [isInternalLogOpen, setIsInternalLogOpen] = useState(false);
  const [noticeError, setNoticeError] = useState<string | null>(null);

  const [localExpenses, setLocalExpenses] = useState<FinancialDailyExpenseRow[]>(
    overview.dailyExpenses || []
  );

  useEffect(() => {
    if (overview.dailyExpenses) {
      setLocalExpenses(overview.dailyExpenses);
    }
  }, [overview.dailyExpenses]);

  const metrics: DailyExpenseMetrics = useMemo(() => {
    return calculateDailyMetrics({
      incomes: overview.incomes,
      subscriptions: overview.subscriptions,
      debts: overview.debts,
      investments: overview.investments,
      assets: overview.assets,
      dailyExpenses: localExpenses,
      customFxInrRate: overview.fxSnapshot?.inrPerUsd,
    });
  }, [overview, localExpenses]);

  const analytics = useMemo(() => {
    return calculateExpenseAnalytics(localExpenses);
  }, [localExpenses]);

  const handleExpenseUpdated = (updated: FinancialDailyExpenseRow) => {
    setLocalExpenses((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    onExpenseUpdated?.(updated);
    onRefresh?.(true);
  };

  const handleExpenseCreated = (created: FinancialDailyExpenseRow) => {
    setLocalExpenses((prev) => [created, ...prev]);
    onExpenseCreated?.(created);
    onRefresh?.(true);
  };

  const [amountInput, setAmountInput] = useState<string>("");
  const [noteInput, setNoteInput] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddIncrement = (inc: number) => {
    playSound.pop();
    const current = parseFloat(amountInput) || 0;
    const next = Math.max(0, current + inc);
    setAmountInput(next.toString());
  };

  const handleSelectTag = (tag: (typeof QUICK_TAGS)[0]) => {
    playSound.pop();
    if (selectedCategory === tag.key) {
      setSelectedCategory(null);
    } else {
      setSelectedCategory(tag.key);
      if (!noteInput.trim()) {
        setNoteInput(tag.label);
      }
    }
  };

  const handleLogExpense = async () => {
    const amt = parseFloat(amountInput);
    const note = noteInput.trim() || "Expense";

    if (isNaN(amt) || amt <= 0) {
      setNoticeError("Enter an amount greater than 0 before logging.");
      return;
    }

    setNoticeError(null);
    playSound.fileIt();
    setIsSubmitting(true);

    const tempId = `temp-${Date.now()}`;
    const todayStr = formatLocalDate();
    const nowTimeStr = formatLocalTime();

    const detected = detectExpenseCategory(note, selectedCategory);
    const finalCategory = selectedCategory || detected.key;

    const tempItem: FinancialDailyExpenseRow = {
      id: tempId,
      userId: "local",
      amount: amt,
      currency: "USD",
      note,
      category: finalCategory,
      date: todayStr,
      time: nowTimeStr,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    setLocalExpenses((prev) => [tempItem, ...prev]);
    setAmountInput("");
    setNoteInput("");
    setSelectedCategory(null);

    try {
      const res = await fetch("/api/financial/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amt,
          note,
          category: finalCategory,
          date: todayStr,
          time: nowTimeStr,
          currency: "USD",
        }),
      });

      if (res.ok) {
        const saved: FinancialDailyExpenseRow = await res.json();
        setLocalExpenses((prev) => prev.map((item) => (item.id === tempId ? saved : item)));
        onExpenseCreated?.(saved);
        onRefresh?.(true);
      } else {
        setLocalExpenses((prev) => prev.filter((item) => item.id !== tempId));
        setNoticeError("Failed to save expense. Please try again.");
      }
    } catch {
      setLocalExpenses((prev) => prev.filter((item) => item.id !== tempId));
      setNoticeError("Network error while recording expense.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    playSound.bury();
    setNoticeError(null);
    const previous = [...localExpenses];
    setLocalExpenses((prev) => prev.filter((e) => e.id !== id));

    try {
      const res = await fetch(`/api/financial/expenses?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        onExpenseDeleted?.(id);
        onRefresh?.(true);
      } else {
        setLocalExpenses(previous);
        setNoticeError("Could not delete expense; entry restored.");
      }
    } catch {
      setLocalExpenses(previous);
      setNoticeError("Network error while deleting expense.");
    }
  };

  const maxBarVal = useMemo(() => {
    let max = metrics.baseDailyAllowance * 1.5;
    for (const d of metrics.monthDailyBreakdown) {
      if (d.spent > max) max = d.spent;
    }
    return Math.max(max, 40);
  }, [metrics]);

  const threshHeightPct = useMemo(() => {
    return Math.min(95, Math.max(10, (metrics.baseDailyAllowance / maxBarVal) * 100));
  }, [metrics.baseDailyAllowance, maxBarVal]);

  const maxBenchVal = useMemo(() => {
    return (
      Math.max(
        metrics.benchmarks.last7DaysDailyAvg,
        metrics.benchmarks.prior7DaysDailyAvg,
        metrics.benchmarks.monthToDateDailyAvg,
        metrics.baseDailyAllowance,
        1
      ) * 1.15
    );
  }, [metrics]);

  const leftInPool = Math.max(0, metrics.discretionaryPool - metrics.totalSpentThisMonth);

  const tomorrowGain = useMemo(() => {
    return Math.round(metrics.tomorrowIfZeroSpend - metrics.baseDailyAllowance);
  }, [metrics.tomorrowIfZeroSpend, metrics.baseDailyAllowance]);

  const pctSpentToday = useMemo(() => {
    if (metrics.baseDailyAllowance <= 0) return 0;
    return Math.min(100, Math.round((metrics.spentToday / metrics.baseDailyAllowance) * 100));
  }, [metrics.spentToday, metrics.baseDailyAllowance]);

  return (
    <div className="dues-wrap">
      {/* ── SUB-VIEW BAR ── */}
      <div className="dues-subnav-deck">
        <div className="dues-subnav-tabs" role="tablist" aria-label="Daily expense views">
          <button
            type="button"
            role="tab"
            aria-selected={activeView === "PACING"}
            onClick={() => {
              playSound.click();
              setActiveView("PACING");
            }}
            className={`dues-subnav-tab ${activeView === "PACING" ? "active" : ""}`}
          >
            <Zap size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>Today&apos;s Pacing</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === "ARCHIVE"}
            onClick={() => {
              playSound.click();
              setActiveView("ARCHIVE");
            }}
            className={`dues-subnav-tab ${activeView === "ARCHIVE" ? "active" : ""}`}
          >
            <CalendarDays size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>Expense Log</span>
            <span className="dues-subnav-count">{localExpenses.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === "ANALYTICS"}
            onClick={() => {
              playSound.click();
              setActiveView("ANALYTICS");
            }}
            className={`dues-subnav-tab ${activeView === "ANALYTICS" ? "active" : ""}`}
          >
            <BarChart3 size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>Spend Analytics</span>
          </button>
        </div>

        <div className="dues-subnav-live-ticker">
          <button
            type="button"
            onClick={() => {
              playSound.click();
              setActiveView("ANALYTICS");
            }}
            className="dues-ticker-item"
          >
            Today <b>${analytics.today.total.toFixed(0)}</b>
          </button>
          <span className="dues-ticker-sep">·</span>
          <button
            type="button"
            onClick={() => {
              playSound.click();
              setActiveView("ANALYTICS");
            }}
            className="dues-ticker-item"
          >
            Week <b>${analytics.thisWeek.total.toFixed(0)}</b>
          </button>
          <span className="dues-ticker-sep">·</span>
          <button
            type="button"
            onClick={() => {
              playSound.click();
              setActiveView("ANALYTICS");
            }}
            className="dues-ticker-item"
          >
            Month <b>${analytics.thisMonth.total.toFixed(0)}</b>
          </button>
          <span className="dues-ticker-sep">·</span>
          <button
            type="button"
            onClick={() => {
              playSound.click();
              setActiveView("ANALYTICS");
            }}
            className="dues-ticker-item"
          >
            Year <b>${analytics.thisYear.total.toFixed(0)}</b>
          </button>
        </div>
      </div>

      {noticeError && (
        <div className="lg-inline-alert is-error" role="alert">
          <div className="lg-inline-alert__msg">
            <AlertCircle size={15} aria-hidden="true" />
            <span>{noticeError}</span>
          </div>
          <button
            type="button"
            className="lg-icon-btn"
            onClick={() => setNoticeError(null)}
            aria-label="Dismiss notice"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── CONDITIONAL SUB-VIEWS ── */}
      {activeView === "PACING" && (
        <>
          {/* ── 1. HERO PACING CARD ── */}
          <div className="dues-hero-box">
            <div className="dues-hero-topline">
              <h3 className="dues-hero-heading">Safe to Spend Today</h3>
              <span className="dues-hero-day-stat">
                Day {metrics.currentDay} of {metrics.daysInMonth} · {metrics.daysRemaining} days remaining
              </span>
            </div>

            <div className="dues-hero-body">
              <div className="dues-hero-main">
                <div className="dues-hero-amount">
                  <span className="dues-hero-curr">$</span>
                  <span className="dues-hero-num">{Math.abs(metrics.safeToSpendToday).toFixed(0)}</span>
                </div>

                <div className="dues-hero-sub">
                  <div className="dues-hero-sub-line1">
                    ${metrics.spentToday.toFixed(0)} spent of ${metrics.baseDailyAllowance.toFixed(0)} today
                  </div>
                  <div className="dues-hero-sub-line2">
                    {metrics.isOverBudgetToday
                      ? "Over today's allowance — excess reduces tomorrow's daily target."
                      : "Unspent allowance today rolls into tomorrow's remaining days."}
                  </div>
                </div>
              </div>

              <div className="dues-hero-meter-wrap">
                <div className="dues-hero-meter-card">
                  <div className="dues-hero-meter-head">
                    <span className="dues-hero-meter-lbl">Today&apos;s pacing</span>
                    <span className={`dues-hero-meter-badge ${metrics.isOverBudgetToday ? "over" : "safe"}`}>
                      {metrics.isOverBudgetToday ? "Over budget" : `${100 - pctSpentToday}% left`}
                    </span>
                  </div>

                  <div className="dues-hero-progress-track">
                    <div
                      className={`dues-hero-progress-fill ${metrics.isOverBudgetToday ? "over" : "safe"}`}
                      style={{ width: `${pctSpentToday}%` }}
                    />
                  </div>

                  <div className="dues-hero-meter-stats">
                    <div className="dues-meter-stat">
                      <span className="dues-meter-stat-val">${metrics.spentToday.toFixed(0)}</span>
                      <span className="dues-meter-stat-lbl">Spent</span>
                    </div>
                    <div className="dues-meter-stat-div" />
                    <div className="dues-meter-stat">
                      <span className="dues-meter-stat-val">${metrics.baseDailyAllowance.toFixed(0)}</span>
                      <span className="dues-meter-stat-lbl">Allowance</span>
                    </div>
                    <div className="dues-meter-stat-div" />
                    <div className="dues-meter-stat">
                      <span className="dues-meter-stat-val">{metrics.daysRemaining}d</span>
                      <span className="dues-meter-stat-lbl">Cycle left</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="dues-hero-arithmetic">
              <div className="dues-arith-col">
                <div className="dues-arith-val">${Math.round(metrics.availablePool).toLocaleString()}</div>
                <div className="dues-arith-lbl">Available pool</div>
              </div>

              <div className="dues-arith-op">−</div>

              <div className="dues-arith-col">
                <div className="dues-arith-val">${Math.round(metrics.committedTotal).toLocaleString()}</div>
                <div className="dues-arith-lbl">Committed bills</div>
              </div>

              <div className="dues-arith-op">−</div>

              <div className="dues-arith-col">
                <div className="dues-arith-val">${Math.round(metrics.spentEarlierInMonth).toLocaleString()}</div>
                <div className="dues-arith-lbl">Spent earlier</div>
              </div>

              <div className="dues-arith-op">÷</div>

              <div className="dues-arith-col">
                <div className="dues-arith-val">{metrics.daysRemaining}</div>
                <div className="dues-arith-lbl">Days remaining</div>
              </div>

              <div className="dues-arith-op">=</div>

              <div className="dues-arith-col highlight">
                <div className="dues-arith-val">${metrics.baseDailyAllowance.toFixed(0)}</div>
                <div className="dues-arith-lbl">Daily allowance</div>
              </div>
            </div>
          </div>

          {/* ── 2. CONSEQUENCES 2-CARD ROW ── */}
          <div className="dues-conseq-box">
            <div className="dues-conseq-col safe">
              <div className="dues-conseq-head">
                <div className="dues-conseq-icon-wrap safe">
                  <TrendingUp size={15} strokeWidth={2.2} aria-hidden="true" />
                </div>
                <span className="dues-conseq-kicker">If you spend $0 more today</span>
                <span className="dues-conseq-pill safe">
                  +{tomorrowGain > 0 ? `$${tomorrowGain}` : "$0"}/day
                </span>
              </div>

              <div className="dues-conseq-num safe">${metrics.tomorrowIfZeroSpend.toFixed(0)}</div>
              <div className="dues-conseq-lbl">Tomorrow&apos;s daily allowance</div>
            </div>

            <div className="dues-conseq-col neutral">
              <div className="dues-conseq-head">
                <div className="dues-conseq-icon-wrap neutral">
                  <ArrowRight size={15} strokeWidth={2.2} aria-hidden="true" />
                </div>
                <span className="dues-conseq-kicker">If you spend all of today&apos;s allowance</span>
                <span className="dues-conseq-pill neutral">
                  {metrics.isOverBudgetToday ? "Budget cut" : "Baseline hold"}
                </span>
              </div>

              <div className="dues-conseq-num max">${metrics.tomorrowIfFullSpend.toFixed(0)}</div>
              <div className="dues-conseq-lbl">Tomorrow&apos;s daily allowance</div>
            </div>
          </div>

          {/* ── 3. SPEED LOGGER ── */}
          <div className="dues-log-box">
            <div className="dues-log-row">
              <div className="dues-log-amount-wrap">
                <span className="dues-log-curr">$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleLogExpense()}
                  placeholder="0"
                  aria-label="Expense amount"
                  className="dues-log-input-num"
                />
              </div>

              <div className="dues-log-divider" />

              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleLogExpense()}
                placeholder="What for? (optional)"
                aria-label="Expense note"
                className="dues-log-input-text"
              />

              <button
                type="button"
                onClick={handleLogExpense}
                disabled={isSubmitting || !amountInput || parseFloat(amountInput) <= 0}
                className="dues-log-btn"
              >
                {isSubmitting ? "Logging…" : "Log expense"}
              </button>
            </div>

            <div className="dues-log-controls">
              <div className="dues-log-increments-group">
                <span className="dues-log-group-label">Quick add:</span>
                {INCREMENTS.map((inc) => (
                  <button
                    key={inc}
                    type="button"
                    onClick={() => handleAddIncrement(inc)}
                    className="dues-log-chip"
                  >
                    +${inc}
                  </button>
                ))}
              </div>

              <div className="dues-log-tags-group">
                <span className="dues-log-group-label">Category:</span>
                {QUICK_TAGS.map((tag) => {
                  const isSelected = selectedCategory === tag.key;
                  const TagIcon = getExpenseCategoryIcon(tag.key);
                  return (
                    <button
                      key={tag.key}
                      type="button"
                      data-cat={tag.key}
                      onClick={() => handleSelectTag(tag)}
                      className={`dues-log-tag-chip ${isSelected ? "active" : ""}`}
                      title={`Tag as ${tag.label}`}
                    >
                      <TagIcon size={12} strokeWidth={2.2} aria-hidden="true" />
                      <span>{tag.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── 4. TODAY FEED ── */}
          <div className="dues-today-section">
            <div className="dues-today-header">
              <h3 className="dues-today-title">Today</h3>
              <div className="dues-today-line" />
              <div className="dues-today-meta">
                <span>
                  {metrics.todayExpenses.length} {metrics.todayExpenses.length === 1 ? "entry" : "entries"}
                </span>
                <span className="dues-today-meta-dot">·</span>
                <span className="dues-today-meta-spent">${metrics.spentToday.toFixed(0)} spent</span>
              </div>
            </div>

            <div className="dues-today-list">
              {metrics.todayExpenses.length === 0 ? (
                <div className="dues-today-empty">
                  <Receipt size={16} strokeWidth={2} aria-hidden="true" />
                  <span>0 entries logged today. What you don&apos;t spend moves forward.</span>
                </div>
              ) : (
                metrics.todayExpenses.map((exp) => {
                  const cat = detectExpenseCategory(exp.note, exp.category);
                  const IconComp = getExpenseCategoryIcon(cat.key);
                  return (
                    <div key={exp.id} className="dues-today-row">
                      <div className="dues-today-left">
                        <div className="dues-today-icon-badge" data-cat={cat.key} title={cat.name}>
                          <IconComp size={15} strokeWidth={2.2} aria-hidden="true" />
                        </div>

                        <div className="dues-today-info">
                          <span className="dues-today-note">{exp.note}</span>
                          <span className="dues-today-sep">·</span>
                          <span className="dues-today-cat-tag">{cat.name}</span>
                          <span className="dues-today-sep">·</span>
                          <span className="dues-today-time">{exp.time || "Today"}</span>
                        </div>
                      </div>

                      <div className="dues-today-right">
                        <span className="dues-today-amt">${Number(exp.amount).toFixed(0)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            playSound.click();
                            setEditingExpense(exp);
                          }}
                          className="dues-today-edit"
                          title="Edit entry"
                          aria-label="Edit entry"
                        >
                          <Edit2 size={13} strokeWidth={2.2} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(exp.id)}
                          className="dues-today-del"
                          title="Delete entry"
                          aria-label="Delete entry"
                        >
                          <X size={13} strokeWidth={2.4} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ── 5. THE MONTH, DAY BY DAY ── */}
          <div className="dues-month-box">
            <div className="dues-month-head">
              <h3 className="dues-month-title">Month, Day by Day</h3>
              <div className="dues-month-meta">
                ${metrics.totalSpentThisMonth.toFixed(0)} spent · ${leftInPool.toFixed(0)} left
              </div>
            </div>

            <div className="dues-month-body">
              <div className="dues-month-thresh-line" style={{ bottom: `${threshHeightPct}%` }}>
                <div className="dues-month-thresh-pill">${metrics.baseDailyAllowance.toFixed(0)} / day</div>
              </div>

              <div className="dues-month-bars">
                {metrics.monthDailyBreakdown.map((d) => {
                  const heightPct = Math.min(100, Math.max(3, (d.spent / maxBarVal) * 100));
                  return (
                    <div
                      key={d.date}
                      className={`dues-mbar-col ${d.isToday ? "today" : ""}`}
                      title={`Day ${d.dayOfMonth}: $${d.spent.toFixed(0)}`}
                    >
                      <div
                        className={`dues-mbar-fill ${
                          d.isFuture ? "future" : d.isOverBudget ? "over" : "under"
                        }`}
                        style={{
                          height: d.isFuture ? "90%" : `${heightPct}%`,
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="dues-month-ticks">
                <span>1</span>
                <span>10</span>
                <span>20</span>
                <span>{metrics.daysInMonth}</span>
              </div>
            </div>

            <div className="dues-month-legend">
              <div className="dues-legend-item">
                <span className="dues-legend-swatch under" />
                <span>Under allowance</span>
              </div>
              <div className="dues-legend-item">
                <span className="dues-legend-swatch over" />
                <span>Over allowance</span>
              </div>
              <div className="dues-legend-item">
                <span className="dues-legend-swatch future" />
                <span>Upcoming</span>
              </div>
            </div>
          </div>

          {/* ── 6. COMPARED ONLY WITH YOUR OWN PAST ── */}
          <div className="dues-comp-box">
            <div className="dues-comp-header">
              <h3 className="dues-comp-title">Compared Only With Your Own Past</h3>
              <span className="dues-comp-badge">Self baseline</span>
            </div>

            <div className="dues-comp-body">
              <div className="dues-comp-row">
                <div className="dues-comp-label">Last 7 days</div>
                <div className="dues-comp-track">
                  <div
                    className="dues-comp-bar"
                    style={{
                      width: `${Math.min(100, (metrics.benchmarks.last7DaysDailyAvg / maxBenchVal) * 100)}%`,
                    }}
                  />
                </div>
                <div className="dues-comp-val">${metrics.benchmarks.last7DaysDailyAvg.toFixed(0)}/day</div>
              </div>

              <div className="dues-comp-row">
                <div className="dues-comp-label">The 7 before</div>
                <div className="dues-comp-track">
                  <div
                    className="dues-comp-bar"
                    style={{
                      width: `${Math.min(100, (metrics.benchmarks.prior7DaysDailyAvg / maxBenchVal) * 100)}%`,
                    }}
                  />
                </div>
                <div className="dues-comp-val">${metrics.benchmarks.prior7DaysDailyAvg.toFixed(0)}/day</div>
              </div>

              <div className="dues-comp-row">
                <div className="dues-comp-label">This month so far</div>
                <div className="dues-comp-track">
                  <div
                    className="dues-comp-bar"
                    style={{
                      width: `${Math.min(100, (metrics.benchmarks.monthToDateDailyAvg / maxBenchVal) * 100)}%`,
                    }}
                  />
                </div>
                <div className="dues-comp-val">${metrics.benchmarks.monthToDateDailyAvg.toFixed(0)}/day</div>
              </div>

              <div className="dues-comp-row">
                <div className="dues-comp-label">Today&apos;s allowance</div>
                <div className="dues-comp-track">
                  <div
                    className="dues-comp-bar"
                    style={{
                      width: `${Math.min(100, (metrics.baseDailyAllowance / maxBenchVal) * 100)}%`,
                    }}
                  />
                </div>
                <div className="dues-comp-val">${metrics.baseDailyAllowance.toFixed(0)}/day</div>
              </div>
            </div>
          </div>
        </>
      )}

      {activeView === "ARCHIVE" && (
        <ExpenseArchiveView
          expenses={localExpenses}
          onExpenseCreated={handleExpenseCreated}
          onExpenseUpdated={handleExpenseUpdated}
          onExpenseDeleted={handleDeleteExpense}
          isAddExpenseOpen={isAddExpenseOpen || isInternalLogOpen}
          onCloseAddExpense={() => {
            setIsInternalLogOpen(false);
            onCloseAddExpense?.();
          }}
        />
      )}

      {activeView === "ANALYTICS" && (
        <ExpenseAnalyticsView expenses={localExpenses} dailyMetrics={metrics} />
      )}

      {editingExpense && (
        <EditExpenseModal
          expense={editingExpense}
          isOpen={Boolean(editingExpense)}
          onClose={() => setEditingExpense(null)}
          onSave={(updated) => {
            handleExpenseUpdated(updated);
            setEditingExpense(null);
          }}
        />
      )}

      <LogExpenseModal
        isOpen={activeView !== "ARCHIVE" && (isAddExpenseOpen || isInternalLogOpen)}
        onClose={() => {
          setIsInternalLogOpen(false);
          onCloseAddExpense?.();
        }}
        onExpenseCreated={(newExp) => {
          handleExpenseCreated(newExp);
          setIsInternalLogOpen(false);
          onCloseAddExpense?.();
        }}
      />
    </div>
  );
};
