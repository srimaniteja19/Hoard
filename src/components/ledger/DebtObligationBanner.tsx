"use client";

import React, { useMemo } from "react";
import { FinancialDebtRow } from "@/lib/ledger/types";
import { calculateDebtObligationsSummary } from "@/lib/ledger/debtPayoff";
import { getDebtCycleRecord } from "@/lib/ledger/debtCycleTracker";
import { getDaysInMonth } from "@/lib/ledger/dailyExpenses";
import { formatCurrency } from "@/lib/ledger/formatters";
import {
  Activity,
  AlertTriangle,
  Calendar,
  Flame,
  ShieldCheck,
  TrendingDown,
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
      <div className="debt-banner-card debt-banner-clear">
        <div className="debt-banner-clear-inner">
          <span className="lg-icon-badge" style={{ color: "var(--mint)" }}>
            <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />
          </span>
          <div>
            <div className="debt-banner-title">Zero Active Debt Obligations</div>
            <div className="debt-banner-sub">
              Every rupee and dollar of surplus stays available for compounding and liquidity.
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="debt-banner-card" aria-label="Monthly debt obligations">
      {summary.isNegativeAmortization && (
        <div className="lg-inline-banner lg-inline-banner-error" role="alert">
          <AlertTriangle size={15} strokeWidth={2} aria-hidden="true" />
          <span>
            Minimum payments ({formatCurrency(summary.totalMinMonthly, 2, currency)}/mo) are below
            accruing monthly interest ({formatCurrency(summary.totalMonthlyInterest, 2, currency)}
            /mo). Balances will grow unless extra principal is paid.
          </span>
        </div>
      )}

      <div className="debt-banner-grid">
        <div className="debt-banner-cell">
          <div className="debt-banner-label">
            <Calendar size={13} strokeWidth={2} aria-hidden="true" />
            <span>Monthly Minimums</span>
          </div>
          <div className="debt-banner-value tabular-nums">
            {formatCurrency(summary.totalMinMonthly, 2, currency)}
          </div>
          <div className="debt-banner-sub tabular-nums">
            {summary.principalRatio}% principal · {summary.interestRatio}% interest split
          </div>
        </div>

        <div className="debt-banner-cell">
          <div className="debt-banner-label">
            <Flame size={13} strokeWidth={2} aria-hidden="true" />
            <span>Monthly Interest Burn</span>
          </div>
          <div className="debt-banner-value tabular-nums" style={{ color: "var(--pink)" }}>
            {formatCurrency(summary.totalMonthlyInterest, 2, currency)}
          </div>
          <div className="debt-banner-sub tabular-nums">
            {formatCurrency(summary.dailyInterestBurn, 2, currency)}/day · {summary.weightedApr.toFixed(1)}% weighted APR
          </div>
        </div>

        <div className="debt-banner-cell">
          <div className="debt-banner-label">
            <TrendingDown size={13} strokeWidth={2} aria-hidden="true" />
            <span>Principal Velocity (Min)</span>
          </div>
          <div className="debt-banner-value tabular-nums" style={{ color: "var(--mint)" }}>
            {formatCurrency(summary.netPrincipalFromMinimums, 2, currency)}
          </div>
          <div className="debt-banner-sub tabular-nums">
            {formatCurrency(summary.annualInterestDrain, 2, currency)}/yr projected interest cost
          </div>
        </div>

        <div className="debt-banner-cell">
          <div className="debt-banner-label">
            <Activity size={13} strokeWidth={2} aria-hidden="true" />
            <span>Cycle Progress</span>
          </div>
          <div className="debt-banner-value tabular-nums">
            {formatCurrency(cycleMetrics.cycleTotalPaid, 2, currency)}{" "}
            <span className="debt-banner-of">
              / {formatCurrency(summary.totalMinMonthly, 2, currency)}
            </span>
          </div>
          <div className="debt-cycle-progress-track" aria-hidden="true">
            <div
              className="debt-cycle-progress-fill"
              style={{ width: `${cycleMetrics.completionPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="debt-banner-footer">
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
    </section>
  );
};
