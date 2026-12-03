"use client";

import React, { useMemo, useState } from "react";
import { FinancialDebtPaymentRow, FinancialDebtRow } from "@/lib/ledger/types";
import { formatCurrency } from "@/lib/ledger/formatters";
import { History, Trash2 } from "lucide-react";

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
    <section className="lg-panel" aria-label="Debt payment history">
      <div className="lg-panel-header">
        <div className="lg-panel-title-wrap">
          <History size={15} strokeWidth={2} aria-hidden="true" />
          <h3 className="lg-panel-title">Payment Audit Log</h3>
        </div>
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
            {filteredPayments.length} entry{filteredPayments.length === 1 ? "" : " entries"}
          </span>
        </div>
      </div>

      {filteredPayments.length === 0 ? (
        <div className="lg-empty-inline">
          No recorded payments yet. Use a debt card&apos;s payment drawer to log principal or interest payments.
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
              <strong style={{ color: "var(--mint)" }}>
                {formatCurrency(totals.principal, 2, currency)}
              </strong>
            </div>
            <div>
              <span>Interest Paid</span>
              <strong style={{ color: "var(--pink)" }}>
                {formatCurrency(totals.interest, 2, currency)}
              </strong>
            </div>
          </div>

          <div className="lg-table-wrap">
            <table className="lg-table tabular-nums">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Account</th>
                  <th>Note</th>
                  <th>Amount</th>
                  <th>Principal</th>
                  <th>Interest</th>
                  <th>Balance After</th>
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
                      <td>{formattedDate}</td>
                      <td>
                        <strong>{p.debtName}</strong>
                      </td>
                      <td className="lg-table-muted">{p.label || "Payment"}</td>
                      <td>
                        <strong>{formatCurrency(p.amount, 2, formattedCurrency)}</strong>
                      </td>
                      <td style={{ color: "var(--mint)" }}>
                        {formatCurrency(p.principalPortion, 2, formattedCurrency)}
                      </td>
                      <td style={{ color: "var(--pink)" }}>
                        {formatCurrency(p.interestPortion, 2, formattedCurrency)}
                      </td>
                      <td>{formatCurrency(p.remainingBalance, 2, formattedCurrency)}</td>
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
