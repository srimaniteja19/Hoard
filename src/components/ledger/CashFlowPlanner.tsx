"use client";

import React, { useMemo, useState } from "react";
import {
  CashFlowSummary,
  FinancialIncomeRow,
  IncomeCadence,
} from "@/lib/ledger/types";
import { normalizeIncomeToMonthly } from "@/lib/ledger/cashFlow";
import { calculateIncomeTax } from "@/lib/ledger/taxCalculator";
import { formatCurrency, formatSignedCurrency } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { CashFlowVelocityWaterfall } from "./charts/CashFlowVelocityWaterfall";
import {
  AlertCircle,
  Briefcase,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  TrendingUp,
} from "lucide-react";

interface CashFlowPlannerProps {
  incomes: FinancialIncomeRow[];
  cashFlow: CashFlowSummary;
  currency?: string;
  investmentCurrency?: string;
  onAddIncome: () => void;
  onEditIncome: (income: FinancialIncomeRow) => void;
  onUpdateIncome: (income: FinancialIncomeRow) => void;
  onDeleteIncome: (id: string) => void;
}

const INCOME_CATEGORY_LABELS: Record<string, string> = {
  SALARY: "Salary",
  FREELANCE: "Freelance / Consulting",
  SIDE_HUSTLE: "Side Hustle",
  DIVIDENDS: "Dividends & Yield",
  RENTAL: "Rental Income",
  OTHER: "Other Income",
};

const CADENCE_LABELS: Record<string, string> = {
  MONTHLY: "Monthly",
  BIWEEKLY: "Biweekly",
  SEMI_MONTHLY: "Semi-Monthly",
  WEEKLY: "Weekly",
  ANNUAL: "Annual",
};

export const CashFlowPlanner: React.FC<CashFlowPlannerProps> = ({
  incomes,
  cashFlow,
  currency = "USD",
  investmentCurrency = "INR",
  onAddIncome,
  onEditIncome,
  onUpdateIncome,
  onDeleteIncome,
}) => {
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "PAUSED">("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredIncomes = useMemo(() => {
    return incomes.filter((inc) => {
      if (statusFilter === "ACTIVE" && !inc.isActive) return false;
      if (statusFilter === "PAUSED" && inc.isActive) return false;
      return true;
    });
  }, [incomes, statusFilter]);

  const handleToggleActive = async (income: FinancialIncomeRow) => {
    setActionError(null);
    playSound.click();
    try {
      setBusyId(income.id);
      const res = await fetch(`/api/financial/incomes/${income.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !income.isActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update income status");
      }
      onUpdateIncome(data.income || data);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update income status");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (income: FinancialIncomeRow) => {
    setActionError(null);
    playSound.click();
    try {
      setBusyId(income.id);
      const res = await fetch(`/api/financial/incomes/${income.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to delete income source");
      }
      playSound.bury();
      onDeleteIncome(income.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete income source");
    } finally {
      setBusyId(null);
    }
  };

  const surplusPositive = cashFlow.monthlyNetSurplus >= 0;

  return (
    <div className="lg-book-root">
      {/* 4-Cell Hard-Ruled Cash Flow Hero Band */}
      <section className="lg-hero-band lg-hero-band--4" aria-label="Monthly cash flow summary">
        <div className="lg-hero-cell lg-hero-plate--cyan">
          <span className="lg-cell-label">Monthly Net Take-Home</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(cashFlow.monthlyNetTakeHome, 0, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>
              {formatCurrency(cashFlow.monthlyGrossIncome, 0, currency)} gross ·{" "}
              {formatCurrency(cashFlow.monthlyTaxWithholding, 0, currency)} tax
            </span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--paper">
          <span className="lg-cell-label">Fixed Monthly Outflow</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(cashFlow.totalFixedOutflow, 0, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>
              Subs {formatCurrency(cashFlow.monthlySubscriptions, 0, currency)} · Debt{" "}
              {formatCurrency(cashFlow.monthlyDebtMinimums, 0, currency)}
            </span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--paper">
          <span className="lg-cell-label">Unallocated Surplus</span>
          <div
            className={`lg-hero-num lg-hero-num--med tabular-nums ${
              surplusPositive ? "is-pos" : "is-neg"
            }`}
          >
            {formatSignedCurrency(cashFlow.monthlyNetSurplus, 0, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>
              Savings {cashFlow.savingsRatePct.toFixed(1)}% · Velocity{" "}
              {cashFlow.wealthVelocityPct.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--ink">
          <span className="lg-cell-label lg-cell-label--accent">Cash Runway &amp; Intake</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {cashFlow.runwayMonths >= 99 ? "99+ mo" : `${cashFlow.runwayMonths.toFixed(1)} mo`}
          </div>
          <div className="lg-cell-foot tabular-nums" style={{ justifyContent: "space-between", width: "100%" }}>
            <span>{formatCurrency(cashFlow.liquidCashTotal, 0, currency)} liquid</span>
            <button
              type="button"
              className="btn-ledger btn-ledger-primary btn-ledger-sm"
              onClick={() => {
                playSound.click();
                onAddIncome();
              }}
            >
              <Plus size={13} strokeWidth={2} aria-hidden="true" />
              Add Income
            </button>
          </div>
        </div>
      </section>

      {actionError && (
        <div className="ledger-alert-banner is-error" role="alert">
          <div className="ledger-alert-banner__left">
            <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            className="lg-inline-banner-dismiss"
            onClick={() => setActionError(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Flush Cash Flow Velocity Waterfall */}
      <div className="lg-band-flush">
        <CashFlowVelocityWaterfall
          cashFlow={cashFlow}
          incomes={incomes}
          currency={currency}
          investmentCurrency={investmentCurrency}
        />
      </div>

      {/* Flush Filter Bar */}
      <div className="lg-subbar">
        <div className="lg-segmented" role="group" aria-label="Filter income streams">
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
              {status === "ALL" ? "All Streams" : status === "ACTIVE" ? "Active" : "Paused"}
            </button>
          ))}
        </div>

        <div className="sub-toolbar-group">
          <span className="lg-panel-badge tabular-nums">
            {filteredIncomes.length} shown · {incomes.length} total
          </span>
          <button
            type="button"
            className="btn-ledger btn-ledger-primary"
            onClick={() => {
              playSound.click();
              onAddIncome();
            }}
          >
            <Plus size={14} strokeWidth={2} aria-hidden="true" />
            Add Income Stream
          </button>
        </div>
      </div>

      {/* Section Head */}
      <div className="lg-band-head">
        <h3 className="lg-band-head__title">Income Streams</h3>
        <span className="lg-panel-badge tabular-nums">
          {filteredIncomes.length} active schedules
        </span>
      </div>

      {/* Zero-Gap Folio Grid */}
      {filteredIncomes.length === 0 ? (
        <div className="lg-folio-empty-pad">
          <div className="lg-empty-state">
            <TrendingUp size={24} strokeWidth={1.75} aria-hidden="true" />
            <p className="lg-empty-title">No income streams recorded</p>
            <p className="lg-empty-copy">
              Add salary, freelance retainers, dividends, or rental cash flows with optional tax estimation to calculate true net surplus and runway.
            </p>
            <button type="button" className="btn-ledger btn-ledger-primary" onClick={onAddIncome}>
              <Plus size={14} strokeWidth={2} aria-hidden="true" />
              Add First Income
            </button>
          </div>
        </div>
      ) : (
        <div className="lg-folio-grid">
          {filteredIncomes.map((inc) => {
            const monthlyGross = normalizeIncomeToMonthly(
              inc.amount,
              inc.cadence as IncomeCadence
            );
            const taxResult = calculateIncomeTax({
              amount: inc.amount,
              cadence: inc.cadence as IncomeCadence,
              isPreTax: inc.isPreTax,
              country: inc.country || "US",
              region: inc.region || undefined,
              customTaxRate: inc.customTaxRate ?? undefined,
            });
            const monthlyNet = taxResult.netMonthlyIncome;
            const monthlyTax = taxResult.totalTaxMonthly;

            return (
              <article
                key={inc.id}
                className={`lg-folio-cell ${!inc.isActive ? "is-paused" : ""}`}
              >
                <div className="sub-card-top">
                  <div className="sub-card-identity">
                    <span
                      className="lg-icon-badge lg-icon-badge-lg"
                      style={{
                        borderColor: "color-mix(in srgb, var(--mint) 45%, var(--border-ink))",
                        backgroundColor: "color-mix(in srgb, var(--mint) 20%, var(--card))",
                        color: "var(--ink)",
                      }}
                    >
                      <Briefcase size={16} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <div className="sub-card-title-group">
                      <div className="sub-card-name">{inc.name}</div>
                      <div className="sub-card-meta">
                        <span>{INCOME_CATEGORY_LABELS[inc.category] || inc.category}</span>
                        <span>· {CADENCE_LABELS[inc.cadence] || inc.cadence}</span>
                      </div>
                    </div>
                  </div>

                  <div className="sub-card-amount-wrap tabular-nums">
                    <div className="sub-card-amount">{formatCurrency(monthlyNet, 2, currency)}</div>
                    <div className="sub-card-cadence">/mo net</div>
                  </div>
                </div>

                <div className="lg-folio-metrics tabular-nums">
                  <div className="lg-folio-metrics__cell">
                    <span>Entered</span>
                    <strong>
                      {formatCurrency(inc.amount, 2, currency)}{" "}
                      {inc.isPreTax ? "(pre-tax)" : "(post-tax)"}
                    </strong>
                  </div>
                  <div className="lg-folio-metrics__cell">
                    <span>Monthly Gross</span>
                    <strong>{formatCurrency(monthlyGross, 2, currency)}</strong>
                  </div>
                  <div className="lg-folio-metrics__cell">
                    <span>Est. Tax</span>
                    <strong className={monthlyTax > 0 ? "is-neg" : undefined}>
                      {formatCurrency(monthlyTax, 2, currency)}
                    </strong>
                  </div>
                </div>

                <div className="sub-card-badges">
                  <span className={`lg-pill ${inc.isActive ? "lg-pill-mint" : "lg-pill-muted"}`}>
                    {inc.isActive ? "Active" : "Paused"}
                  </span>
                  {inc.isPreTax ? (
                    <span className="lg-pill lg-pill-cyan">
                      {inc.country || "US"}
                      {inc.region ? ` · ${inc.region}` : ""} ·{" "}
                      {taxResult.effectiveTaxRatePct.toFixed(1)}% eff. tax
                    </span>
                  ) : (
                    <span className="lg-pill">Net direct</span>
                  )}
                </div>

                <div className="sub-card-actions">
                  <button
                    type="button"
                    className="btn-ledger btn-ledger-secondary btn-ledger-sm"
                    disabled={busyId === inc.id}
                    onClick={() => handleToggleActive(inc)}
                  >
                    {inc.isActive ? (
                      <>
                        <Pause size={13} strokeWidth={2} aria-hidden="true" />
                        Pause Stream
                      </>
                    ) : (
                      <>
                        <Play size={13} strokeWidth={2} aria-hidden="true" />
                        Resume Stream
                      </>
                    )}
                  </button>

                  <div className="sub-card-icon-actions">
                    <button
                      type="button"
                      className="btn-ledger-icon"
                      title="Edit income"
                      aria-label={`Edit ${inc.name}`}
                      onClick={() => {
                        playSound.click();
                        onEditIncome(inc);
                      }}
                    >
                      <Pencil size={14} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn-ledger-icon btn-ledger-icon-danger"
                      disabled={busyId === inc.id}
                      title="Delete income"
                      aria-label={`Delete ${inc.name}`}
                      onClick={() => handleDelete(inc)}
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
    </div>
  );
};
