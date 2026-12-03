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
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  DollarSign,
  Landmark,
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
    <div className="sub-tracker-container">
      {/* Toolbar */}
      <div className="sub-toolbar">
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

      {actionError && (
        <div className="lg-inline-banner lg-inline-banner-error" role="alert">
          <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
          <span>{actionError}</span>
          <button
            type="button"
            className="lg-inline-banner-dismiss"
            onClick={() => setActionError(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="lg-stats-grid lg-stats-grid-4">
        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Monthly Net Take-Home</span>
            <span className="lg-stat-icon" style={{ color: "var(--mint)" }}>
              <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="lg-stat-value tabular-nums">
            {formatCurrency(cashFlow.monthlyNetTakeHome, 2, currency)}
          </div>
          <div className="lg-stat-sub tabular-nums">
            {formatCurrency(cashFlow.monthlyGrossIncome, 2, currency)} gross ·{" "}
            {formatCurrency(cashFlow.monthlyTaxWithholding, 2, currency)} tax withheld
          </div>
        </div>

        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Monthly Fixed Outflow</span>
            <span className="lg-stat-icon" style={{ color: "var(--pink)" }}>
              <ArrowDownRight size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="lg-stat-value tabular-nums">
            {formatCurrency(cashFlow.totalFixedOutflow, 2, currency)}
          </div>
          <div className="lg-stat-sub tabular-nums">
            Subs {formatCurrency(cashFlow.monthlySubscriptions, 2, currency)} · Debt{" "}
            {formatCurrency(cashFlow.monthlyDebtMinimums, 2, currency)}
          </div>
        </div>

        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Unallocated Monthly Surplus</span>
            <span
              className="lg-stat-icon"
              style={{ color: surplusPositive ? "var(--mint)" : "var(--pink)" }}
            >
              <DollarSign size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div
            className="lg-stat-value tabular-nums"
            style={{ color: surplusPositive ? "var(--mint)" : "var(--pink)" }}
          >
            {formatSignedCurrency(cashFlow.monthlyNetSurplus, 2, currency)}
          </div>
          <div className="lg-stat-sub tabular-nums">
            Savings rate: {cashFlow.savingsRatePct.toFixed(1)}% · Velocity:{" "}
            {cashFlow.wealthVelocityPct.toFixed(1)}%
          </div>
        </div>

        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Cash Runway</span>
            <span className="lg-stat-icon" style={{ color: "var(--cyan)" }}>
              <Landmark size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="lg-stat-value tabular-nums">
            {cashFlow.runwayMonths >= 99 ? "99+ mo" : `${cashFlow.runwayMonths.toFixed(1)} mo`}
          </div>
          <div className="lg-stat-sub tabular-nums">
            {formatCurrency(cashFlow.liquidCashTotal, 2, currency)} liquid reserves
          </div>
        </div>
      </div>

      {/* Cash Flow Velocity Waterfall */}
      <CashFlowVelocityWaterfall
        cashFlow={cashFlow}
        incomes={incomes}
        currency={currency}
        investmentCurrency={investmentCurrency}
      />

      {/* Income Streams Grid */}
      <section className="lg-panel">
        <div className="lg-panel-header">
          <div className="lg-panel-title-wrap">
            <Briefcase size={15} strokeWidth={2} aria-hidden="true" />
            <h3 className="lg-panel-title">Income Streams</h3>
          </div>
          <span className="lg-panel-badge tabular-nums">
            {filteredIncomes.length} shown · {incomes.length} total
          </span>
        </div>

        {filteredIncomes.length === 0 ? (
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
        ) : (
          <div className="sub-cards-grid">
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
                  className={`sub-card ${!inc.isActive ? "is-paused" : ""}`}
                  style={{ "--card-accent": "var(--mint)" } as React.CSSProperties}
                >
                  <div className="sub-card-top">
                    <div className="sub-card-identity">
                      <span
                        className="lg-icon-badge lg-icon-badge-lg"
                        style={{
                          borderColor: "color-mix(in srgb, var(--mint) 45%, var(--border-ink))",
                          backgroundColor: "color-mix(in srgb, var(--mint) 14%, var(--card))",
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

                  <div className="inv-card-stats tabular-nums">
                    <div className="inv-card-stat">
                      <span>Entered</span>
                      <strong>
                        {formatCurrency(inc.amount, 2, currency)}{" "}
                        {inc.isPreTax ? "(pre-tax)" : "(post-tax)"}
                      </strong>
                    </div>
                    <div className="inv-card-stat">
                      <span>Monthly Gross</span>
                      <strong>{formatCurrency(monthlyGross, 2, currency)}</strong>
                    </div>
                    <div className="inv-card-stat">
                      <span>Est. Tax</span>
                      <strong style={{ color: monthlyTax > 0 ? "var(--pink)" : undefined }}>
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
      </section>
    </div>
  );
};
