"use client";

import React, { useEffect, useState } from "react";
import {
  ASSET_CATEGORIES,
  AssetCategory,
  FinancialAssetRow,
} from "@/lib/ledger/types";
import {
  cleanNotesText,
  getAssetCurrency,
  getCurrencySymbol,
} from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { AlertCircle, X } from "lucide-react";
import { useModalDialog } from "./useModalDialog";

const CURRENCY_OPTIONS = [
  { code: "USD", label: "$ USD" },
  { code: "INR", label: "₹ INR" },
  { code: "EUR", label: "€ EUR" },
  { code: "GBP", label: "£ GBP" },
  { code: "CAD", label: "CA$ CAD" },
  { code: "AUD", label: "A$ AUD" },
  { code: "SGD", label: "S$ SGD" },
  { code: "JPY", label: "¥ JPY" },
];

export interface AssetPrefill {
  name?: string;
  value?: number;
  currency?: string;
  category?: AssetCategory;
}

interface AddAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (asset: FinancialAssetRow) => void;
  onUpdated?: (asset: FinancialAssetRow) => void;
  assetToEdit?: FinancialAssetRow | null;
  prefill?: AssetPrefill | null;
}

export const AddAssetModal: React.FC<AddAssetModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  onUpdated,
  assetToEdit,
  prefill,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<AssetCategory>("CASH_CHECKING");
  const [value, setValue] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [institution, setInstitution] = useState("");
  const [expectedYield, setExpectedYield] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!assetToEdit;

  useEffect(() => {
    if (isOpen) {
      if (assetToEdit) {
        setName(assetToEdit.name || "");
        setCategory((assetToEdit.category as AssetCategory) || "CASH_CHECKING");
        setValue(assetToEdit.value != null ? String(assetToEdit.value) : "");
        setCurrency(getAssetCurrency(assetToEdit, "USD"));
        setInstitution(assetToEdit.institution || "");
        setExpectedYield(
          assetToEdit.expectedYield != null ? String(assetToEdit.expectedYield) : ""
        );
        setNotes(cleanNotesText(assetToEdit.notes));
      } else {
        setName(prefill?.name || "");
        setCategory(prefill?.category || "CASH_CHECKING");
        setValue(prefill?.value != null ? String(prefill.value) : "");
        setCurrency(prefill?.currency || "USD");
        setInstitution("");
        setExpectedYield("");
        setNotes("");
      }
      setError(null);
    }
  }, [isOpen, assetToEdit, prefill]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = parseFloat(value);
    if (!name.trim() || value === "" || Number.isNaN(numericVal) || numericVal < 0) {
      setError("Provide a valid Account Name and non-negative valuation.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      playSound.click();

      const cleanNote = cleanNotesText(notes);
      const taggedNotes =
        currency !== "USD"
          ? `${cleanNote} [currency:${currency}]`.trim()
          : cleanNote || null;

      const url = isEditing
        ? `/api/financial/assets/${assetToEdit.id}`
        : "/api/financial/assets";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category,
          value: numericVal,
          institution: institution.trim() || null,
          expectedYield: expectedYield !== "" ? parseFloat(expectedYield) : null,
          notes: taggedNotes,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to save asset");
      }

      const savedAsset: FinancialAssetRow = data.asset || data;
      playSound.fileIt();

      if (isEditing && onUpdated) {
        onUpdated(savedAsset);
      } else {
        onCreated(savedAsset);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save asset");
    } finally {
      setLoading(false);
    }
  };

  const currSym = getCurrencySymbol(currency);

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
            {isEditing ? "Edit Asset Account" : "Add Asset / Holding"}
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
                <label htmlFor="asset-name">Account or Holding Name</label>
                <input
                  id="asset-name"
                  type="text"
                  placeholder="e.g. Wealthfront HYSA, Vanguard Brokerage"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="asset-category">Asset Class</label>
                <select
                  id="asset-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AssetCategory)}
                >
                  {ASSET_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ledger-form-row ledger-form-row-3">
              <div className="ledger-field">
                <label htmlFor="asset-value">Current Balance ({currSym})</label>
                <input
                  id="asset-value"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="10000.00"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="tabular-nums"
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="asset-currency">Currency</label>
                <select
                  id="asset-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ledger-field">
                <label htmlFor="asset-yield">Expected APY / Yield (%)</label>
                <input
                  id="asset-yield"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  placeholder="e.g. 4.50"
                  value={expectedYield}
                  onChange={(e) => setExpectedYield(e.target.value)}
                  className="tabular-nums"
                />
              </div>
            </div>

            <div className="ledger-field">
              <label htmlFor="asset-institution">Institution / Platform (Optional)</label>
              <input
                id="asset-institution"
                type="text"
                placeholder="e.g. Fidelity, HDFC, Vanguard, Ledger"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
              />
            </div>

            <div className="ledger-field">
              <label htmlFor="asset-notes">Notes (Optional)</label>
              <textarea
                id="asset-notes"
                rows={2}
                placeholder="Custody details, liquidity lock-in, or target allocation notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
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
                {loading ? "Saving…" : isEditing ? "Save Changes" : "Add Asset"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
