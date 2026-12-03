"use client";

import React, { useMemo, useState } from "react";
import { FinancialDebtPaymentRow, FinancialDebtRow } from "@/lib/ledger/types";
import { formatCurrency } from "@/lib/ledger/formatters";
import { Trash2 } from "lucide-react";

interface DebtPaymentHistoryListProps {
  payments: FinancialDebtPaymentRow[];
  debts: FinancialDebtRow[];
  currency?: string;
  onDeletePayment?: (paymentId: string) => void;
}

export const DebtPaymentHistoryList: React.FC<DebtPaymentHistoryListProps> = ({
  payments,
  debts,
  currency = "USD",
  onDeletePayment,
}) => {
  const [selectedDebtId, setSelectedDebtId] = useState<string>("ALL");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredPayments = useMemo(() => {
    const sorted = [...payments].sort(
      (a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()
    );
    if (selectedDebtId === "ALL") return sorted;
    return sorted.filter((p) => p.debtId === selectedDebtId);
  }, [payments, selectedDebtId]);

  const totals = useMemo(() => {
    return filteredPayments.reduce(
      (acc, p) => {
        acc.total += p.amount || 0;
        acc.principal += p.principalPortion || 0;
        acc.interest += p.interestPortion || 0;
        return acc;
      },
      { total: 0, principal: 0, interest: 0 }
    );
  }, [filteredPayments]);

  const formattedCurrency = currency;

  const handleConfirmDelete = async (paymentId: string) => {
    if (!onDeletePayment) return;
    setDeletingId(paymentId);
    try {
      await onDeletePayment(paymentId);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <section className="lg-book-root" aria-label="Debt payment history">
      <div className="lg-band-head">
        <h3 className="lg-band-head__title">Payment Audit Log</h3>
        <div className="lg-panel-actions">
          {debts.length > 1 && (
            <select
              aria-label="Filter payment history by debt account"
              className="lg-select lg-select-sm"
              value={selectedDebtId}
              onChange={(e) => setSelectedDebtId(e.target.value)}
            >
              <option value="ALL">All accounts ({payments.length})</option>
              {debts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          <span className="lg-panel-badge tabular-nums">
            {filteredPayments.length} {filteredPayments.length === 1 ? "entry" : "entries"}
          </span>
        </div>
      </div>

      {filteredPayments.length === 0 ? (
        <div className="lg-band-body">
          <div className="lg-empty-inline">
            No recorded payments yet. Use a liability card&apos;s payment drawer to log principal or interest payments.
          </div>
        </div>
      ) : (
        <>
          <div className="debt-history-summary tabular-nums">
            <div>
              <span>Total Paid</span>
              <strong>{formatCurrency(totals.total, 2, currency)}</strong>
            </div>
            <div>
              <span>Principal Cleared</span>
              <strong className="is-pos">
                {formatCurrency(totals.principal, 2, currency)}
              </strong>
            </div>
            <div>
              <span>Interest Paid</span>
              <strong className="is-neg">
                {formatCurrency(totals.interest, 2, currency)}
              </strong>
            </div>
          </div>

          <div className="lg-stream-table-wrap">
            <table className="lg-stream-table tabular-nums">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Account</th>
                  <th className="lg-col-hide-sm">Note</th>
                  <th className="lg-col-right">Amount</th>
                  <th className="lg-col-right lg-col-hide-sm">Principal</th>
                  <th className="lg-col-right lg-col-hide-sm">Interest</th>
                  <th className="lg-col-right lg-col-hide-sm">Balance After</th>
                  {onDeletePayment && <th className="lg-table-col-actions">Revert</th>}
                </tr>
              </thead>
              <tbody>
                {filteredPayments.map((p) => {
                  const formattedDate = new Date(p.paymentDate).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });
                  return (
                    <tr key={p.id}>
                      <td className="lg-mono-cell">{formattedDate}</td>
                      <td>
                        <div className="lg-stream-entry-name">{p.debtName}</div>
                        <div className="lg-stream-entry-mobile-meta">
                          <span>{formatCurrency(p.principalPortion, 0, formattedCurrency)} prin</span>
                          <span>·</span>
                          <span>{formatCurrency(p.interestPortion, 0, formattedCurrency)} int</span>
                        </div>
                      </td>
                      <td className="lg-table-muted lg-col-hide-sm">{p.label || "Payment"}</td>
                      <td className="lg-col-right lg-mono-cell">
                        {formatCurrency(p.amount, 2, formattedCurrency)}
                      </td>
                      <td className="lg-col-right lg-mono-cell lg-col-hide-sm is-pos">
                        {formatCurrency(p.principalPortion, 2, formattedCurrency)}
                      </td>
                      <td className="lg-col-right lg-mono-cell lg-col-hide-sm is-neg">
                        {formatCurrency(p.interestPortion, 2, formattedCurrency)}
                      </td>
                      <td className="lg-col-right lg-mono-cell lg-col-hide-sm">
                        {formatCurrency(p.remainingBalance, 2, formattedCurrency)}
                      </td>
                      {onDeletePayment && (
                        <td className="lg-table-col-actions">
                          {confirmDeleteId === p.id ? (
                            <div className="lg-confirm-inline">
                              <button
                                type="button"
                                className="btn-ledger btn-ledger-danger btn-ledger-xs"
                                disabled={deletingId === p.id}
                                onClick={() => handleConfirmDelete(p.id)}
                              >
                                {deletingId === p.id ? "…" : "Revert"}
                              </button>
                              <button
                                type="button"
                                className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn-ledger-icon btn-ledger-icon-danger"
                              title="Delete payment and restore debt balance"
                              aria-label={`Delete payment for ${p.debtName}`}
                              onClick={() => setConfirmDeleteId(p.id)}
                            >
                              <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
