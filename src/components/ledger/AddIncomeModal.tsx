"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  FinancialIncomeRow,
  INCOME_CADENCES,
  IncomeCadence,
} from "@/lib/ledger/types";
import {
  CANADIAN_PROVINCES,
  SUPPORTED_COUNTRIES,
  US_STATES,
  calculateIncomeTax,
} from "@/lib/ledger/taxCalculator";
import { formatCurrency } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { AlertCircle, X } from "lucide-react";
import { useModalDialog } from "./useModalDialog";

const INCOME_CATEGORIES = [
  { value: "SALARY", label: "Salary / Payroll" },
  { value: "FREELANCE", label: "Freelance / Consulting" },
  { value: "SIDE_HUSTLE", label: "Side Business" },
  { value: "DIVIDENDS", label: "Dividends & Interest" },
  { value: "RENTAL", label: "Rental Income" },
  { value: "OTHER", label: "Other Inflow" },
];

interface AddIncomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (income: FinancialIncomeRow) => void;
  onUpdated?: (income: FinancialIncomeRow) => void;
  incomeToEdit?: FinancialIncomeRow | null;
}

export const AddIncomeModal: React.FC<AddIncomeModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  onUpdated,
  incomeToEdit,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [cadence, setCadence] = useState<IncomeCadence>("MONTHLY");
  const [category, setCategory] = useState("SALARY");
  const [isPreTax, setIsPreTax] = useState(false);
  const [country, setCountry] = useState("US");
  const [region, setRegion] = useState("CA");
  const [customTaxRate, setCustomTaxRate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!incomeToEdit;

  useEffect(() => {
    if (isOpen) {
      if (incomeToEdit) {
        setName(incomeToEdit.name || "");
        setAmount(incomeToEdit.amount != null ? String(incomeToEdit.amount) : "");
        setCadence((incomeToEdit.cadence as IncomeCadence) || "MONTHLY");
        setCategory(incomeToEdit.category || "SALARY");
        setIsPreTax(!!incomeToEdit.isPreTax);
        setCountry(incomeToEdit.country || "US");
        setRegion(incomeToEdit.region || "CA");
        setCustomTaxRate(
          incomeToEdit.customTaxRate != null ? String(incomeToEdit.customTaxRate) : ""
        );
      } else {
        setName("");
        setAmount("");
        setCadence("MONTHLY");
        setCategory("SALARY");
        setIsPreTax(false);
        setCountry("US");
        setRegion("CA");
        setCustomTaxRate("");
      }
      setError(null);
    }
  }, [isOpen, incomeToEdit]);

  const taxPreview = useMemo(() => {
    const numAmount = parseFloat(amount) || 0;
    if (numAmount <= 0) return null;

    return calculateIncomeTax({
      amount: numAmount,
      cadence,
      isPreTax,
      country,
      region,
      customTaxRate: customTaxRate !== "" ? parseFloat(customTaxRate) : null,
    });
  }, [amount, cadence, isPreTax, country, region, customTaxRate]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!name.trim() || amount === "" || Number.isNaN(numAmount) || numAmount < 0) {
      setError("Provide a valid Income Stream Name and non-negative amount.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      playSound.click();

      const url = isEditing
        ? `/api/financial/incomes/${incomeToEdit.id}`
        : "/api/financial/incomes";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          amount: numAmount,
          cadence,
          category,
          isActive: isEditing ? incomeToEdit.isActive : true,
          isPreTax,
          country: isPreTax ? country : "US",
          region: isPreTax ? region : null,
          customTaxRate:
            isPreTax && customTaxRate !== "" ? parseFloat(customTaxRate) : null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to save income stream");
      }

      const saved: FinancialIncomeRow = data.income || data;
      playSound.fileIt();

      if (isEditing && onUpdated) {
        onUpdated(saved);
      } else {
        onCreated(saved);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save income stream");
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
            {isEditing ? "Edit Income Stream" : "Add Income Stream"}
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
            <div className="ledger-field">
              <label htmlFor="inc-name">Income Stream Name</label>
              <input
                id="inc-name"
                type="text"
                placeholder="e.g. Base Salary, Design Retainer, Dividends"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="ledger-form-row ledger-form-row-3">
              <div className="ledger-field">
                <label htmlFor="inc-amount">Amount ($)</label>
                <input
                  id="inc-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="6500.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="tabular-nums"
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="inc-cadence">Cadence</label>
                <select
                  id="inc-cadence"
                  value={cadence}
                  onChange={(e) => setCadence(e.target.value as IncomeCadence)}
                >
                  {INCOME_CADENCES.map((c) => (
                    <option key={c} value={c}>
                      {c.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ledger-field">
                <label htmlFor="inc-category">Category</label>
                <select
                  id="inc-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {INCOME_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ledger-field">
              <label className="lg-inline-toggle">
                <input
                  type="checkbox"
                  checked={isPreTax}
                  onChange={(e) => setIsPreTax(e.target.checked)}
                />
                <span>Amount entered is pre-tax gross (estimate withholding)</span>
              </label>
            </div>

            {isPreTax && (
              <div className="ledger-form-row ledger-form-row-3">
                <div className="ledger-field">
                  <label htmlFor="inc-country">Tax Country</label>
                  <select
                    id="inc-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  >
                    {SUPPORTED_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {country === "US" && (
                  <div className="ledger-field">
                    <label htmlFor="inc-region-us">State</label>
                    <select
                      id="inc-region-us"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                    >
                      {US_STATES.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {country === "CA" && (
                  <div className="ledger-field">
                    <label htmlFor="inc-region-ca">Province</label>
                    <select
                      id="inc-region-ca"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                    >
                      {CANADIAN_PROVINCES.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="ledger-field">
                  <label htmlFor="inc-custom-tax">Override Tax (% Optional)</label>
                  <input
                    id="inc-custom-tax"
                    type="number"
                    step="0.1"
                    min="0"
                    max="80"
                    placeholder="Auto"
                    value={customTaxRate}
                    onChange={(e) => setCustomTaxRate(e.target.value)}
                    className="tabular-nums"
                  />
                </div>
              </div>
            )}

            {taxPreview && (
              <div className="lg-panel lg-panel-compact">
                <div className="inv-card-stats tabular-nums">
                  <div className="inv-card-stat">
                    <span>Monthly Gross</span>
                    <strong>{formatCurrency(taxPreview.grossMonthly, 2, "USD")}</strong>
                  </div>
                  <div className="inv-card-stat">
                    <span>Est. Monthly Tax ({taxPreview.effectiveTaxRatePct.toFixed(1)}%)</span>
                    <strong style={{ color: "var(--pink)" }}>
                      -{formatCurrency(taxPreview.totalTaxMonthly, 2, "USD")}
                    </strong>
                  </div>
                  <div className="inv-card-stat">
                    <span>Monthly Net Take-Home</span>
                    <strong style={{ color: "var(--mint)" }}>
                      {formatCurrency(taxPreview.netMonthlyIncome, 2, "USD")}
                    </strong>
                  </div>
                </div>
              </div>
            )}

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
                {loading ? "Saving…" : isEditing ? "Save Changes" : "Add Income Stream"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
