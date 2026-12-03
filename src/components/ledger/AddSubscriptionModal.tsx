"use client";

import React, { useEffect, useState } from "react";
import {
  FinancialSubscriptionRow,
  SUBSCRIPTION_CADENCES,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
  SubscriptionCadence,
  SubscriptionCategory,
  SubscriptionStatus,
} from "@/lib/ledger/types";
import { getCurrencySymbol } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { AlertCircle, X } from "lucide-react";
import { getCategoryToneVar, getSubscriptionCategoryIcon } from "./ledgerIcons";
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

const PRESETS: Array<{
  name: string;
  amount: number;
  currency: string;
  cadence: SubscriptionCadence;
  category: SubscriptionCategory;
}> = [
  { name: "Cursor Pro", amount: 20, currency: "USD", cadence: "MONTHLY", category: "SAAS" },
  { name: "Claude Pro", amount: 20, currency: "USD", cadence: "MONTHLY", category: "SAAS" },
  { name: "ChatGPT Plus", amount: 20, currency: "USD", cadence: "MONTHLY", category: "SAAS" },
  { name: "GitHub Copilot", amount: 10, currency: "USD", cadence: "MONTHLY", category: "SAAS" },
  { name: "Spotify Premium", amount: 11.99, currency: "USD", cadence: "MONTHLY", category: "MEDIA" },
  { name: "Netflix Standard", amount: 15.49, currency: "USD", cadence: "MONTHLY", category: "MEDIA" },
  { name: "iCloud+ 2TB", amount: 9.99, currency: "USD", cadence: "MONTHLY", category: "INFRA" },
  { name: "AWS Cloud", amount: 45, currency: "USD", cadence: "MONTHLY", category: "INFRA" },
  { name: "Gym Membership", amount: 60, currency: "USD", cadence: "MONTHLY", category: "HEALTH" },
  { name: "Gazette / Substack", amount: 10, currency: "USD", cadence: "MONTHLY", category: "MEMBERSHIP" },
];

interface AddSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (sub: FinancialSubscriptionRow) => void;
  onUpdated?: (sub: FinancialSubscriptionRow) => void;
  subscriptionToEdit?: FinancialSubscriptionRow | null;
}

export const AddSubscriptionModal: React.FC<AddSubscriptionModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  onUpdated,
  subscriptionToEdit,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [cadence, setCadence] = useState<SubscriptionCadence>("MONTHLY");
  const [category, setCategory] = useState<SubscriptionCategory>("SAAS");
  const [billingDay, setBillingDay] = useState("1");
  const [nextRenewalDate, setNextRenewalDate] = useState("");
  const [status, setStatus] = useState<SubscriptionStatus>("ACTIVE");
  const [trialEndsDate, setTrialEndsDate] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!subscriptionToEdit;

  useEffect(() => {
    if (isOpen) {
      if (subscriptionToEdit) {
        setName(subscriptionToEdit.name || "");
        setAmount(subscriptionToEdit.amount != null ? String(subscriptionToEdit.amount) : "");
        setCurrency(subscriptionToEdit.currency || "USD");
        setCadence((subscriptionToEdit.cadence as SubscriptionCadence) || "MONTHLY");
        setCategory((subscriptionToEdit.category as SubscriptionCategory) || "SAAS");
        setBillingDay(subscriptionToEdit.billingDay != null ? String(subscriptionToEdit.billingDay) : "1");
        setNextRenewalDate(subscriptionToEdit.nextRenewalDate || "");
        setStatus((subscriptionToEdit.status as SubscriptionStatus) || "ACTIVE");
        setTrialEndsDate(subscriptionToEdit.trialEndsDate || "");
        setUrl(subscriptionToEdit.url || "");
        setNotes(subscriptionToEdit.notes || "");
      } else {
        setName("");
        setAmount("");
        setCurrency("USD");
        setCadence("MONTHLY");
        setCategory("SAAS");
        setBillingDay("1");
        setNextRenewalDate("");
        setStatus("ACTIVE");
        setTrialEndsDate("");
        setUrl("");
        setNotes("");
      }
      setError(null);
    }
  }, [isOpen, subscriptionToEdit]);

  if (!isOpen) return null;

  const handleApplyPreset = (p: (typeof PRESETS)[number]) => {
    playSound.click();
    setName(p.name);
    setAmount(String(p.amount));
    setCurrency(p.currency);
    setCadence(p.cadence);
    setCategory(p.category);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (!name.trim() || amount === "" || Number.isNaN(parsedAmount) || parsedAmount < 0) {
      setError("Provide a valid subscription name and non-negative amount.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      playSound.click();

      const endpoint = isEditing
        ? `/api/financial/subscriptions/${subscriptionToEdit.id}`
        : "/api/financial/subscriptions";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          amount: parsedAmount,
          currency,
          cadence,
          category,
          billingDay: parseInt(billingDay, 10) || 1,
          nextRenewalDate: nextRenewalDate || null,
          status,
          trialEndsDate: status === "TRIAL" ? trialEndsDate || null : null,
          url: url.trim() || null,
          notes: notes.trim() || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to save subscription");
      }

      const saved: FinancialSubscriptionRow = data.subscription || data;
      playSound.fileIt();

      if (isEditing && onUpdated) {
        onUpdated(saved);
      } else {
        onCreated(saved);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save subscription");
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
            {isEditing ? "Edit Subscription" : "Add Subscription"}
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
          {!isEditing && (
            <div className="ledger-presets-section">
              <div className="ledger-presets-label">Quick Presets</div>
              <div className="lg-filter-pills">
                {PRESETS.map((p) => {
                  const Icon = getSubscriptionCategoryIcon(p.category);
                  const toneVar = getCategoryToneVar(p.category);
                  return (
                    <button
                      key={p.name}
                      type="button"
                      className="lg-filter-pill"
                      onClick={() => handleApplyPreset(p)}
                    >
                      <Icon size={12} strokeWidth={2} style={{ color: toneVar }} aria-hidden="true" />
                      <span>{p.name}</span>
                      <span className="lg-inline-meta tabular-nums">${p.amount}</span>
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
            <div className="ledger-field">
              <label htmlFor="sub-name">Service or Subscription Name</label>
              <input
                id="sub-name"
                type="text"
                placeholder="e.g. Cursor Pro, Spotify, iCloud+"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="ledger-form-row ledger-form-row-3">
              <div className="ledger-field">
                <label htmlFor="sub-amount">Amount ({currSym})</label>
                <input
                  id="sub-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="19.99"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="tabular-nums"
                  required
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="sub-currency">Currency</label>
                <select
                  id="sub-currency"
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
                <label htmlFor="sub-cadence">Billing Cycle</label>
                <select
                  id="sub-cadence"
                  value={cadence}
                  onChange={(e) => setCadence(e.target.value as SubscriptionCadence)}
                >
                  {SUBSCRIPTION_CADENCES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ledger-form-row ledger-form-row-2">
              <div className="ledger-field">
                <label htmlFor="sub-category">Category</label>
                <select
                  id="sub-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SubscriptionCategory)}
                >
                  {SUBSCRIPTION_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ledger-field">
                <label htmlFor="sub-status">Status</label>
                <select
                  id="sub-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
                >
                  {SUBSCRIPTION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ledger-form-row ledger-form-row-2">
              <div className="ledger-field">
                <label htmlFor="sub-billing-day">Billing Day (1–31)</label>
                <input
                  id="sub-billing-day"
                  type="number"
                  min="1"
                  max="31"
                  value={billingDay}
                  onChange={(e) => setBillingDay(e.target.value)}
                  className="tabular-nums"
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="sub-next-renewal">Next Renewal Date (Optional)</label>
                <input
                  id="sub-next-renewal"
                  type="date"
                  value={nextRenewalDate}
                  onChange={(e) => setNextRenewalDate(e.target.value)}
                />
              </div>
            </div>

            {status === "TRIAL" && (
              <div className="ledger-field">
                <label htmlFor="sub-trial-end">Trial Expiration Date</label>
                <input
                  id="sub-trial-end"
                  type="date"
                  value={trialEndsDate}
                  onChange={(e) => setTrialEndsDate(e.target.value)}
                />
              </div>
            )}

            <div className="ledger-form-row ledger-form-row-2">
              <div className="ledger-field">
                <label htmlFor="sub-url">Cancellation / Billing URL</label>
                <input
                  id="sub-url"
                  type="url"
                  placeholder="https://..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </div>

              <div className="ledger-field">
                <label htmlFor="sub-notes">Notes</label>
                <input
                  id="sub-notes"
                  type="text"
                  placeholder="Plan tier, seats, or reminder"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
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
                {loading ? "Saving…" : isEditing ? "Save Changes" : "Add Subscription"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
