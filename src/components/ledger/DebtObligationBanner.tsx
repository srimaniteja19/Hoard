"use client";

import React, { useMemo } from "react";
import { FinancialDebtRow } from "@/lib/ledger/types";
import { calculateDebtObligationsSummary } from "@/lib/ledger/debtPayoff";
import { getDebtCycleRecord } from "@/lib/ledger/debtCycleTracker";
import { getDaysInMonth } from "@/lib/ledger/dailyExpenses";
import { formatCurrency } from "@/lib/ledger/formatters";
import {
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";

interface DebtObligationBannerProps {
  debts: FinancialDebtRow[];
  currency?: string;
  cycleVersion?: number;
}

export const DebtObligationBanner: React.FC<DebtObligationBannerProps> = ({
  debts,
  currency = "USD",
  cycleVersion = 0,
}) => {
  const summary = useMemo(() => calculateDebtObligationsSummary(debts), [debts]);

  const cycleMetrics = useMemo(() => {
    void cycleVersion;
    const activeDebts = debts.filter((d) => !d.isPaidOff && d.balance > 0);
    let cycleTotalPaid = 0;
    let cycleInterestPaid = 0;
    let cyclePrincipalPaid = 0;

    for (const d of activeDebts) {
      const monthlyInterest = (d.balance * ((d.interestRate || 0) / 100)) / 12;
      const rec = getDebtCycleRecord(d.id, monthlyInterest, d.dueDay || 1);
      cycleTotalPaid += rec.totalPaidThisCycle;
      cycleInterestPaid += rec.interestPaidThisCycle;
      cyclePrincipalPaid += rec.principalPaidThisCycle;
    }

    const totalMin = summary.totalMinMonthly;
    const pct = totalMin > 0 ? Math.min(100, Math.round((cycleTotalPaid / totalMin) * 100)) : 0;

    return {
      cycleTotalPaid,
      cycleInterestPaid,
      cyclePrincipalPaid,
      completionPct: pct,
    };
  }, [debts, summary.totalMinMonthly, cycleVersion]);

  const nextDueAccount = useMemo(() => {
    const activeWithDue = debts.filter((d) => !d.isPaidOff && d.balance > 0 && d.dueDay);
    if (activeWithDue.length === 0) return null;

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayDay = now.getDate();
    const daysInCurrentMonth = getDaysInMonth(year, month);

    const ranked = activeWithDue
      .map((d) => {
        const due = Math.min(d.dueDay || 1, daysInCurrentMonth);
        const daysAway =
          due >= todayDay ? due - todayDay : daysInCurrentMonth - todayDay + due;
        return { debt: d, due, daysAway };
      })
      .sort((a, b) => a.daysAway - b.daysAway);

    return ranked[0];
  }, [debts]);

  if (summary.activeCount === 0) {
    return (
      <div className="ledger-alert-banner lg-inline-banner-success">
        <div className="ledger-alert-banner__left">
          <span className="lg-icon-badge is-pos">
            <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />
          </span>
          <div>
            <p className="ledger-alert-banner__title">Zero Active Debt Obligations</p>
            <p className="ledger-alert-banner__body">
              Every rupee and dollar of surplus stays available for compounding and liquidity.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="lg-book-root" aria-label="Monthly debt obligations">
      {summary.isNegativeAmortization && (
        <div className="ledger-alert-banner is-error" role="alert">
          <div className="ledger-alert-banner__left">
            <AlertTriangle size={15} strokeWidth={2} aria-hidden="true" />
            <span>
              Minimum payments ({formatCurrency(summary.totalMinMonthly, 2, currency)}/mo) are below
              accruing monthly interest ({formatCurrency(summary.totalMonthlyInterest, 2, currency)}
              /mo). Balances will grow unless extra principal is paid.
            </span>
          </div>
        </div>
      )}

      <div className="lg-hero-band lg-hero-band--4">
        <div className="lg-hero-cell lg-hero-plate--paper">
          <span className="lg-cell-label">Monthly Minimums</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(summary.totalMinMonthly, 2, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>
              {summary.principalRatio}% principal · {summary.interestRatio}% interest split
            </span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--pink">
          <span className="lg-cell-label">Monthly Interest Burn</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(summary.totalMonthlyInterest, 2, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>
              {formatCurrency(summary.dailyInterestBurn, 2, currency)}/day · {summary.weightedApr.toFixed(1)}% weighted APR
            </span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--paper">
          <span className="lg-cell-label">Principal Velocity (Min)</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums is-pos">
            {formatCurrency(summary.netPrincipalFromMinimums, 2, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>
              {formatCurrency(summary.annualInterestDrain, 2, currency)}/yr projected interest
            </span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--ink">
          <span className="lg-cell-label lg-cell-label--accent">Cycle Progress</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(cycleMetrics.cycleTotalPaid, 0, currency)}
          </div>
          <div className="debt-cycle-progress-track" aria-hidden="true">
            <div
              className="debt-cycle-progress-fill"
              style={{ width: `${cycleMetrics.completionPct}%` }}
            />
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>
              {cycleMetrics.completionPct}% of {formatCurrency(summary.totalMinMonthly, 2, currency)} min
            </span>
          </div>
        </div>
      </div>

      {(summary.topInterestBleeder || nextDueAccount) && (
        <div className="lg-subbar">
          {summary.topInterestBleeder && (
            <div className="debt-banner-chip">
              <span className="debt-banner-chip-label">Top interest bleeder:</span>
              <strong>{summary.topInterestBleeder.name}</strong>
              <span className="tabular-nums">
                ({formatCurrency(summary.topInterestBleeder.monthlyInterest, 2, currency)}/mo ·{" "}
                {summary.topInterestBleeder.interestRate.toFixed(1)}% APR)
              </span>
            </div>
          )}
          {nextDueAccount && (
            <div className="debt-banner-chip">
              <span className="debt-banner-chip-label">Next due:</span>
              <strong>{nextDueAccount.debt.name}</strong>
              <span className="tabular-nums">
                {nextDueAccount.daysAway === 0
                  ? "Due today"
                  : nextDueAccount.daysAway === 1
                    ? "Due tomorrow"
                    : `In ${nextDueAccount.daysAway} days (Day ${nextDueAccount.due})`}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
