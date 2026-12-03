"use client";

import React, { useEffect, useState } from "react";
import {
  FinancialAssetRow,
  FinancialInvestmentRow,
  INVESTMENT_ASSET_TYPES,
  INVESTMENT_CADENCES,
  INVESTMENT_STATUSES,
  INVESTMENT_THEMES,
  InvestmentAssetType,
  InvestmentCadence,
} from "@/lib/ledger/types";
import { playSound } from "@/lib/sound";
import { getCurrencySymbol } from "@/lib/ledger/formatters";
import { encodeAccrualNotes, parseAccrualNotes } from "@/lib/ledger/investmentAccrual";
import { AlertCircle, X } from "lucide-react";
import { getCategoryToneVar, getInvestmentCategoryIcon } from "./ledgerIcons";
import { useModalDialog } from "./useModalDialog";

const CURRENCY_OPTIONS = [
  { code: "INR", label: "₹ INR" },
  { code: "USD", label: "$ USD" },
  { code: "EUR", label: "€ EUR" },
  { code: "GBP", label: "£ GBP" },
  { code: "JPY", label: "¥ JPY" },
  { code: "CAD", label: "CA$ CAD" },
  { code: "AUD", label: "A$ AUD" },
  { code: "SGD", label: "S$ SGD" },
];

export interface InvestmentPrefill {
  name?: string;
  amount?: number;
  currency?: string;
  assetType?: InvestmentAssetType;
}

interface AddInvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (
    investment: FinancialInvestmentRow & { syncedAsset?: FinancialAssetRow | null }
  ) => void;
  onUpdated: (
    investment: FinancialInvestmentRow & { syncedAsset?: FinancialAssetRow | null }
  ) => void;
  investmentToEdit: FinancialInvestmentRow | null;
  prefill?: InvestmentPrefill | null;
}

const PRESETS: Array<{
  name: string;
  assetType: InvestmentAssetType;
  amount: number;
  currency: string;
  cadence: InvestmentCadence;
  expectedReturnRate: number;
  platform: string;
}> = [
  {
    name: "Digital Gold SIP",
    assetType: "GOLD_PRECIOUS_METALS",
    amount: 1000,
    currency: "INR",
    cadence: "MONTHLY",
    expectedReturnRate: 12.0,
    platform: "CRED / Jar",
  },
  {
    name: "Nifty 50 Index SIP",
    assetType: "STOCKS_ETF",
    amount: 5000,
    currency: "INR",
    cadence: "MONTHLY",
    expectedReturnRate: 13.0,
    platform: "Groww / Zerodha",
  },
  {
    name: "Flexi-Cap Mutual Fund",
    assetType: "MUTUAL_FUND",
    amount: 3000,
    currency: "INR",
    cadence: "MONTHLY",
    expectedReturnRate: 14.0,
    platform: "Coin / MFCentral",
  },
  {
    name: "Vanguard S&P 500 (VOO)",
    assetType: "STOCKS_ETF",
    amount: 500,
    currency: "USD",
    cadence: "MONTHLY",
    expectedReturnRate: 10.0,
    platform: "Vanguard",
  },
  {
    name: "Roth IRA Index Allocation",
    assetType: "RETIREMENT",
    amount: 400,
    currency: "USD",
    cadence: "MONTHLY",
    expectedReturnRate: 8.5,
    platform: "Schwab",
  },
  {
    name: "Bitcoin / ETH Weekly DCA",
    assetType: "CRYPTO",
    amount: 100,
    currency: "USD",
    cadence: "WEEKLY",
    expectedReturnRate: 15.0,
    platform: "Coinbase",
  },
];

export const AddInvestmentModal: React.FC<AddInvestmentModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  onUpdated,
  investmentToEdit,
  prefill,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [name, setName] = useState("");
  const [assetType, setAssetType] = useState<InvestmentAssetType>("STOCKS_ETF");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [cadence, setCadence] = useState<InvestmentCadence>("MONTHLY");
  const [investmentDay, setInvestmentDay] = useState(1);
  const [platform, setPlatform] = useState("");
  const [expectedReturnRate, setExpectedReturnRate] = useState("10.0");
  const [currentValuation, setCurrentValuation] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (investmentToEdit) {
      setName(investmentToEdit.name);
      setAssetType((investmentToEdit.assetType as InvestmentAssetType) || "STOCKS_ETF");
      setAmount(investmentToEdit.amount != null ? String(investmentToEdit.amount) : "");
      setCurrency(investmentToEdit.currency || "INR");
      setCadence((investmentToEdit.cadence as InvestmentCadence) || "MONTHLY");
      setInvestmentDay(investmentToEdit.investmentDay || 1);
      setPlatform(investmentToEdit.platform || "");
      setExpectedReturnRate(
        investmentToEdit.expectedReturnRate != null
          ? String(investmentToEdit.expectedReturnRate)
          : "8.0"
      );
      setCurrentValuation(
        investmentToEdit.currentValuation != null
          ? String(investmentToEdit.currentValuation)
          : ""
      );
      setStatus(investmentToEdit.status || "ACTIVE");
      setNotes(parseAccrualNotes(investmentToEdit.notes).userNote);
    } else {
      setName(prefill?.name || "");
      setAssetType(prefill?.assetType || "STOCKS_ETF");
      setAmount(prefill?.amount != null ? String(prefill.amount) : "");
      setCurrency(prefill?.currency || "INR");
      setCadence("MONTHLY");
      setInvestmentDay(1);
      setPlatform("");
      setExpectedReturnRate("10.0");
      setCurrentValuation("");
      setStatus("ACTIVE");
      setNotes("");
    }
    setError(null);
  }, [investmentToEdit, prefill, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Enter a name for this recurring investment.");
      return;
    }
    const parsedAmount = parseFloat(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a recurring contribution amount greater than zero.");
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const cleanNote = notes.trim();
      let notesPayload: string | null = cleanNote || null;
      if (investmentToEdit) {
        const { lastAccruedMonth, lastExecutedAt } = parseAccrualNotes(investmentToEdit.notes);
        notesPayload =
          lastAccruedMonth || lastExecutedAt
            ? encodeAccrualNotes(cleanNote, lastAccruedMonth, lastExecutedAt)
            : cleanNote || null;
      }

      const payload = {
        name: name.trim(),
        assetType,
        amount: parsedAmount,
        currency,
        cadence,
        investmentDay: parseInt(investmentDay.toString(), 10) || 1,
        platform: platform.trim() || null,
        expectedReturnRate:
          expectedReturnRate !== "" ? parseFloat(expectedReturnRate) : null,
        currentValuation:
          currentValuation !== "" ? parseFloat(currentValuation) : null,
        status,
        notes: notesPayload,
      };

      const url = investmentToEdit
        ? `/api/financial/investments/${investmentToEdit.id}`
        : "/api/financial/investments";
      const method = investmentToEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const saved = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(saved.error || "Failed to save investment");
      }

      const normalized: FinancialInvestmentRow & {
        syncedAsset?: FinancialAssetRow | null;
      } = saved.investment
        ? { ...saved.investment, syncedAsset: saved.syncedAsset ?? null }
        : saved;

      playSound.fileIt();
      if (investmentToEdit) {
        onUpdated(normalized);
      } else {
        onCreated(normalized);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save investment");
    } finally {
      setSaving(false);
    }
  };

  const handleApplyPreset = (p: (typeof PRESETS)[number]) => {
    playSound.click();
    setName(p.name);
    setAssetType(p.assetType);
    setAmount(String(p.amount));
    setCurrency(p.currency);
    setCadence(p.cadence);
    setExpectedReturnRate(String(p.expectedReturnRate));
    setPlatform(p.platform);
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
          <h2 id={titleId} className="ledger-modal-title">
            {investmentToEdit ? "Edit Investment Plan" : "Add Recurring Investment"}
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
          {!investmentToEdit && (
            <div className="ledger-presets-section">
              <div className="ledger-presets-label">Quick Presets</div>
              <div className="lg-filter-pills">
                {PRESETS.map((p) => {
                  const Icon = getInvestmentCategoryIcon(p.assetType);
                  const toneVar = getCategoryToneVar(p.assetType);
                  return (
                    <button
                      key={p.name}
                      type="button"
                      className="lg-filter-pill"
                      onClick={() => handleApplyPreset(p)}
                    >
                      <Icon size={12} strokeWidth={2} style={{ color: toneVar }} aria-hidden="true" />
                      <span>{p.name}</span>
                      <span className="lg-inline-meta tabular-nums">
                        {getCurrencySymbol(p.currency)}
                        {p.amount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div className="lg-inline-banner lg-inline-banner-error" role="alert">
              <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="ledger-form">
            <div className="ledger-form-row ledger-form-row-2">
              <div className="ledger-field">
                <label htmlFor="inv-name">Investment / SIP Name</label>
                <input
                  id="inv-name"
                  type="text"
                  placeholder="e.g. Vanguard VOO, Nifty 50 SIP"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="inv-type">Asset Class</label>
                <select
                  id="inv-type"
                  value={assetType}
                  onChange={(e) => setAssetType(e.target.value as InvestmentAssetType)}
                >
                  {INVESTMENT_ASSET_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {INVESTMENT_THEMES[t].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ledger-form-row ledger-form-row-3">
              <div className="ledger-field">
                <label htmlFor="inv-amount">Contribution ({currSym})</label>
                <input
                  id="inv-amount"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="500"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="tabular-nums"
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="inv-currency">Currency</label>
                <select
                  id="inv-currency"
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
                <label htmlFor="inv-cadence">Cadence</label>
                <select
                  id="inv-cadence"
                  value={cadence}
                  onChange={(e) => setCadence(e.target.value as InvestmentCadence)}
                >
                  {INVESTMENT_CADENCES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ledger-form-row ledger-form-row-3">
              <div className="ledger-field">
                <label htmlFor="inv-day">Execution Day (1–31)</label>
                <input
                  id="inv-day"
                  type="number"
                  min="1"
                  max="31"
                  value={investmentDay}
                  onChange={(e) => setInvestmentDay(parseInt(e.target.value, 10) || 1)}
                  className="tabular-nums"
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="inv-platform">Platform / Broker</label>
                <input
                  id="inv-platform"
                  type="text"
                  placeholder="e.g. Groww, Vanguard, CRED"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="inv-return">Expected CAGR (%)</label>
                <input
                  id="inv-return"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  placeholder="10.0"
                  value={expectedReturnRate}
                  onChange={(e) => setExpectedReturnRate(e.target.value)}
                  className="tabular-nums"
                />
              </div>
            </div>

            <div className="ledger-form-row ledger-form-row-2">
              <div className="ledger-field">
                <label htmlFor="inv-valuation">Current Accumulated Corpus ({currSym})</label>
                <input
                  id="inv-valuation"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="Optional starting corpus"
                  value={currentValuation}
                  onChange={(e) => setCurrentValuation(e.target.value)}
                  className="tabular-nums"
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="inv-status">Status</label>
                <select
                  id="inv-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {INVESTMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ledger-field">
              <label htmlFor="inv-notes">Notes &amp; Strategy Goals</label>
              <textarea
                id="inv-notes"
                rows={2}
                placeholder="e.g. Core equity index allocation, auto-debit on the 1st"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="ledger-modal-footer">
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-ledger btn-ledger-primary"
                disabled={saving}
              >
                {saving
                  ? "Saving…"
                  : investmentToEdit
                    ? "Save Changes"
                    : "Add Investment Plan"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
