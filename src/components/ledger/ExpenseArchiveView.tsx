"use client";

import React, { useState, useMemo } from "react";
import { FinancialDailyExpenseRow } from "@/lib/ledger/types";
import {
  EXPENSE_CATEGORIES,
  detectExpenseCategory,
  formatLocalDate,
} from "@/lib/ledger/dailyExpenses";
import { playSound } from "@/lib/sound";
import { EditExpenseModal } from "./EditExpenseModal";
import { LogExpenseModal } from "./LogExpenseModal";
import { getExpenseCategoryIcon } from "./ledgerIcons";
import {
  Search,
  Calendar,
  Plus,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  X,
  Edit2,
  Trash2,
  CalendarDays,
} from "lucide-react";

interface ExpenseArchiveViewProps {
  expenses: FinancialDailyExpenseRow[];
  onExpenseCreated: (expense: FinancialDailyExpenseRow) => void;
  onExpenseUpdated: (expense: FinancialDailyExpenseRow) => void;
  onExpenseDeleted: (id: string) => void;
  isAddExpenseOpen?: boolean;
  onCloseAddExpense?: () => void;
}

type PresetFilter = "ALL" | "TODAY" | "YESTERDAY" | "THIS_WEEK" | "THIS_MONTH" | "THIS_YEAR";
type SortOption = "NEWEST" | "OLDEST" | "HIGHEST" | "LOWEST";

export const ExpenseArchiveView: React.FC<ExpenseArchiveViewProps> = ({
  expenses,
  onExpenseCreated,
  onExpenseUpdated,
  onExpenseDeleted,
  isAddExpenseOpen = false,
  onCloseAddExpense,
}) => {
  const [preset, setPreset] = useState<PresetFilter>("ALL");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [sortOption, setSortOption] = useState<SortOption>("NEWEST");

  const [editingExpense, setEditingExpense] = useState<FinancialDailyExpenseRow | null>(null);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);

  const todayStr = useMemo(() => formatLocalDate(), []);

  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return formatLocalDate(d);
  }, []);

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

  const currentMonthPrefix = useMemo(() => todayStr.slice(0, 7), [todayStr]);
  const currentYearPrefix = useMemo(() => todayStr.slice(0, 4), [todayStr]);

  const handleSelectPreset = (p: PresetFilter) => {
    playSound.pop();
    setPreset(p);
    setSelectedDate("");
  };

  const handleDateJump = (dateVal: string) => {
    playSound.click();
    setSelectedDate(dateVal);
  };

  const handleStepDay = (step: number) => {
    playSound.click();
    const baseDate = selectedDate || todayStr;
    const [y, m, d] = baseDate.split("-").map(Number);
    const newDate = new Date(y, m - 1, d + step);
    setSelectedDate(formatLocalDate(newDate));
  };

  const filteredExpenses = useMemo(() => {
    return expenses.filter((exp) => {
      if (selectedDate) {
        if (exp.date !== selectedDate) return false;
      } else {
        if (preset === "TODAY" && exp.date !== todayStr) return false;
        if (preset === "YESTERDAY" && exp.date !== yesterdayStr) return false;
        if (preset === "THIS_WEEK" && (exp.date < weekStartStr || exp.date > weekEndStr)) return false;
        if (preset === "THIS_MONTH" && !exp.date.startsWith(currentMonthPrefix)) return false;
        if (preset === "THIS_YEAR" && !exp.date.startsWith(currentYearPrefix)) return false;
      }

      if (selectedCategory !== "ALL") {
        const detected = detectExpenseCategory(exp.note, exp.category);
        if (detected.key !== selectedCategory) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const noteMatch = exp.note.toLowerCase().includes(q);
        const catMatch = (exp.category || "").toLowerCase().includes(q);
        const amtMatch = String(exp.amount).includes(q);
        if (!noteMatch && !catMatch && !amtMatch) return false;
      }

      return true;
    });
  }, [
    expenses,
    selectedDate,
    preset,
    todayStr,
    yesterdayStr,
    weekStartStr,
    weekEndStr,
    currentMonthPrefix,
    currentYearPrefix,
    selectedCategory,
    searchQuery,
  ]);

  const sortedExpenses = useMemo(() => {
    const list = [...filteredExpenses];
    if (sortOption === "NEWEST") {
      list.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.time || "").localeCompare(a.time || "");
      });
    } else if (sortOption === "OLDEST") {
      list.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return (a.time || "").localeCompare(b.time || "");
      });
    } else if (sortOption === "HIGHEST") {
      list.sort((a, b) => Number(b.amount) - Number(a.amount));
    } else if (sortOption === "LOWEST") {
      list.sort((a, b) => Number(a.amount) - Number(b.amount));
    }
    return list;
  }, [filteredExpenses, sortOption]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{
      date: string;
      formattedDate: string;
      isToday: boolean;
      isYesterday: boolean;
      totalSpent: number;
      items: FinancialDailyExpenseRow[];
    }> = [];

    const map = new Map<string, FinancialDailyExpenseRow[]>();
    for (const exp of sortedExpenses) {
      const d = exp.date || todayStr;
      if (!map.has(d)) map.set(d, []);
      map.get(d)!.push(exp);
    }

    for (const [dateKey, items] of map.entries()) {
      const totalSpent = items.reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const [y, m, d] = dateKey.split("-").map(Number);
      const dateObj = new Date(y, (m || 1) - 1, d || 1);
      const formattedDate = dateObj.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });

      groups.push({
        date: dateKey,
        formattedDate,
        isToday: dateKey === todayStr,
        isYesterday: dateKey === yesterdayStr,
        totalSpent: Math.round(totalSpent * 100) / 100,
        items,
      });
    }

    return groups;
  }, [sortedExpenses, todayStr, yesterdayStr]);

  const totalFilteredAmount = useMemo(() => {
    return Math.round(filteredExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0) * 100) / 100;
  }, [filteredExpenses]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    expenses.forEach((e) => {
      const detected = detectExpenseCategory(e.note, e.category);
      counts[detected.key] = (counts[detected.key] || 0) + 1;
    });
    return counts;
  }, [expenses]);

  const headingLabel = selectedDate
    ? `Day Log: ${selectedDate}`
    : preset === "ALL"
    ? "Complete Expense Log"
    : `Expense Log · ${preset.replace("_", " ").toLowerCase()}`;

  return (
    <div className="dues-archive-wrap">
      <div className="dues-archive-top-ribbon">
        <div className="dues-archive-top-left">
          <h3 className="dues-archive-heading">{headingLabel}</h3>
        </div>

        <div className="dues-archive-top-right">
          <div className="dues-archive-stat-pill">
            <span className="dues-archive-stat-label">Results:</span>
            <span className="dues-archive-stat-value">{filteredExpenses.length}</span>
          </div>

          <div className="dues-archive-stat-pill highlight">
            <span className="dues-archive-stat-label">Total:</span>
            <span className="dues-archive-stat-value">${totalFilteredAmount.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              playSound.click();
              setIsLogModalOpen(true);
            }}
            className="btn-ledger btn-ledger-primary dues-archive-add-btn"
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            Log expense
          </button>
        </div>
      </div>

      <div className="dues-archive-control-box">
        <div className="dues-archive-control-row">
          <div className="dues-archive-presets-group">
            <span className="dues-control-label">Range:</span>
            {(
              [
                { key: "ALL", label: "All time" },
                { key: "TODAY", label: "Today" },
                { key: "YESTERDAY", label: "Yesterday" },
                { key: "THIS_WEEK", label: "This week" },
                { key: "THIS_MONTH", label: "This month" },
                { key: "THIS_YEAR", label: "This year" },
              ] as const
            ).map((p) => {
              const isActive = !selectedDate && preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handleSelectPreset(p.key)}
                  className={`dues-preset-btn ${isActive ? "active" : ""}`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="dues-date-jump-group">
            <span className="dues-control-label">Jump to day:</span>
            <button
              type="button"
              onClick={() => handleStepDay(-1)}
              className="dues-date-step-btn"
              title="Previous day"
              aria-label="Previous day"
            >
              <ChevronLeft size={14} />
            </button>

            <div className="dues-date-input-wrap">
              <Calendar size={13} className="dues-date-icon" aria-hidden="true" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateJump(e.target.value)}
                className={`dues-date-picker-input ${selectedDate ? "has-value" : ""}`}
                aria-label="Filter by specific date"
              />
            </div>

            <button
              type="button"
              onClick={() => handleStepDay(1)}
              className="dues-date-step-btn"
              title="Next day"
              aria-label="Next day"
            >
              <ChevronRight size={14} />
            </button>

            {selectedDate && (
              <button
                type="button"
                onClick={() => {
                  playSound.pop();
                  setSelectedDate("");
                }}
                className="dues-date-clear-btn"
                title="Clear date filter"
              >
                <X size={12} aria-hidden="true" /> Clear
              </button>
            )}
          </div>
        </div>

        <div className="dues-archive-control-row sub-row">
          <div className="dues-archive-search-wrap">
            <Search size={14} className="dues-search-icon" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by merchant, note, or amount…"
              aria-label="Search expenses"
              className="dues-archive-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="dues-search-clear"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="dues-archive-sort-wrap">
            <ArrowUpDown size={13} className="dues-sort-icon" aria-hidden="true" />
            <span className="dues-control-label">Sort:</span>
            <select
              value={sortOption}
              onChange={(e) => {
                playSound.pop();
                setSortOption(e.target.value as SortOption);
              }}
              aria-label="Sort expenses"
              className="dues-archive-sort-select"
            >
              <option value="NEWEST">Newest first</option>
              <option value="OLDEST">Oldest first</option>
              <option value="HIGHEST">Highest amount</option>
              <option value="LOWEST">Lowest amount</option>
            </select>
          </div>
        </div>

        <div className="dues-archive-categories-row">
          <span className="dues-control-label">Category:</span>
          <div className="dues-archive-cat-chips-list">
            <button
              type="button"
              onClick={() => {
                playSound.pop();
                setSelectedCategory("ALL");
              }}
              className={`dues-cat-chip ${selectedCategory === "ALL" ? "active" : ""}`}
            >
              <span>All ({expenses.length})</span>
            </button>

            {EXPENSE_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.key;
              const IconComp = getExpenseCategoryIcon(cat.key);
              const count = categoryCounts[cat.key] || 0;
              if (count === 0 && selectedCategory !== cat.key) return null;
              return (
                <button
                  key={cat.key}
                  type="button"
                  data-cat={cat.key}
                  onClick={() => {
                    playSound.pop();
                    setSelectedCategory(isSelected ? "ALL" : cat.key);
                  }}
                  className={`dues-cat-chip ${isSelected ? "active" : ""}`}
                >
                  <IconComp size={11} strokeWidth={2.2} aria-hidden="true" />
                  <span>
                    {cat.name} ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="dues-archive-feed">
        {groupedByDate.length === 0 ? (
          <div className="dues-archive-empty">
            <div className="dues-archive-empty-icon">
              <CalendarDays size={28} aria-hidden="true" />
            </div>
            <h4 className="dues-archive-empty-title">No expenses logged for this selection</h4>
            <p className="dues-archive-empty-desc">
              {selectedDate
                ? `You have zero recorded transactions on ${selectedDate}.`
                : "No expense records match your active search and category filters."}
            </p>
            <button
              type="button"
              onClick={() => {
                playSound.click();
                setIsLogModalOpen(true);
              }}
              className="btn-ledger btn-ledger-primary"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
              {selectedDate ? `Log expense for ${selectedDate}` : "Log an expense"}
            </button>
          </div>
        ) : (
          groupedByDate.map((group) => (
            <div key={group.date} className="dues-day-group">
              <div className="dues-day-banner">
                <div className="dues-day-banner-left">
                  <span className="dues-day-dot" aria-hidden="true" />
                  <span className="dues-day-title">{group.formattedDate}</span>
                  {group.isToday && <span className="dues-day-tag today">Today</span>}
                  {group.isYesterday && <span className="dues-day-tag yesterday">Yesterday</span>}
                </div>

                <div className="dues-day-banner-right">
                  <span className="dues-day-count-badge">
                    {group.items.length} {group.items.length === 1 ? "entry" : "entries"}
                  </span>
                  <span className="dues-day-total-badge">${group.totalSpent.toFixed(2)}</span>
                </div>
              </div>

              <div className="dues-day-items-list">
                {group.items.map((exp) => {
                  const cat = detectExpenseCategory(exp.note, exp.category);
                  const IconComp = getExpenseCategoryIcon(cat.key);
                  return (
                    <div key={exp.id} className="dues-archive-card">
                      <div className="dues-archive-card-left">
                        <div className="dues-today-icon-badge" data-cat={cat.key} title={cat.name}>
                          <IconComp size={15} strokeWidth={2.2} aria-hidden="true" />
                        </div>

                        <div className="dues-archive-card-details">
                          <span className="dues-archive-card-note">{exp.note}</span>
                          <div className="dues-archive-card-meta">
                            <span className="dues-cat-badge-tiny" data-cat={cat.key}>
                              {cat.name}
                            </span>
                            <span className="dues-meta-sep">·</span>
                            <span className="dues-time-badge">{exp.time || "Logged"}</span>
                            <span className="dues-meta-sep">·</span>
                            <span className="dues-date-badge">{exp.date}</span>
                          </div>
                        </div>
                      </div>

                      <div className="dues-archive-card-right">
                        <span className="dues-archive-card-amount">${Number(exp.amount).toFixed(2)}</span>

                        <div className="dues-archive-actions">
                          <button
                            type="button"
                            onClick={() => {
                              playSound.click();
                              setEditingExpense(exp);
                            }}
                            className="dues-action-btn edit"
                            title="Edit entry"
                            aria-label="Edit entry"
                          >
                            <Edit2 size={13} strokeWidth={2.2} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Delete "${exp.note}" ($${exp.amount})?`)) {
                                onExpenseDeleted(exp.id);
                              }
                            }}
                            className="dues-action-btn delete"
                            title="Delete entry"
                            aria-label="Delete entry"
                          >
                            <Trash2 size={13} strokeWidth={2.2} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {editingExpense && (
        <EditExpenseModal
          expense={editingExpense}
          isOpen={Boolean(editingExpense)}
          onClose={() => setEditingExpense(null)}
          onSave={(updated) => {
            onExpenseUpdated(updated);
            setEditingExpense(null);
          }}
        />
      )}

      <LogExpenseModal
        isOpen={isLogModalOpen || isAddExpenseOpen}
        onClose={() => {
          setIsLogModalOpen(false);
          onCloseAddExpense?.();
        }}
        onExpenseCreated={(newExp) => {
          onExpenseCreated(newExp);
          setIsLogModalOpen(false);
          onCloseAddExpense?.();
        }}
        defaultDate={selectedDate || todayStr}
      />
    </div>
  );
};
