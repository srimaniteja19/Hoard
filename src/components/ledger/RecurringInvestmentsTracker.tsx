"use client";

import React, { useMemo, useState } from "react";
import {
  FinancialAssetRow,
  FinancialInvestmentRow,
  InvestmentAssetType,
  InvestmentCadence,
  INVESTMENT_THEMES,
} from "@/lib/ledger/types";
import { normalizeInvestmentCadenceToMonthly } from "@/lib/ledger/investmentMetrics";
import { getNextAccrualDate, parseAccrualNotes } from "@/lib/ledger/investmentAccrual";
import { formatCurrency } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { InvestmentRealtimeAnalysis } from "./InvestmentRealtimeAnalysis";
import { getCategoryToneVar, getInvestmentCategoryIcon } from "./ledgerIcons";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Coins,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Zap,
} from "lucide-react";

interface RecurringInvestmentsTrackerProps {
  investments: FinancialInvestmentRow[];
  currency?: string;
  onAddInvestment: () => void;
  onEditInvestment: (inv: FinancialInvestmentRow) => void;
  onUpdateInvestment: (
    inv: FinancialInvestmentRow & { syncedAsset?: FinancialAssetRow | null }
  ) => void;
  onDeleteInvestment: (id: string) => void;
}

const CADENCE_LABELS: Record<string, string> = {
  DAILY: "Daily",
  WEEKLY: "Weekly",
  BIWEEKLY: "Biweekly",
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  ANNUAL: "Annual",
};

export const RecurringInvestmentsTracker: React.FC<RecurringInvestmentsTrackerProps> = ({
  investments,
  currency = "INR",
  onAddInvestment,
  onEditInvestment,
  onUpdateInvestment,
  onDeleteInvestment,
}) => {
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "PAUSED">("ALL");
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [executingId, setExecutingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const assetTypesPresent = useMemo(() => {
    const seen = new Set<string>();
    investments.forEach((inv) => {
      if (inv.assetType) seen.add(inv.assetType);
    });
    return Array.from(seen);
  }, [investments]);

  const filteredInvestments = useMemo(() => {
    return investments.filter((inv) => {
      if (statusFilter === "ACTIVE" && inv.status !== "ACTIVE") return false;
      if (statusFilter === "PAUSED" && inv.status !== "PAUSED") return false;
      if (selectedType !== "ALL" && inv.assetType !== selectedType) return false;
      return true;
    });
  }, [investments, statusFilter, selectedType]);

  const handleExecuteSIP = async (inv: FinancialInvestmentRow) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      setExecutingId(inv.id);
      playSound.click();
      const res = await fetch(`/api/financial/investments/${inv.id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: inv.amount }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to execute SIP contribution");
      }
      playSound.fileIt();
      onUpdateInvestment({
        ...data.investment,
        syncedAsset: data.syncedAsset ?? null,
      });
      setActionSuccess(
        `Executed ${formatCurrency(inv.amount, 2, inv.currency || currency)} contribution into ${inv.name}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to execute SIP contribution");
    } finally {
      setExecutingId(null);
    }
  };

  const handleTogglePause = async (inv: FinancialInvestmentRow) => {
    setActionError(null);
    setActionSuccess(null);
    const nextStatus = inv.status === "PAUSED" ? "ACTIVE" : "PAUSED";
    try {
      setTogglingId(inv.id);
      playSound.click();
      const res = await fetch(`/api/financial/investments/${inv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update investment status");
      }
      onUpdateInvestment({
        ...data.investment,
        syncedAsset: data.syncedAsset ?? null,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update investment status");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (inv: FinancialInvestmentRow) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      setDeletingId(inv.id);
      playSound.click();
      const res = await fetch(`/api/financial/investments/${inv.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to delete investment plan");
      }
      playSound.bury();
      onDeleteInvestment(inv.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete investment plan");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="sub-tracker-container">
      {/* Toolbar */}
      <div className="sub-toolbar">
        <div className="sub-toolbar-group">
          <div className="lg-segmented" role="group" aria-label="Filter investments by status">
            {(["ALL", "ACTIVE", "PAUSED"] as const).map((status) => (
              <button
                key={status}
                type="button"
                className={`lg-seg-btn ${statusFilter === status ? "active" : ""}`}
                onClick={() => {
                  playSound.click();
                  setStatusFilter(status);
                }}
              >
                {status === "ALL" ? "All" : status === "ACTIVE" ? "Active" : "Paused"}
              </button>
            ))}
          </div>

          {assetTypesPresent.length > 1 && (
            <div className="lg-filter-pills" role="group" aria-label="Filter by asset class">
              <button
                type="button"
                className={`lg-filter-pill ${selectedType === "ALL" ? "active" : ""}`}
                onClick={() => setSelectedType("ALL")}
              >
                All Classes
              </button>
              {assetTypesPresent.map((type) => {
                const theme = INVESTMENT_THEMES[type as keyof typeof INVESTMENT_THEMES];
                return (
                  <button
                    key={type}
                    type="button"
                    className={`lg-filter-pill ${selectedType === type ? "active" : ""}`}
                    onClick={() => setSelectedType(type)}
                  >
                    {theme ? theme.label : type}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          className="btn-ledger btn-ledger-primary"
          onClick={() => {
            playSound.click();
            onAddInvestment();
          }}
        >
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
          New SIP / Plan
        </button>
      </div>

      {actionError && (
        <div className="lg-inline-banner lg-inline-banner-error" role="alert">
          <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
          <span>{actionError}</span>
          <button
            type="button"
            className="lg-inline-banner-dismiss"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
          >
            Dismiss
          </button>
        </div>
      )}

      {actionSuccess && (
        <div className="lg-inline-banner lg-inline-banner-success" role="status">
          <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
          <span>{actionSuccess}</span>
          <button
            type="button"
            className="lg-inline-banner-dismiss"
            onClick={() => setActionSuccess(null)}
            aria-label="Dismiss notice"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Realtime Analytics & Compound Simulator */}
      <InvestmentRealtimeAnalysis investments={investments} currency={currency} />

      {/* Recurring Investment Plans List */}
      <section className="lg-panel">
        <div className="lg-panel-header">
          <div className="lg-panel-title-wrap">
            <Coins size={15} strokeWidth={2} aria-hidden="true" />
            <h3 className="lg-panel-title">Recurring SIP & Contribution Schedule</h3>
          </div>
          <span className="lg-panel-badge tabular-nums">
            {filteredInvestments.length} shown · {investments.length} total
          </span>
        </div>

        {filteredInvestments.length === 0 ? (
          <div className="lg-empty-state">
            <Coins size={24} strokeWidth={1.75} aria-hidden="true" />
            <p className="lg-empty-title">No recurring investments match your filter</p>
            <p className="lg-empty-copy">
              Track index ETFs, retirement contributions, mutual funds, or crypto DCAs to auto-project corpus growth and compound velocity.
            </p>
            <button
              type="button"
              className="btn-ledger btn-ledger-primary"
              onClick={onAddInvestment}
            >
              <Plus size={14} strokeWidth={2} aria-hidden="true" />
              Add First Plan
            </button>
          </div>
        ) : (
          <div className="sub-cards-grid">
            {filteredInvestments.map((inv) => {
              const assetKey = (inv.assetType as InvestmentAssetType) || "OTHER";
              const theme = INVESTMENT_THEMES[assetKey] || INVESTMENT_THEMES.OTHER;
              const Icon = getInvestmentCategoryIcon(inv.assetType);
              const toneVar = getCategoryToneVar(inv.assetType);
              const parsed = parseAccrualNotes(inv.notes);
              const monthlyEquiv = normalizeInvestmentCadenceToMonthly(
                inv.amount,
                inv.cadence as InvestmentCadence
              );
              const invCurrency = inv.currency || currency;
              const isPaused = inv.status === "PAUSED";
              const nextDateLabel = getNextAccrualDate(inv).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              });

              return (
                <article
                  key={inv.id}
                  className={`sub-card ${isPaused ? "is-paused" : ""}`}
                  style={{ "--card-accent": toneVar } as React.CSSProperties}
                >
                  <div className="sub-card-top">
                    <div className="sub-card-identity">
                      <span
                        className="lg-icon-badge lg-icon-badge-lg"
                        style={{
                          borderColor: `color-mix(in srgb, ${toneVar} 45%, var(--border-ink))`,
                          backgroundColor: `color-mix(in srgb, ${toneVar} 14%, var(--card))`,
                          color: "var(--ink)",
                        }}
                      >
                        <Icon size={16} strokeWidth={2} aria-hidden="true" />
                      </span>
                      <div className="sub-card-title-group">
                        <div className="sub-card-name">{inv.name}</div>
                        <div className="sub-card-meta">
                          <span>{theme.label}</span>
                          {inv.platform && <span>· {inv.platform}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="sub-card-amount-wrap tabular-nums">
                      <div className="sub-card-amount">
                        {formatCurrency(inv.amount, 2, invCurrency)}
                      </div>
                      <div className="sub-card-cadence">
                        {CADENCE_LABELS[inv.cadence] || inv.cadence}
                      </div>
                    </div>
                  </div>

                  <div className="inv-card-stats tabular-nums">
                    <div className="inv-card-stat">
                      <span>Monthly eq.</span>
                      <strong>{formatCurrency(monthlyEquiv, 2, invCurrency)}/mo</strong>
                    </div>
                    <div className="inv-card-stat">
                      <span>Corpus</span>
                      <strong>{formatCurrency(inv.currentValuation || 0, 2, invCurrency)}</strong>
                    </div>
                    <div className="inv-card-stat">
                      <span>Expected CAGR</span>
                      <strong>{(inv.expectedReturnRate || 0).toFixed(1)}%</strong>
                    </div>
                  </div>

                  <div className="sub-card-badges">
                    <span className={`lg-pill ${isPaused ? "lg-pill-muted" : "lg-pill-mint"}`}>
                      {isPaused ? "Paused" : "Active"}
                    </span>
                    {!isPaused && (
                      <span className="lg-pill lg-pill-cyan">
                        <RefreshCw size={11} strokeWidth={2} aria-hidden="true" />
                        Day {inv.investmentDay || 1}
                        {parsed.lastAccruedMonth ? ` · Last ${parsed.lastAccruedMonth}` : ""}
                      </span>
                    )}
                    <span className="lg-pill">
                      <Calendar size={11} strokeWidth={2} aria-hidden="true" />
                      Next: {nextDateLabel}
                    </span>
                    {inv.targetAssetId && (
                      <span className="lg-pill lg-pill-violet">Synced to Net Worth</span>
                    )}
                  </div>

                  {parsed.userNote && (
                    <p className="sub-card-notes">{parsed.userNote}</p>
                  )}

                  <div className="sub-card-actions">
                    <button
                      type="button"
                      className="btn-ledger btn-ledger-primary btn-ledger-sm"
                      onClick={() => handleExecuteSIP(inv)}
                      disabled={executingId === inv.id}
                      title="Record one contribution now and sync Net Worth"
                    >
                      <Zap size={13} strokeWidth={2} aria-hidden="true" />
                      {executingId === inv.id ? "Executing…" : "Execute SIP"}
                    </button>

                    <div className="sub-card-icon-actions">
                      <button
                        type="button"
                        className="btn-ledger-icon"
                        onClick={() => handleTogglePause(inv)}
                        disabled={togglingId === inv.id}
                        title={isPaused ? "Resume investment" : "Pause investment"}
                        aria-label={isPaused ? `Resume ${inv.name}` : `Pause ${inv.name}`}
                      >
                        {isPaused ? (
                          <Play size={14} strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Pause size={14} strokeWidth={2} aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        className="btn-ledger-icon"
                        onClick={() => {
                          playSound.click();
                          onEditInvestment(inv);
                        }}
                        title="Edit plan"
                        aria-label={`Edit ${inv.name}`}
                      >
                        <Pencil size={14} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn-ledger-icon btn-ledger-icon-danger"
                        onClick={() => handleDelete(inv)}
                        disabled={deletingId === inv.id}
                        title="Delete plan"
                        aria-label={`Delete ${inv.name}`}
                      >
                        <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
