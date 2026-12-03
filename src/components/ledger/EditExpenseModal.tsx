"use client";

import React, { useEffect, useState } from "react";
import { FinancialDailyExpenseRow } from "@/lib/ledger/types";
import {
  DEFAULT_CATEGORY,
  EXPENSE_CATEGORIES,
  detectExpenseCategory,
} from "@/lib/ledger/dailyExpenses";
import { getCurrencySymbol } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { AlertCircle, Calendar, Check, Clock, Tag, X } from "lucide-react";
import { getExpenseCategoryIcon } from "./ledgerIcons";
import { useModalDialog } from "./useModalDialog";

interface EditExpenseModalProps {
  expense: FinancialDailyExpenseRow;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: FinancialDailyExpenseRow) => void;
}

export const EditExpenseModal: React.FC<EditExpenseModalProps> = ({
  expense,
  isOpen,
  onClose,
  onSave,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [amount, setAmount] = useState<string>(String(expense.amount));
  const [note, setNote] = useState<string>(expense.note);
  const [category, setCategory] = useState<string>(expense.category || "misc");
  const [date, setDate] = useState<string>(expense.date || "");
  const [time, setTime] = useState<string>(expense.time || "12:00");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && expense) {
      setAmount(expense.amount != null ? String(expense.amount) : "");
      setNote(expense.note || "");
      setCategory(expense.category || "misc");
      setDate(expense.date || "");
      setTime(expense.time || "12:00");
      setErrorMsg(null);
    }
  }, [expense, isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (Number.isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg("Enter a valid amount greater than 0.");
      return;
    }
    if (!note.trim()) {
      setErrorMsg("Provide a merchant or note description.");
      return;
    }
    if (!date) {
      setErrorMsg("Select an expense date.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    playSound.fileIt();

    try {
      const res = await fetch("/api/financial/expenses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: expense.id,
          amount: numAmount,
          note: note.trim(),
          category,
          date,
          time: time || "12:00",
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onSave(data.expense || data);
        onClose();
      } else {
        setErrorMsg(data.error || "Failed to update expense");
      }
    } catch {
      setErrorMsg("Network error while updating expense");
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentCatConfig =
    EXPENSE_CATEGORIES.find((c) => c.key === category) || DEFAULT_CATEGORY;
  const currSymbol = getCurrencySymbol(expense.currency || "USD");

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
            Edit Expense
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

          <form onSubmit={handleSave} className="ledger-form">
            <div className="ledger-field">
              <label htmlFor="edit-exp-amount">
                Amount ({expense.currency || "USD"})
              </label>
              <div className="ledger-input-amount-wrapper">
                <span className="ledger-input-prefix">{currSymbol}</span>
                <input
                  id="edit-exp-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  className="ledger-input-number tabular-nums"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="ledger-field">
              <label htmlFor="edit-exp-note">Merchant or Description</label>
              <input
                id="edit-exp-note"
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
                placeholder="Coffee, groceries, cab fare…"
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
                <label htmlFor="edit-exp-date">
                  <Calendar size={12} strokeWidth={2} aria-hidden="true" /> Date
                </label>
                <input
                  id="edit-exp-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="edit-exp-time">
                  <Clock size={12} strokeWidth={2} aria-hidden="true" /> Time
                </label>
                <input
                  id="edit-exp-time"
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
                <Check size={14} strokeWidth={2} aria-hidden="true" />
                {isSubmitting ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
