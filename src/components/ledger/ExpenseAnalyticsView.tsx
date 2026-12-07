"use client";

import React, { useState, useMemo } from "react";
import { FinancialDailyExpenseRow, DailyExpenseMetrics } from "@/lib/ledger/types";
import {
  calculateExpenseAnalytics,
  getCategoryBreakdown,
  EXPENSE_CATEGORIES,
  formatLocalDate,
} from "@/lib/ledger/dailyExpenses";
import { playSound } from "@/lib/sound";
import { getExpenseCategoryIcon } from "./ledgerIcons";
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  Flame,
  Receipt,
} from "lucide-react";

interface ExpenseAnalyticsViewProps {
  expenses: FinancialDailyExpenseRow[];
  dailyMetrics?: DailyExpenseMetrics;
}

type DeepDiveHorizon = "THIS_WEEK" | "THIS_MONTH" | "THIS_YEAR" | "ALL_TIME";

export const ExpenseAnalyticsView: React.FC<ExpenseAnalyticsViewProps> = ({
  expenses,
  dailyMetrics,
}) => {
  const [horizon, setHorizon] = useState<DeepDiveHorizon>("THIS_MONTH");

  const todayStr = useMemo(() => formatLocalDate(), []);
  const currentMonthPrefix = useMemo(() => todayStr.slice(0, 7), [todayStr]);
  const currentYearPrefix = useMemo(() => todayStr.slice(0, 4), [todayStr]);

  const [weekStartStr, weekEndStr] = useMemo(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = (day + 6) % 7;
    const mon = new Date(d);
    mon.setDate(d.getDate() - diff);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return [formatLocalDate(mon), formatLocalDate(sun)];
  }, []);

  const analytics = useMemo(() => {
    return calculateExpenseAnalytics(expenses, todayStr);
  }, [expenses, todayStr]);

  const horizonExpenses = useMemo(() => {
    if (horizon === "THIS_WEEK") {
      return expenses.filter((e) => e.date >= weekStartStr && e.date <= weekEndStr);
    }
    if (horizon === "THIS_MONTH") {
      return expenses.filter((e) => e.date.startsWith(currentMonthPrefix));
    }
    if (horizon === "THIS_YEAR") {
      return expenses.filter((e) => e.date.startsWith(currentYearPrefix));
    }
    return expenses;
  }, [expenses, horizon, weekStartStr, weekEndStr, currentMonthPrefix, currentYearPrefix]);

  const horizonCategories = useMemo(() => {
    return getCategoryBreakdown(horizonExpenses);
  }, [horizonExpenses]);

  const horizonTotal = useMemo(() => {
    return Math.round(horizonExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0) * 100) / 100;
  }, [horizonExpenses]);

  const maxDowSpend = useMemo(() => {
    const max = Math.max(...analytics.dayOfWeek.map((d) => d.totalSpent));
    return Math.max(max, 10);
  }, [analytics.dayOfWeek]);

  const peakDay = useMemo(() => {
    return analytics.dayOfWeek.find((d) => d.isPeak);
  }, [analytics.dayOfWeek]);

  const topHorizonExpenses = useMemo(() => {
    return [...horizonExpenses].sort((a, b) => Number(b.amount) - Number(a.amount)).slice(0, 6);
  }, [horizonExpenses]);

  const horizonTitle =
    horizon === "THIS_WEEK"
      ? "This week"
      : horizon === "THIS_MONTH"
        ? "This month"
        : horizon === "THIS_YEAR"
          ? "This year"
          : "All time";

  return (
    <div className="lg-book-root">
      <div className="lg-band-head">
        <h3 className="lg-band-head__title">Expenditure Metrics &amp; Horizons</h3>
        <span className="dues-analytics-live-tag">As of {todayStr}</span>
      </div>

      {/* ── 4 HORIZON HARD-RULED CELLS ── */}
      <div className="dues-cards-grid">
        <div className="dues-stat-card dues-stat-card--today">
          <div className="dues-stat-card-top">
            <span className="dues-stat-tag dues-stat-tag--today">Today</span>
            <span className={`dues-stat-badge ${dailyMetrics?.isOverBudgetToday ? "danger" : "safe"}`}>
              {dailyMetrics?.isOverBudgetToday
                ? "Over allowance"
                : `${analytics.today.count} ${analytics.today.count === 1 ? "entry" : "entries"}`}
            </span>
          </div>

          <div className="dues-stat-main-num">
            <span className="dues-stat-curr">$</span>
            <span>{analytics.today.total.toFixed(0)}</span>
          </div>

          <div className="dues-stat-sub-label">Spent today</div>

          <div className="dues-stat-footer-bar">
            {dailyMetrics ? (
              <span>
                Allowance: <b>${dailyMetrics.baseDailyAllowance.toFixed(0)}</b> (
                {dailyMetrics.baseDailyAllowance > 0
                  ? `${Math.min(100, Math.round((analytics.today.total / dailyMetrics.baseDailyAllowance) * 100))}% used`
                  : "0%"}
                )
              </span>
            ) : (
              <span>Largest: ${analytics.today.largestExpense.toFixed(0)}</span>
            )}
          </div>
        </div>

        <div className="dues-stat-card dues-stat-card--week">
          <div className="dues-stat-card-top">
            <span className="dues-stat-tag dues-stat-tag--week">This week</span>
            {analytics.thisWeek.percentageChange !== undefined ? (
              <span className={`dues-stat-badge ${analytics.thisWeek.percentageChange > 0 ? "warning" : "positive"}`}>
                {analytics.thisWeek.percentageChange > 0 ? (
                  <TrendingUp size={11} strokeWidth={2.4} aria-hidden="true" />
                ) : (
                  <TrendingDown size={11} strokeWidth={2.4} aria-hidden="true" />
                )}
                {Math.abs(analytics.thisWeek.percentageChange)}% vs prior wk
              </span>
            ) : (
              <span className="dues-stat-badge neutral">{analytics.thisWeek.count} entries</span>
            )}
          </div>

          <div className="dues-stat-main-num">
            <span className="dues-stat-curr">$</span>
            <span>{analytics.thisWeek.total.toFixed(0)}</span>
          </div>

          <div className="dues-stat-sub-label">Current week burn</div>

          <div className="dues-stat-footer-bar">
            <span>
              Avg: <b>${analytics.thisWeek.dailyAverage.toFixed(0)}/day</b> · Prior: $
              {(analytics.thisWeek.priorPeriodTotal || 0).toFixed(0)}
            </span>
          </div>
        </div>

        <div className="dues-stat-card dues-stat-card--month">
          <div className="dues-stat-card-top">
            <span className="dues-stat-tag dues-stat-tag--month">This month</span>
            <span className="dues-stat-badge month">Proj. ~${analytics.thisMonth.projectedMonthEnd.toFixed(0)}</span>
          </div>

          <div className="dues-stat-main-num">
            <span className="dues-stat-curr">$</span>
            <span>{analytics.thisMonth.total.toFixed(0)}</span>
          </div>

          <div className="dues-stat-sub-label">Month-to-date spend</div>

          <div className="dues-stat-footer-bar">
            <span>
              Avg: <b>${analytics.thisMonth.dailyAverage.toFixed(0)}/day</b> · {analytics.thisMonth.count} entries
            </span>
          </div>
        </div>

        <div className="dues-stat-card dues-stat-card--year">
          <div className="dues-stat-card-top">
            <span className="dues-stat-tag dues-stat-tag--year">This year</span>
            <span className="dues-stat-badge year">~${analytics.thisYear.projectedYearEnd.toFixed(0)} annual</span>
          </div>

          <div className="dues-stat-main-num">
            <span className="dues-stat-curr">$</span>
            <span>{analytics.thisYear.total.toFixed(0)}</span>
          </div>

          <div className="dues-stat-sub-label">Calendar year {todayStr.slice(0, 4)}</div>

          <div className="dues-stat-footer-bar">
            <span>
              Avg: <b>${analytics.thisYear.monthlyAverage.toFixed(0)}/mo</b> · {analytics.thisYear.activeDays} active days
            </span>
          </div>
        </div>
      </div>

      {/* ── ALL-TIME STRIP ── */}
      <div className="dues-alltime-strip">
        <div className="dues-alltime-item">
          <span className="dues-alltime-label">All-time logged:</span>
          <span className="dues-alltime-value">${analytics.allTime.total.toLocaleString()}</span>
        </div>
        <div className="dues-alltime-divider" />
        <div className="dues-alltime-item">
          <span className="dues-alltime-label">Transactions:</span>
          <span className="dues-alltime-value">{analytics.allTime.count}</span>
        </div>
        <div className="dues-alltime-divider" />
        <div className="dues-alltime-item">
          <span className="dues-alltime-label">Active days:</span>
          <span className="dues-alltime-value">{analytics.allTime.activeDays}</span>
        </div>
        <div className="dues-alltime-divider" />
        <div className="dues-alltime-item">
          <span className="dues-alltime-label">Daily avg:</span>
          <span className="dues-alltime-value">${analytics.allTime.dailyAverage.toFixed(0)}/day</span>
        </div>
        {analytics.allTime.earliestDate && (
          <>
            <div className="dues-alltime-divider" />
            <div className="dues-alltime-item">
              <span className="dues-alltime-label">Span:</span>
              <span className="dues-alltime-value">
                {analytics.allTime.earliestDate} → {analytics.allTime.latestDate}
              </span>
            </div>
          </>
        )}
      </div>

      {/* ── DEEP DIVE HORIZON CONTROLS ── */}
      <div className="lg-subbar">
        <div className="lg-segmented" role="group" aria-label="Analytics horizon scope">
          {(
            [
              { key: "THIS_WEEK", label: "This week" },
              { key: "THIS_MONTH", label: "This month" },
              { key: "THIS_YEAR", label: "This year" },
              { key: "ALL_TIME", label: "All time" },
            ] as const
          ).map((h) => (
            <button
              key={h.key}
              type="button"
              onClick={() => {
                playSound.pop();
                setHorizon(h.key);
              }}
              className={`lg-seg-btn ${horizon === h.key ? "active" : ""}`}
            >
              {h.label}
            </button>
          ))}
        </div>

        <div className="dues-deepdive-total-pill tabular-nums">
          <BarChart3 size={13} aria-hidden="true" />
          <span>
            Period total: <b>${horizonTotal.toLocaleString()}</b> ({horizonExpenses.length})
          </span>
        </div>
      </div>

      {/* ── 2:1 SPLIT ANALYTICS DESK ── */}
      <div className="lg-desk">
        <section className="lg-desk__stream" aria-label="Category expenditure allocation">
          <div className="lg-stream-head">
            <h4 className="lg-section-heading">
              Category Allocation · {horizonTitle}
            </h4>
            <span className="lg-panel-badge tabular-nums">
              {horizonCategories.length} {horizonCategories.length === 1 ? "category" : "categories"}
            </span>
          </div>

          {horizonTotal > 0 && horizonCategories.length > 0 && (
            <div className="dues-cat-multi-track-wrapper">
              <div className="dues-cat-multi-track" title="Proportional spending by category">
                {horizonCategories.map((cat) => (
                  <div
                    key={cat.category}
                    className="dues-cat-multi-segment"
                    data-cat={cat.category}
                    style={{ width: `${Math.max(2, cat.percentage)}%` }}
                    title={`${cat.name}: $${cat.totalSpent.toFixed(0)} (${cat.percentage}%)`}
                  />
                ))}
              </div>

              <div className="dues-cat-legend-row">
                {horizonCategories.map((cat) => (
                  <div key={cat.category} className="dues-cat-legend-item">
                    <span className="dues-cat-legend-dot" data-cat={cat.category} />
                    <span className="dues-cat-legend-name">{cat.name}:</span>
                    <span className="dues-cat-legend-val">
                      ${cat.totalSpent.toFixed(2)} ({cat.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {horizonCategories.length === 0 ? (
            <div className="dues-analytics-empty-box">
              <Receipt size={24} aria-hidden="true" />
              <span>No expenses logged in this selected horizon.</span>
            </div>
          ) : (
            <div className="dues-cat-cards-grid">
              {horizonCategories.map((cat, idx) => {
                const IconComp = getExpenseCategoryIcon(cat.category);
                const isTop = idx === 0;
                return (
                  <div
                    key={cat.category}
                    className={`dues-cat-stat-card ${isTop ? "dues-cat-stat-card--top" : ""}`}
                  >
                    <div className="dues-cat-card-top">
                      <div className="dues-today-icon-badge" data-cat={cat.category}>
                        <IconComp size={15} strokeWidth={2.2} aria-hidden="true" />
                      </div>

                      <div className="dues-cat-card-title-wrap">
                        <span className="dues-cat-card-name">{cat.name}</span>
                        <span className="dues-cat-card-pct">{cat.percentage}% of total</span>
                      </div>

                      {isTop && (
                        <span className="dues-top-cat-pill">
                          <Flame size={10} strokeWidth={2.5} aria-hidden="true" /> Top spend
                        </span>
                      )}
                    </div>

                    <div className="dues-cat-card-amount">
                      ${cat.totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>

                    <div className="dues-cat-micro-track">
                      <div
                        className="dues-cat-micro-fill"
                        data-cat={cat.category}
                        style={{ width: `${Math.max(3, cat.percentage)}%` }}
                      />
                    </div>

                    <div className="dues-cat-card-footer">
                      <span className="dues-cat-card-footer-item">
                        {cat.count} {cat.count === 1 ? "entry" : "entries"}
                      </span>
                      <span className="dues-cat-card-footer-item">avg ${cat.average.toFixed(2)}/entry</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg-desk__side" aria-label="Day of week pattern and top outflows">
          <div className="lg-stream-head">
            <h4 className="lg-section-subheading">Spending by Day of Week</h4>
            {peakDay && peakDay.totalSpent > 0 && (
              <span className="dues-peak-day-badge">
                Peak: {peakDay.dayName} (${peakDay.totalSpent.toFixed(0)})
              </span>
            )}
          </div>

          <div className="dues-dow-chart-card">
            <div className="dues-dow-bars-container">
              {analytics.dayOfWeek.map((d) => {
                const heightPct = Math.min(100, Math.max(8, (d.totalSpent / maxDowSpend) * 100));
                return (
                  <div key={d.dayIndex} className={`dues-dow-col ${d.isPeak ? "peak" : ""}`}>
                    <div className="dues-dow-amount-label">${d.totalSpent > 0 ? d.totalSpent.toFixed(0) : "0"}</div>

                    <div className="dues-dow-bar-track">
                      <div
                        className={`dues-dow-bar-fill ${d.isPeak ? "peak" : ""}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>

                    <div className="dues-dow-day-label">
                      <span>{d.dayName}</span>
                    </div>

                    <div className="dues-dow-meta-label">{d.count > 0 ? `${d.count} tx` : "0"}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {topHorizonExpenses.length > 0 && (
            <div className="lg-statement-block">
              <div className="lg-stream-head">
                <h4 className="lg-section-subheading">Largest Transactions · {horizonTitle}</h4>
                <span className="lg-panel-badge">Top outflows</span>
              </div>

              <div className="dues-top-expenses-grid">
                {topHorizonExpenses.map((exp, rank) => {
                  const cat = EXPENSE_CATEGORIES.find((c) => c.key === exp.category) || {
                    key: "misc",
                    name: "Expense",
                  };
                  const IconComp = getExpenseCategoryIcon(exp.category);
                  return (
                    <div key={exp.id} className="dues-top-exp-card">
                      <div className="dues-top-rank-badge">#{rank + 1}</div>

                      <div className="dues-today-icon-badge" data-cat={cat.key}>
                        <IconComp size={15} strokeWidth={2.2} aria-hidden="true" />
                      </div>

                      <div className="dues-top-exp-info">
                        <span className="dues-top-exp-note">{exp.note}</span>
                        <span className="dues-top-exp-date">
                          {exp.date} {exp.time ? `· ${exp.time}` : ""} · {cat.name}
                        </span>
                      </div>

                      <div className="dues-top-exp-amount">${Number(exp.amount).toFixed(2)}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
