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
    <div className="lg-book-root">
      {/* ── FLUSH SUB-VIEW COMMAND BAR ── */}
      <div className="lg-subbar">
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
        <div className="ledger-alert-banner is-error" role="alert">
          <div className="ledger-alert-banner__left">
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
          {/* ── 1. 3-CELL HARD-RULED DAILY HERO BAND ── */}
          <section className="lg-hero-band" aria-label="Daily allowance and tomorrow impact">
            <div
              className={`lg-hero-cell ${
                metrics.isOverBudgetToday ? "lg-hero-plate--alert" : "lg-hero-plate--orange"
              }`}
            >
              <span className="lg-cell-label">
                Safe to Spend Today · Day {metrics.currentDay}/{metrics.daysInMonth}
              </span>
              <div className="lg-hero-num tabular-nums">
                {metrics.isOverBudgetToday ? "−" : ""}${Math.abs(metrics.safeToSpendToday).toFixed(0)}
              </div>
              <div className="lg-cell-foot">
                <span>
                  ${metrics.spentToday.toFixed(0)} spent of ${metrics.baseDailyAllowance.toFixed(0)} allowance ·{" "}
                  {metrics.daysRemaining}d left
                </span>
              </div>
            </div>

            <div className="lg-hero-cell lg-hero-plate--paper">
              <span className="lg-cell-label">Allowance Equation</span>
              <div className="lg-hero-equation tabular-nums">
                <div className="lg-hero-equation__row">
                  <span>Available Pool</span>
                  <span>${Math.round(metrics.availablePool).toLocaleString()}</span>
                </div>
                <div className="lg-hero-equation__row">
                  <span>− Committed Bills</span>
                  <span>${Math.round(metrics.committedTotal).toLocaleString()}</span>
                </div>
                <div className="lg-hero-equation__row">
                  <span>− Spent Earlier</span>
                  <span>${Math.round(metrics.spentEarlierInMonth).toLocaleString()}</span>
                </div>
                <div className="lg-hero-equation__row">
                  <span>÷ Days Remaining</span>
                  <span>{metrics.daysRemaining} days</span>
                </div>
                <div className="lg-hero-equation__row is-total">
                  <span>= Daily Allowance</span>
                  <span>${metrics.baseDailyAllowance.toFixed(0)}/day</span>
                </div>
              </div>
            </div>

            <div className="lg-hero-cell lg-hero-plate--ink">
              <span className="lg-cell-label lg-cell-label--accent">Tomorrow Impact</span>
              <div className="lg-hero-impact-list tabular-nums">
                <div className="lg-hero-impact-row">
                  <span>If $0 more today (+${Math.max(0, tomorrowGain)}/d)</span>
                  <strong>${metrics.tomorrowIfZeroSpend.toFixed(0)}</strong>
                </div>
                <div className="lg-hero-impact-row">
                  <span>If full allowance spent</span>
                  <strong>${metrics.tomorrowIfFullSpend.toFixed(0)}</strong>
                </div>
              </div>
              <div className="lg-cell-foot">
                <span>
                  Today pacing: {pctSpentToday}% used ({metrics.isOverBudgetToday ? "Over limit" : `${100 - pctSpentToday}% buffer`})
                </span>
              </div>
            </div>
          </section>

          {/* ── 2. FLUSH SPEED LOGGER BAND ── */}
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

          {/* ── 3. SPLIT BROADSHEET: TODAY ENTRIES + BASELINE | MONTH DAY BY DAY ── */}
          <div className="lg-desk">
            <section className="lg-desk__stream" aria-label="Today entries and baseline pacing">
              <div className="dues-today-section">
                <div className="dues-today-header">
                  <h3 className="lg-section-heading">Today&apos;s Entries</h3>
                  <span className="lg-panel-badge tabular-nums">
                    {metrics.todayExpenses.length} {metrics.todayExpenses.length === 1 ? "entry" : "entries"} · ${metrics.spentToday.toFixed(0)} spent
                  </span>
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
                              <span className="dues-today-meta">
                                <span>{cat.name}</span>
                                <span>·</span>
                                <span>{exp.time || "Today"}</span>
                              </span>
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

              <div className="lg-statement-block">
                <div className="lg-stream-head">
                  <h3 className="lg-section-subheading">Compared With Your Own Past</h3>
                  <span className="lg-panel-badge">Self baseline</span>
                </div>

                <div className="dues-comp-body tabular-nums">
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
            </section>

            <section className="lg-desk__side" aria-label="Month day by day burn">
              <div className="dues-month-box">
                <div className="dues-month-head">
                  <h3 className="dues-month-title">Month, Day by Day</h3>
                  <div className="dues-month-meta tabular-nums">
                    ${metrics.totalSpentThisMonth.toFixed(0)} spent · ${leftInPool.toFixed(0)} left
                  </div>
                </div>

                <div className="dues-month-chart-stage">
                  <div className="dues-month-thresh-line" style={{ bottom: `${threshHeightPct}%` }}>
                    <div className="dues-month-thresh-pill">${metrics.baseDailyAllowance.toFixed(0)}/day</div>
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
                </div>

                <div className="dues-month-ticks">
                  <span>Day 1</span>
                  <span>10</span>
                  <span>20</span>
                  <span>{metrics.daysInMonth}</span>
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
            </section>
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
