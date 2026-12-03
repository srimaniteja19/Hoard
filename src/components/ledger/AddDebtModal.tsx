"use client";

import React, { useEffect, useState } from "react";
import { DEBT_TYPES, DebtType, FinancialDebtRow } from "@/lib/ledger/types";
import { playSound } from "@/lib/sound";
import { AlertCircle, X } from "lucide-react";
import { useModalDialog } from "./useModalDialog";

interface AddDebtModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (debt: FinancialDebtRow) => void;
  onUpdated?: (debt: FinancialDebtRow) => void;
  debtToEdit?: FinancialDebtRow | null;
}

export const AddDebtModal: React.FC<AddDebtModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  onUpdated,
  debtToEdit,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [name, setName] = useState("");
  const [debtType, setDebtType] = useState<DebtType>("CREDIT_CARD");
  const [balance, setBalance] = useState("");
  const [originalPrincipal, setOriginalPrincipal] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [minPayment, setMinPayment] = useState("");
  const [targetPayment, setTargetPayment] = useState("");
  const [dueDay, setDueDay] = useState("1");
  const [lender, setLender] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!debtToEdit;

  useEffect(() => {
    if (isOpen) {
      if (debtToEdit) {
        setName(debtToEdit.name || "");
        setDebtType((debtToEdit.debtType as DebtType) || "CREDIT_CARD");
        setBalance(debtToEdit.balance != null ? String(debtToEdit.balance) : "");
        setOriginalPrincipal(
          debtToEdit.originalPrincipal != null ? String(debtToEdit.originalPrincipal) : ""
        );
        setInterestRate(
          debtToEdit.interestRate != null ? String(debtToEdit.interestRate) : ""
        );
        setMinPayment(debtToEdit.minPayment != null ? String(debtToEdit.minPayment) : "");
        setTargetPayment(
          debtToEdit.targetPayment != null ? String(debtToEdit.targetPayment) : ""
        );
        setDueDay(debtToEdit.dueDay != null ? String(debtToEdit.dueDay) : "1");
        setLender(debtToEdit.lender || "");
      } else {
        setName("");
        setDebtType("CREDIT_CARD");
        setBalance("");
        setOriginalPrincipal("");
        setInterestRate("");
        setMinPayment("");
        setTargetPayment("");
        setDueDay("1");
        setLender("");
      }
      setError(null);
    }
  }, [isOpen, debtToEdit]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bal = parseFloat(balance);
    const apr = parseFloat(interestRate);
    const minPay = parseFloat(minPayment);

    if (
      !name.trim() ||
      balance === "" ||
      Number.isNaN(bal) ||
      bal < 0 ||
      interestRate === "" ||
      Number.isNaN(apr) ||
      apr < 0 ||
      minPayment === "" ||
      Number.isNaN(minPay) ||
      minPay < 0
    ) {
      setError("Provide valid Account Name, Balance, APR Interest Rate (0 or higher), and Minimum Payment.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      playSound.click();

      const url = isEditing
        ? `/api/financial/debts/${debtToEdit.id}`
        : "/api/financial/debts";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          debtType,
          balance: bal,
          originalPrincipal: originalPrincipal !== "" ? parseFloat(originalPrincipal) : bal,
          interestRate: apr,
          minPayment: minPay,
          targetPayment: targetPayment !== "" ? parseFloat(targetPayment) : null,
          dueDay: parseInt(dueDay, 10) || 1,
          lender: lender.trim() || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to save debt");
      }

      const saved: FinancialDebtRow = data.debt || data;
      playSound.fileIt();

      if (isEditing && onUpdated) {
        onUpdated(saved);
      } else {
        onCreated(saved);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save debt");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ledger-modal-overlay" onClick={onClose}>
      <div
        className="ledger-modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ledger-modal-header">
          <h2 id={titleId} className="ledger-modal-title">
            {isEditing ? "Edit Liability Account" : "Add Liability / Debt"}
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
          {error && (
            <div className="lg-inline-banner lg-inline-banner-error" role="alert">
              <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="ledger-form">
            <div className="ledger-form-row ledger-form-row-2">
              <div className="ledger-field">
                <label htmlFor="debt-name">Account Name</label>
                <input
                  id="debt-name"
                  type="text"
                  placeholder="e.g. Sapphire Card, Auto Loan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="debt-type">Liability Type</label>
                <select
                  id="debt-type"
                  value={debtType}
                  onChange={(e) => setDebtType(e.target.value as DebtType)}
                >
                  {DEBT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ledger-form-row ledger-form-row-3">
              <div className="ledger-field">
                <label htmlFor="debt-balance">Current Balance ($)</label>
                <input
                  id="debt-balance"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="4500.00"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  className="tabular-nums"
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="debt-original">Original Principal ($)</label>
                <input
                  id="debt-original"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Optional"
                  value={originalPrincipal}
                  onChange={(e) => setOriginalPrincipal(e.target.value)}
                  className="tabular-nums"
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="debt-apr">Interest Rate (APR %)</label>
                <input
                  id="debt-apr"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  placeholder="19.99"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  className="tabular-nums"
                  required
                />
              </div>
            </div>

            <div className="ledger-form-row ledger-form-row-3">
              <div className="ledger-field">
                <label htmlFor="debt-min-pay">Minimum Monthly ($)</label>
                <input
                  id="debt-min-pay"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="125.00"
                  value={minPayment}
                  onChange={(e) => setMinPayment(e.target.value)}
                  className="tabular-nums"
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="debt-target-pay">Target Monthly ($)</label>
                <input
                  id="debt-target-pay"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Optional"
                  value={targetPayment}
                  onChange={(e) => setTargetPayment(e.target.value)}
                  className="tabular-nums"
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="debt-due-day">Due Day (1–31)</label>
                <input
                  id="debt-due-day"
                  type="number"
                  min="1"
                  max="31"
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="tabular-nums"
                />
              </div>
            </div>

            <div className="ledger-field">
              <label htmlFor="debt-lender">Lender / Bank (Optional)</label>
              <input
                id="debt-lender"
                type="text"
                placeholder="e.g. Chase, HDFC, SoFi"
                value={lender}
                onChange={(e) => setLender(e.target.value)}
              />
            </div>

            <div className="ledger-modal-footer">
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-ledger btn-ledger-primary"
                disabled={loading}
              >
                {loading ? "Saving…" : isEditing ? "Save Changes" : "Add Debt Account"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
