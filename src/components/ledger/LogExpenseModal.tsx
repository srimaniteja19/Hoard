"use client";

import React, { useEffect, useState } from "react";
import { FinancialDailyExpenseRow } from "@/lib/ledger/types";
import {
  DEFAULT_CATEGORY,
  EXPENSE_CATEGORIES,
  detectExpenseCategory,
  formatLocalDate,
  formatLocalTime,
} from "@/lib/ledger/dailyExpenses";
import { playSound } from "@/lib/sound";
import { AlertCircle, Calendar, Clock, Plus, Tag, X } from "lucide-react";
import { getExpenseCategoryIcon } from "./ledgerIcons";
import { useModalDialog } from "./useModalDialog";

interface LogExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExpenseCreated: (expense: FinancialDailyExpenseRow) => void;
  defaultDate?: string;
}

const INCREMENTS = [5, 10, 20, 50, 100];

export const LogExpenseModal: React.FC<LogExpenseModalProps> = ({
  isOpen,
  onClose,
  onExpenseCreated,
  defaultDate,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [amount, setAmount] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [category, setCategory] = useState<string>("misc");
  const [date, setDate] = useState<string>(defaultDate || formatLocalDate());
  const [time, setTime] = useState<string>(formatLocalTime());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDate(defaultDate || formatLocalDate());
      setTime(formatLocalTime());
      setAmount("");
      setNote("");
      setCategory("misc");
      setErrorMsg(null);
    }
  }, [isOpen, defaultDate]);

  if (!isOpen) return null;

  const handleAddIncrement = (inc: number) => {
    playSound.pop();
    const curr = parseFloat(amount) || 0;
    setAmount(String(curr + inc));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (Number.isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg("Enter a valid amount greater than 0.");
      return;
    }
    if (!note.trim()) {
      setErrorMsg("Enter a note or merchant description.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    playSound.fileIt();

    const detected = detectExpenseCategory(note.trim(), category);
    const finalCategory = category !== "misc" ? category : detected.key;

    try {
      const res = await fetch("/api/financial/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: numAmount,
          note: note.trim(),
          category: finalCategory,
          date: date || formatLocalDate(),
          time: time || formatLocalTime(),
          currency: "USD",
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onExpenseCreated(data.expense || data);
        onClose();
      } else {
        setErrorMsg(data.error || "Failed to record expense");
      }
    } catch {
      setErrorMsg("Network error while recording expense");
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentCatConfig =
    EXPENSE_CATEGORIES.find((c) => c.key === category) || DEFAULT_CATEGORY;

  return (
    <div className="ledger-modal-overlay" onClick={onClose}>
      <div
        className="ledger-modal-box edit-expense-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ledger-modal-header">
          <h2 id={titleId} className="ledger-modal-title">
            Log Expense
          </h2>
          <button
            type="button"
            className="ledger-modal-close-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="ledger-modal-body">
          {errorMsg && (
            <div className="lg-inline-banner lg-inline-banner-error" role="alert">
              <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="ledger-form">
            <div className="ledger-field">
              <label htmlFor="log-exp-amount">Amount (USD)</label>
              <div className="ledger-input-amount-wrapper">
                <span className="ledger-input-prefix">$</span>
                <input
                  id="log-exp-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  className="ledger-input-number tabular-nums"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  required
                  autoFocus
                />
              </div>

              <div className="modal-quick-increments">
                {INCREMENTS.map((inc) => (
                  <button
                    key={inc}
                    type="button"
                    className="btn-ledger btn-ledger-secondary btn-ledger-xs tabular-nums"
                    onClick={() => handleAddIncrement(inc)}
                  >
                    +${inc}
                  </button>
                ))}
              </div>
            </div>

            <div className="ledger-field">
              <label htmlFor="log-exp-note">Merchant or Description</label>
              <input
                id="log-exp-note"
                type="text"
                value={note}
                onChange={(e) => {
                  const val = e.target.value;
                  setNote(val);
                  if (category === "misc" && val.length > 3) {
                    const detected = detectExpenseCategory(val);
                    if (detected.key !== "misc") {
                      setCategory(detected.key);
                    }
                  }
                }}
                placeholder="Morning coffee, groceries, Uber…"
                required
              />
            </div>

            <div className="ledger-field">
              <label>
                <Tag size={12} strokeWidth={2} aria-hidden="true" /> Category (
                {currentCatConfig.name})
              </label>
              <div className="ledger-category-chip-grid">
                {EXPENSE_CATEGORIES.map((cat) => {
                  const IconComponent = getExpenseCategoryIcon(cat.key);
                  const isActive = category === cat.key;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      className={`ledger-cat-choice-chip ${isActive ? "active" : ""}`}
                      onClick={() => {
                        playSound.click();
                        setCategory(cat.key);
                      }}
                    >
                      <IconComponent size={13} strokeWidth={2} aria-hidden="true" />
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="ledger-form-row ledger-form-row-2">
              <div className="ledger-field">
                <label htmlFor="log-exp-date">
                  <Calendar size={12} strokeWidth={2} aria-hidden="true" /> Date
                </label>
                <input
                  id="log-exp-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="log-exp-time">
                  <Clock size={12} strokeWidth={2} aria-hidden="true" /> Time
                </label>
                <input
                  id="log-exp-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </div>
            </div>

            <div className="ledger-modal-footer">
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-ledger btn-ledger-primary"
                disabled={isSubmitting}
              >
                <Plus size={14} strokeWidth={2} aria-hidden="true" />
                {isSubmitting ? "Saving…" : "Log Expense"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
