"use client";

import React, { useMemo, useState } from "react";
import {
  DebtPayoffStrategy,
  FinancialDebtPaymentRow,
  FinancialDebtRow,
} from "@/lib/ledger/types";
import { calculateDebtPayoff } from "@/lib/ledger/debtPayoff";
import {
  calculatePaymentSplit,
  getDebtCycleRecord,
  recordCyclePayment,
} from "@/lib/ledger/debtCycleTracker";
import { formatCurrency } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { DebtObligationBanner } from "./DebtObligationBanner";
import { DebtPaymentHistoryList } from "./DebtPaymentHistoryList";
import { DebtAmortizationChart } from "./charts/DebtAmortizationChart";
import { getCategoryToneVar, getDebtTypeIcon } from "./ledgerIcons";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Flame,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Snowflake,
  Trash2,
  Wallet,
} from "lucide-react";

interface DebtPayoffTrackerProps {
  debts: FinancialDebtRow[];
  payments: FinancialDebtPaymentRow[];
  currency?: string;
  onAddDebt: () => void;
  onEditDebt: (debt: FinancialDebtRow) => void;
  onUpdateDebt: (debt: FinancialDebtRow) => void;
  onDeleteDebt: (id: string) => void;
  onPaymentCreated?: (payment: FinancialDebtPaymentRow, updatedDebt: FinancialDebtRow) => void;
  onDeletePayment?: (paymentId: string) => void;
}

const DEBT_TYPE_LABELS: Record<string, string> = {
  CREDIT_CARD: "Credit Card",
  STUDENT_LOAN: "Student Loan",
  AUTO_LOAN: "Auto Loan",
  MORTGAGE: "Mortgage",
  PERSONAL_LOAN: "Personal Loan",
  MEDICAL: "Medical",
  OTHER: "Other Debt",
};

interface PaymentPanelProps {
  debt: FinancialDebtRow;
  currency: string;
  onPaymentSuccess: (payment: FinancialDebtPaymentRow, updatedDebt: FinancialDebtRow) => void;
}

const PaymentPanel: React.FC<PaymentPanelProps> = ({ debt, currency, onPaymentSuccess }) => {
  const monthlyInterest = (debt.balance * ((debt.interestRate || 0) / 100)) / 12;
  const [cycleTick, setCycleTick] = useState(0);

  const cycleRecord = useMemo(() => {
    void cycleTick;
    return getDebtCycleRecord(debt.id, monthlyInterest, debt.dueDay || 1);
  }, [debt.id, monthlyInterest, debt.dueDay, cycleTick]);

  const remainingInterestDue = Math.max(
    0,
    Math.round((monthlyInterest - cycleRecord.interestPaidThisCycle) * 100) / 100
  );
  const fullPayoffAmount = Math.round((debt.balance + remainingInterestDue) * 100) / 100;

  const [amountInput, setAmountInput] = useState<string>(() =>
    String(Math.min(fullPayoffAmount, Math.max(debt.minPayment || 0, remainingInterestDue)) || "")
  );
  const [labelInput, setLabelInput] = useState<string>("");
  const [pendingFullPayoff, setPendingFullPayoff] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const numericAmount = parseFloat(amountInput) || 0;
  const splitPreview = useMemo(
    () =>
      calculatePaymentSplit(
        numericAmount,
        monthlyInterest,
        cycleRecord.interestPaidThisCycle
      ),
    [numericAmount, monthlyInterest, cycleRecord.interestPaidThisCycle]
  );

  const applyPayment = async (
    paymentAmount: number,
    label: string,
    isFullPayoffOverride = false
  ) => {
    setErrorMsg(null);
    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      setErrorMsg("Enter a payment amount greater than zero.");
      return;
    }

    const effectiveFullPayoff =
      isFullPayoffOverride ||
      pendingFullPayoff ||
      paymentAmount >= fullPayoffAmount - 0.01;

    setSubmitting(true);
    try {
      playSound.click();
      const { calculation } = recordCyclePayment(
        debt.id,
        paymentAmount,
        monthlyInterest,
        label,
        debt.dueDay || 1
      );

      const res = await fetch("/api/financial/debts/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          debtId: debt.id,
          amount: paymentAmount,
          interestPortion: calculation.interestPortion,
          principalPortion: calculation.principalReduction,
          label,
          isFullPayoff: effectiveFullPayoff,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to record payment");
      }

      playSound.fileIt();
      setCycleTick((t) => t + 1);
      setLabelInput("");
      setPendingFullPayoff(false);
      onPaymentSuccess(data.payment, data.updatedDebt);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setSubmitting(false);
    }
  };

  const curr = currency;

  return (
    <div className="debt-pay-panel">
      <div className="debt-pay-presets">
        <button
          type="button"
          className="btn-ledger btn-ledger-secondary btn-ledger-xs"
          onClick={() => {
            setPendingFullPayoff(false);
            setAmountInput(String(Math.round((debt.minPayment || 0) * 100) / 100));
            setLabelInput("Minimum payment");
          }}
        >
          Min ({formatCurrency(debt.minPayment || 0, 2, curr)})
        </button>
        {remainingInterestDue > 0 && (
          <button
            type="button"
            className="btn-ledger btn-ledger-secondary btn-ledger-xs"
            onClick={() => {
              setPendingFullPayoff(false);
              setAmountInput(String(remainingInterestDue));
              setLabelInput("Interest clearance");
            }}
          >
            Interest ({formatCurrency(remainingInterestDue, 2, curr)})
          </button>
        )}
        <button
          type="button"
          className="btn-ledger btn-ledger-secondary btn-ledger-xs"
          onClick={() => {
            setPendingFullPayoff(false);
            setAmountInput(String(Math.round((debt.minPayment || 0) * 2 * 100) / 100));
            setLabelInput("Double minimum");
          }}
        >
          2x Min
        </button>
        <button
          type="button"
          className="btn-ledger btn-ledger-primary btn-ledger-xs"
          disabled={submitting}
          onClick={() => applyPayment(fullPayoffAmount, "Full payoff", true)}
        >
          Pay in Full ({formatCurrency(fullPayoffAmount, 2, curr)})
        </button>
      </div>

      <div className="debt-pay-inputs">
        <input
          type="number"
          step="0.01"
          min="0"
          aria-label={`Payment amount for ${debt.name}`}
          className="lg-input lg-input-sm tabular-nums"
          placeholder="Amount"
          value={amountInput}
          onChange={(e) => {
            setPendingFullPayoff(false);
            setAmountInput(e.target.value);
          }}
        />
        <input
          type="text"
          aria-label={`Payment note for ${debt.name}`}
          className="lg-input lg-input-sm"
          placeholder="Note (optional)"
          value={labelInput}
          onChange={(e) => setLabelInput(e.target.value)}
        />
        <button
          type="button"
          className="btn-ledger btn-ledger-primary btn-ledger-sm"
          disabled={submitting || numericAmount <= 0}
          onClick={() => applyPayment(numericAmount, labelInput || "Payment")}
        >
          {submitting ? "Saving…" : "Record"}
        </button>
      </div>

      {numericAmount > 0 && (
        <div className="debt-pay-split tabular-nums">
          <span>
            Interest:{" "}
            <strong style={{ color: "var(--pink)" }}>
              {formatCurrency(splitPreview.interestPortion, 2, curr)}
            </strong>
          </span>
          <span>
            Principal:{" "}
            <strong style={{ color: "var(--mint)" }}>
              {formatCurrency(splitPreview.principalReduction, 2, curr)}
            </strong>
          </span>
          <span>
            Cycle interest left:{" "}
            <strong>{formatCurrency(splitPreview.remainingInterestAfterPayment, 2, curr)}</strong>
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="lg-inline-banner lg-inline-banner-error" role="alert">
          <AlertCircle size={14} strokeWidth={2} aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};

export const DebtPayoffTracker: React.FC<DebtPayoffTrackerProps> = ({
  debts,
  payments,
  currency = "USD",
  onAddDebt,
  onEditDebt,
  onUpdateDebt,
  onDeleteDebt,
  onPaymentCreated,
  onDeletePayment,
}) => {
  const [strategy, setStrategy] = useState<DebtPayoffStrategy>("AVALANCHE");
  const [extraPayment, setExtraPayment] = useState<number>(200);
  const [oneTimeLumpSum, setOneTimeLumpSum] = useState<number>(0);
  const [openPaymentId, setOpenPaymentId] = useState<string | null>(null);
  const [showPaidOff, setShowPaidOff] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cycleVersion, setCycleVersion] = useState<number>(0);

  const activeDebts = useMemo(
    () => debts.filter((d) => !d.isPaidOff && d.balance > 0),
    [debts]
  );
  const paidOffDebts = useMemo(
    () => debts.filter((d) => d.isPaidOff || d.balance <= 0),
    [debts]
  );

  const baselineSim = useMemo(
    () => calculateDebtPayoff(debts, strategy, 0, 0),
    [debts, strategy]
  );
  const acceleratedSim = useMemo(
    () => calculateDebtPayoff(debts, strategy, extraPayment, oneTimeLumpSum),
    [debts, strategy, extraPayment, oneTimeLumpSum]
  );

  const formatMonthsHorizon = (months: number) => {
    if (!Number.isFinite(months) || months <= 0) return "0 mo";
    if (months >= 600) return "50+ yrs";
    const yrs = Math.floor(months / 12);
    const rem = months % 12;
    if (yrs === 0) return `${rem} mo`;
    if (rem === 0) return `${yrs} yr`;
    return `${yrs}y ${rem}m`;
  };

  const handleMarkPaid = async (debt: FinancialDebtRow) => {
    setActionError(null);
    playSound.click();
    const markingPaid = !debt.isPaidOff;
    const restoredBalance =
      debt.originalPrincipal && debt.originalPrincipal > 0 ? debt.originalPrincipal : 0;

    try {
      setBusyId(debt.id);
      const res = await fetch(`/api/financial/debts/${debt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isPaidOff: markingPaid,
          balance: markingPaid ? 0 : restoredBalance,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update debt status");
      }
      const updated = data.debt || data;
      onUpdateDebt(updated);
      if (!markingPaid && restoredBalance === 0) {
        onEditDebt(updated);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update debt account");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteDebt = async (debt: FinancialDebtRow) => {
    setActionError(null);
    playSound.click();
    try {
      setBusyId(debt.id);
      const res = await fetch(`/api/financial/debts/${debt.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to delete debt");
      }
      playSound.bury();
      onDeleteDebt(debt.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete debt");
    } finally {
      setBusyId(null);
    }
  };

  const totalDebtBalance = activeDebts.reduce((sum, d) => sum + (d.balance || 0), 0);

  return (
    <div className="sub-tracker-container">
      {/* Toolbar & Strategy Switcher */}
      <div className="sub-toolbar">
        <div className="sub-toolbar-group">
          <div className="lg-segmented" role="group" aria-label="Debt payoff strategy">
            <button
              type="button"
              className={`lg-seg-btn ${strategy === "AVALANCHE" ? "active" : ""}`}
              onClick={() => {
                playSound.click();
                setStrategy("AVALANCHE");
              }}
            >
              <Flame size={13} strokeWidth={2} aria-hidden="true" />
              Avalanche (High APR)
            </button>
            <button
              type="button"
              className={`lg-seg-btn ${strategy === "SNOWBALL" ? "active" : ""}`}
              onClick={() => {
                playSound.click();
                setStrategy("SNOWBALL");
              }}
            >
              <Snowflake size={13} strokeWidth={2} aria-hidden="true" />
              Snowball (Smallest)
            </button>
          </div>
        </div>

        <button
          type="button"
          className="btn-ledger btn-ledger-primary"
          onClick={() => {
            playSound.click();
            onAddDebt();
          }}
        >
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
          Add Debt / Loan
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

      {/* Monthly Obligation & Interest Burn Banner */}
      <DebtObligationBanner debts={debts} currency={currency} cycleVersion={cycleVersion} />

      {/* Simulator + Amortization Chart */}
      {activeDebts.length > 0 && (
        <div className="debt-sim-grid">
          <section className="lg-panel">
            <div className="lg-panel-header">
              <div className="lg-panel-title-wrap">
                <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" />
                <h3 className="lg-panel-title">Accelerated Payoff Simulator</h3>
              </div>
              <span className="lg-panel-badge">{strategy}</span>
            </div>

            <div className="debt-sim-controls">
              <div className="inv-sim-field">
                <div className="inv-sim-field-head">
                  <label htmlFor="debt-extra-monthly">Extra Monthly Attack</label>
                  <span className="tabular-nums">
                    +{formatCurrency(extraPayment, 2, currency)}/mo
                  </span>
                </div>
                <input
                  id="debt-extra-monthly"
                  type="range"
                  min={0}
                  max={Math.max(3000, Math.round(totalDebtBalance * 0.25))}
                  step={25}
                  value={extraPayment}
                  onChange={(e) => setExtraPayment(Number(e.target.value))}
                  className="lg-range"
                />
              </div>

              <div className="inv-sim-field">
                <div className="inv-sim-field-head">
                  <label htmlFor="debt-lump-sum">One-Time Lump Sum</label>
                  <span className="tabular-nums">
                    {formatCurrency(oneTimeLumpSum, 2, currency)}
                  </span>
                </div>
                <input
                  id="debt-lump-sum"
                  type="number"
                  min={0}
                  step="50"
                  value={oneTimeLumpSum || ""}
                  placeholder="0"
                  onChange={(e) => setOneTimeLumpSum(Math.max(0, Number(e.target.value) || 0))}
                  className="lg-input lg-input-sm tabular-nums"
                />
              </div>
            </div>

            <div className="debt-sim-results tabular-nums">
              <div className="debt-sim-stat">
                <span>Debt-Free Horizon</span>
                <strong>{formatMonthsHorizon(acceleratedSim.monthsToPayoff)}</strong>
                <small>
                  {acceleratedSim.monthsSavedVsMinimums > 0
                    ? `${acceleratedSim.monthsSavedVsMinimums} mo sooner than minimum`
                    : `Date: ${acceleratedSim.debtFreeDate}`}
                </small>
              </div>
              <div className="debt-sim-stat">
                <span>Total Interest</span>
                <strong style={{ color: "var(--pink)" }}>
                  {formatCurrency(acceleratedSim.totalInterestPaid, 2, currency)}
                </strong>
                <small>
                  vs {formatCurrency(baselineSim.totalInterestPaid, 2, currency)} baseline
                </small>
              </div>
              <div className="debt-sim-stat">
                <span>Interest Saved</span>
                <strong style={{ color: "var(--mint)" }}>
                  {formatCurrency(acceleratedSim.interestSavedVsMinimums, 2, currency)}
                </strong>
                <small>Payoff: {acceleratedSim.debtFreeDate}</small>
              </div>
            </div>
          </section>

          <DebtAmortizationChart
            debts={debts}
            activeStrategy={strategy}
            extraPayment={extraPayment}
            oneTimeLumpSum={oneTimeLumpSum}
            currency={currency}
          />
        </div>
      )}

      {/* Active Debt Accounts */}
      <section className="lg-panel">
        <div className="lg-panel-header">
          <div className="lg-panel-title-wrap">
            <CreditCard size={15} strokeWidth={2} aria-hidden="true" />
            <h3 className="lg-panel-title">Active Liabilities</h3>
          </div>
          <span className="lg-panel-badge tabular-nums">
            {activeDebts.length} active · {formatCurrency(totalDebtBalance, 2, currency)} balance
          </span>
        </div>

        {activeDebts.length === 0 ? (
          <div className="lg-empty-state">
            <CreditCard size={24} strokeWidth={1.75} aria-hidden="true" />
            <p className="lg-empty-title">No active debts recorded</p>
            <p className="lg-empty-copy">
              Add credit cards, student loans, mortgages, or installment loans to simulate payoff strategies and track principal progress.
            </p>
            <button type="button" className="btn-ledger btn-ledger-primary" onClick={onAddDebt}>
              <Plus size={14} strokeWidth={2} aria-hidden="true" />
              Add First Debt
            </button>
          </div>
        ) : (
          <div className="debt-cards-grid">
            {activeDebts.map((debt) => {
              const Icon = getDebtTypeIcon(debt.debtType);
              const toneVar = getCategoryToneVar(debt.debtType);
              const curr = currency;
              const orig =
                debt.originalPrincipal && debt.originalPrincipal > debt.balance
                  ? debt.originalPrincipal
                  : debt.balance;
              const paidPct =
                orig > 0 ? Math.max(0, Math.min(100, Math.round(((orig - debt.balance) / orig) * 100))) : 0;
              const monthlyInterest = (debt.balance * ((debt.interestRate || 0) / 100)) / 12;
              const isPayOpen = openPaymentId === debt.id;

              return (
                <article
                  key={debt.id}
                  className="debt-card"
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
                        <div className="sub-card-name">{debt.name}</div>
                        <div className="sub-card-meta">
                          <span>{DEBT_TYPE_LABELS[debt.debtType] || debt.debtType}</span>
                          {debt.lender && <span>· {debt.lender}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="sub-card-amount-wrap tabular-nums">
                      <div className="sub-card-amount">{formatCurrency(debt.balance, 2, curr)}</div>
                      <div className="sub-card-cadence">
                        {(debt.interestRate || 0).toFixed(2)}% APR
                      </div>
                    </div>
                  </div>

                  <div className="debt-progress-row tabular-nums">
                    <div className="debt-progress-meta">
                      <span>Paid down {paidPct}%</span>
                      <span>
                        Min {formatCurrency(debt.minPayment || 0, 2, curr)}/mo ·{" "}
                        {formatCurrency(monthlyInterest, 2, curr)} interest/mo
                      </span>
                    </div>
                    <div className="inv-bar-track" aria-hidden="true">
                      <div
                        className="inv-bar-fill"
                        style={{ width: `${Math.max(3, paidPct)}%`, backgroundColor: toneVar }}
                      />
                    </div>
                  </div>

                  <div className="sub-card-badges">
                    <span className="lg-pill">Due Day {debt.dueDay || 1}</span>
                    {debt.targetPayment != null && debt.targetPayment > 0 && (
                      <span className="lg-pill lg-pill-cyan tabular-nums">
                        Target {formatCurrency(debt.targetPayment, 2, curr)}/mo
                      </span>
                    )}
                  </div>

                  <div className="sub-card-actions">
                    <button
                      type="button"
                      className={`btn-ledger btn-ledger-sm ${
                        isPayOpen ? "btn-ledger-secondary" : "btn-ledger-primary"
                      }`}
                      onClick={() => {
                        playSound.click();
                        setOpenPaymentId(isPayOpen ? null : debt.id);
                      }}
                    >
                      <Wallet size={13} strokeWidth={2} aria-hidden="true" />
                      {isPayOpen ? "Hide Payment" : "Log Payment"}
                    </button>

                    <div className="sub-card-icon-actions">
                      <button
                        type="button"
                        className="btn-ledger-icon"
                        disabled={busyId === debt.id}
                        title="Mark debt paid off"
                        aria-label={`Mark ${debt.name} paid off`}
                        onClick={() => handleMarkPaid(debt)}
                      >
                        <CheckCircle2 size={14} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn-ledger-icon"
                        title="Edit debt"
                        aria-label={`Edit ${debt.name}`}
                        onClick={() => {
                          playSound.click();
                          onEditDebt(debt);
                        }}
                      >
                        <Pencil size={14} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn-ledger-icon btn-ledger-icon-danger"
                        disabled={busyId === debt.id}
                        title="Delete debt"
                        aria-label={`Delete ${debt.name}`}
                        onClick={() => handleDeleteDebt(debt)}
                      >
                        <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isPayOpen && (
                    <PaymentPanel
                      debt={debt}
                      currency={curr}
                      onPaymentSuccess={(payment, updatedDebt) => {
                        setCycleVersion((v) => v + 1);
                        if (onPaymentCreated) {
                          onPaymentCreated(payment, updatedDebt);
                        } else {
                          onUpdateDebt(updatedDebt);
                        }
                        if (updatedDebt.isPaidOff) {
                          setOpenPaymentId(null);
                        }
                      }}
                    />
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Paid Off Archive */}
      {paidOffDebts.length > 0 && (
        <section className="lg-panel">
          <div className="lg-panel-header">
            <div className="lg-panel-title-wrap">
              <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
              <h3 className="lg-panel-title">Settled Accounts</h3>
            </div>
            <button
              type="button"
              className="btn-ledger btn-ledger-secondary btn-ledger-xs"
              onClick={() => setShowPaidOff((s) => !s)}
            >
              {showPaidOff ? "Hide" : `Show (${paidOffDebts.length})`}
            </button>
          </div>

          {showPaidOff && (
            <div className="debt-paid-list">
              {paidOffDebts.map((debt) => (
                <div key={debt.id} className="debt-paid-row">
                  <div>
                    <strong>{debt.name}</strong>
                    <span className="lg-table-muted">
                      {" "}
                      · Original {formatCurrency(debt.originalPrincipal || 0, 2, currency)}
                    </span>
                  </div>
                  <div className="sub-card-icon-actions">
                    <button
                      type="button"
                      className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                      disabled={busyId === debt.id}
                      onClick={() => handleMarkPaid(debt)}
                    >
                      <RotateCcw size={12} strokeWidth={2} aria-hidden="true" />
                      Reopen
                    </button>
                    <button
                      type="button"
                      className="btn-ledger-icon btn-ledger-icon-danger"
                      disabled={busyId === debt.id}
                      onClick={() => handleDeleteDebt(debt)}
                      aria-label={`Delete ${debt.name}`}
                    >
                      <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Payment History Table */}
      <DebtPaymentHistoryList
        payments={payments}
        debts={debts}
        currency={currency}
        onDeletePayment={
          onDeletePayment
            ? async (paymentId) => {
                await onDeletePayment(paymentId);
                setCycleVersion((v) => v + 1);
              }
            : undefined
        }
      />
    </div>
  );
};
