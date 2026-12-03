"use client";

import React from "react";
import { CashFlowSummary, FinancialIncomeRow } from "@/lib/ledger/types";
import { formatCurrency, formatSignedCurrency } from "@/lib/ledger/formatters";
import { Coins, CreditCard, DollarSign, Landmark, Repeat, TrendingUp } from "lucide-react";

interface CashFlowVelocityWaterfallProps {
  cashFlow: CashFlowSummary;
  incomes: FinancialIncomeRow[];
  currency?: string;
  investmentCurrency?: string;
}

export const CashFlowVelocityWaterfall: React.FC<CashFlowVelocityWaterfallProps> = ({
  cashFlow,
  currency = "USD",
  investmentCurrency = "INR",
}) => {
  const {
    monthlyGrossIncome,
    monthlyTaxWithholding,
    monthlySubscriptions,
    monthlyDebtMinimums,
    monthlyRecurringInvestments,
    monthlyRecurringInvestmentsUsd,
    totalFixedOutflow,
    monthlyNetSurplus,
    savingsRatePct,
    runwayMonths,
  } = cashFlow;

  const isPositive = monthlyNetSurplus >= 0;
  const maxBar = Math.max(monthlyGrossIncome, totalFixedOutflow, 1000);

  return (
    <section className="lg-panel lg-chart-panel" aria-label="Cash flow waterfall">
      <div className="lg-panel-head">
        <h3>Inflow vs. Fixed Outflows</h3>
        <div className="lg-panel-actions">
          <span className={`lg-pill ${isPositive ? "is-pos" : "is-neg"}`}>
            {isPositive ? `+${savingsRatePct}% savings rate` : "Deficit"}
          </span>
          <span className={`lg-chart-total-label ${isPositive ? "is-pos" : "is-neg"}`}>
            {formatSignedCurrency(monthlyNetSurplus, 0, currency)}/mo
          </span>
        </div>
      </div>

      <div className="lg-waterfall-list">
        <div className="lg-waterfall-item">
          <div className="lg-waterfall-item__top">
            <span className="lg-waterfall-item__label">
              <DollarSign size={13} aria-hidden="true" />
              Gross monthly inflow
            </span>
            <span className="lg-waterfall-item__val is-pos">
              {formatSignedCurrency(monthlyGrossIncome, 2, currency)}
            </span>
          </div>
          <div className="lg-meter-track lg-meter-track--lg">
            <div
              className="lg-meter-fill"
              style={{
                width: `${Math.min(100, (monthlyGrossIncome / maxBar) * 100)}%`,
                background: "var(--lime)",
              }}
            />
          </div>
        </div>

        {monthlyTaxWithholding > 0 && (
          <div className="lg-waterfall-item">
            <div className="lg-waterfall-item__top">
              <span className="lg-waterfall-item__label">
                <Landmark size={13} aria-hidden="true" />
                Estimated tax withholding
              </span>
              <span className="lg-waterfall-item__val is-neg">
                {formatCurrency(-monthlyTaxWithholding, 2, currency)}
                <span className="lg-inline-meta">
                  {monthlyGrossIncome > 0 ? `${((monthlyTaxWithholding / monthlyGrossIncome) * 100).toFixed(1)}%` : "0%"}
                </span>
              </span>
            </div>
            <div className="lg-meter-track">
              <div
                className="lg-meter-fill"
                style={{
                  width: `${Math.min(100, (monthlyTaxWithholding / maxBar) * 100)}%`,
                  background: "var(--orange)",
                }}
              />
            </div>
          </div>
        )}

        <div className="lg-waterfall-item">
          <div className="lg-waterfall-item__top">
            <span className="lg-waterfall-item__label">
              <Repeat size={13} aria-hidden="true" />
              Subscriptions
            </span>
            <span className="lg-waterfall-item__val is-neg">
              {formatCurrency(-monthlySubscriptions, 2, currency)}
              <span className="lg-inline-meta">
                {monthlyGrossIncome > 0 ? `${((monthlySubscriptions / monthlyGrossIncome) * 100).toFixed(1)}%` : "0%"}
              </span>
            </span>
          </div>
          <div className="lg-meter-track">
            <div
              className="lg-meter-fill"
              style={{
                width: `${Math.min(100, (monthlySubscriptions / maxBar) * 100)}%`,
                background: "var(--pink)",
              }}
            />
          </div>
        </div>

        <div className="lg-waterfall-item">
          <div className="lg-waterfall-item__top">
            <span className="lg-waterfall-item__label">
              <CreditCard size={13} aria-hidden="true" />
              Debt minimum obligations
            </span>
            <span className="lg-waterfall-item__val is-neg">
              {formatCurrency(-monthlyDebtMinimums, 2, currency)}
              <span className="lg-inline-meta">
                {monthlyGrossIncome > 0 ? `${((monthlyDebtMinimums / monthlyGrossIncome) * 100).toFixed(1)}%` : "0%"}
              </span>
            </span>
          </div>
          <div className="lg-meter-track">
            <div
              className="lg-meter-fill"
              style={{
                width: `${Math.min(100, (monthlyDebtMinimums / maxBar) * 100)}%`,
                background: "var(--violet)",
              }}
            />
          </div>
        </div>

        {monthlyRecurringInvestments > 0 && (
          <div className="lg-waterfall-item">
            <div className="lg-waterfall-item__top">
              <span className="lg-waterfall-item__label">
                <Coins size={13} aria-hidden="true" />
                Recurring investments (SIP/DCA)
              </span>
              <span className="lg-waterfall-item__val is-info">
                {formatCurrency(-monthlyRecurringInvestments, 2, investmentCurrency)}
                {(monthlyRecurringInvestmentsUsd ?? 0) > 0 && investmentCurrency !== "USD" && (
                  <span className="lg-inline-meta">
                    ({formatCurrency(-(monthlyRecurringInvestmentsUsd ?? 0), 2, "USD")})
                  </span>
                )}
              </span>
            </div>
            <div className="lg-meter-track">
              <div
                className="lg-meter-fill"
                style={{
                  width: `${Math.min(100, ((monthlyRecurringInvestmentsUsd || monthlyRecurringInvestments) / maxBar) * 100)}%`,
                  background: "var(--cyan)",
                }}
              />
            </div>
          </div>
        )}

        <div className="lg-waterfall-item is-summary">
          <div className="lg-waterfall-item__top">
            <span className="lg-waterfall-item__label">
              <TrendingUp size={13} aria-hidden="true" />
              Free monthly surplus
            </span>
            <span className={`lg-waterfall-item__val is-lg ${isPositive ? "is-pos" : "is-neg"}`}>
              {formatSignedCurrency(monthlyNetSurplus, 2, currency)}
            </span>
          </div>
          <div className="lg-meter-track lg-meter-track--lg">
            <div
              className="lg-meter-fill"
              style={{
                width: `${Math.min(100, (Math.abs(monthlyNetSurplus) / maxBar) * 100)}%`,
                background: isPositive ? "var(--cyan)" : "var(--pink)",
              }}
            />
          </div>
        </div>
      </div>

      <div className="lg-kpi-pair">
        <div className="lg-sub-stat">
          <span className="lg-sub-stat__label">Liquid emergency runway</span>
          <strong className="lg-sub-stat__val">{runwayMonths.toFixed(1)} months</strong>
        </div>
        <div className={`lg-sub-stat ${isPositive ? "is-pos" : "is-neg"}`}>
          <span className="lg-sub-stat__label">Annualized savings capacity</span>
          <strong className={`lg-sub-stat__val ${isPositive ? "is-pos" : "is-neg"}`}>
            {formatSignedCurrency(monthlyNetSurplus * 12, 0, currency)}/yr
          </strong>
        </div>
      </div>
    </section>
  );
};
