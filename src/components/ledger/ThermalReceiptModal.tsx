"use client";

import React, { useRef, useState } from "react";
import { FinancialOverviewPayload } from "@/lib/ledger/types";
import { formatCurrency, formatSignedCurrency } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { Check, Copy, Download, Printer, Receipt, X } from "lucide-react";
import { useModalDialog } from "./useModalDialog";

interface ThermalReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  overview: FinancialOverviewPayload;
  currency?: string;
  investmentCurrency?: string;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({
  isOpen,
  onClose,
  overview,
  currency = "USD",
  investmentCurrency = "INR",
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [copied, setCopied] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const { metrics, debts, investments = [], latestAudit } = overview;
  const { cashFlow, netWorth, subscriptionMetrics, investmentMetrics } = metrics;
  const inrRate = overview.fxSnapshot?.inrPerUsd || 86.85;
  const dateStr =
    overview.fxSnapshot?.formattedDate ||
    new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const timeStr = new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const fxRateLabel = overview.fxSnapshot?.isLive === false ? " (Fallback FX)" : "";

  const rawScore = (
    latestAudit?.analysis as { healthScore?: number } | undefined
  )?.healthScore;
  const auditScoreText =
    typeof rawScore === "number" && Number.isFinite(rawScore)
      ? `${rawScore} / 100`
      : "Not audited";

  const sipUsd =
    cashFlow.monthlyRecurringInvestmentsUsd ?? investmentMetrics.monthlyTotalUsd ?? 0;

  const generateAsciiReceipt = () => {
    return `
============================================================
              HOARD FINANCIAL STATEMENT SUMMARY
============================================================
DATE: ${dateStr} · ${timeStr}
PRIMARY: ${currency} · FX: 1 USD = ${inrRate.toFixed(2)} INR${fxRateLabel}
------------------------------------------------------------
MONTHLY CASH FLOW:
  (+) Gross Monthly Inflow ............... ${formatCurrency(cashFlow.monthlyGrossIncome, 2, "USD")}
  (-) Estimated Tax Withholding .......... -${formatCurrency(cashFlow.monthlyTaxWithholding, 2, "USD")}
  ----------------------------------------------------------
  (=) Net Monthly Take-Home .............. +${formatCurrency(cashFlow.monthlyNetTakeHome, 2, "USD")}
  (-) Subscriptions Burn ................. -${formatCurrency(cashFlow.monthlySubscriptions, 2, "USD")} (${subscriptionMetrics.activeCount} active)
  (-) Debt Minimum Liabilities ........... -${formatCurrency(cashFlow.monthlyDebtMinimums, 2, "USD")} (${debts.length} accounts)
  (-) Wealth SIPs (${formatCurrency(investmentMetrics.monthlyTotal, 0, investmentCurrency)}) .... -${formatCurrency(sipUsd, 2, "USD")}
------------------------------------------------------------
TOTAL FIXED OUTFLOWS ..................... -${formatCurrency(cashFlow.totalFixedOutflow, 2, "USD")}
FREE MONTHLY SURPLUS ..................... ${formatSignedCurrency(cashFlow.monthlyNetSurplus, 2, "USD")}
SAVINGS RATE: ${cashFlow.savingsRatePct}% · WEALTH VELOCITY: ${cashFlow.wealthVelocityPct}%
------------------------------------------------------------
BALANCE SHEET & SOLVENCY:
  (+) Total Assets ....................... ${formatCurrency(netWorth.totalAssets, 2, "USD")}
  (-) Total Debt Liabilities ............. -${formatCurrency(netWorth.totalLiabilities, 2, "USD")}
  ----------------------------------------------------------
  (=) NET WORTH .......................... ${formatSignedCurrency(netWorth.netWorth, 2, "USD")}
  EMERGENCY RUNWAY ....................... ${cashFlow.runwayMonths.toFixed(1)} MONTHS
  AUDIT HEALTH SCORE ..................... ${auditScoreText}
============================================================
`.trim();
  };

  const handleCopy = () => {
    playSound.click();
    navigator.clipboard.writeText(generateAsciiReceipt());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    playSound.click();
    window.print();
  };

  const handleDownloadImage = async () => {
    playSound.click();
    try {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const lines = generateAsciiReceipt().split("\n");
      const lineHeight = 18;
      const padding = 30;
      canvas.width = 580;
      canvas.height = lines.length * lineHeight + padding * 2;

      ctx.fillStyle = "#FDFBF7";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = "#111111";
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

      ctx.fillStyle = "#111111";
      ctx.font = '12px "Courier New", Courier, monospace';

      lines.forEach((line, index) => {
        ctx.fillText(line, padding, padding + (index + 1) * lineHeight);
      });

      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `hoard-ledger-statement-${dateStr.replace(/[^a-zA-Z0-9]/g, "-")}.png`;
      a.click();
      playSound.fileIt();
    } catch (err) {
      console.error("Failed to generate statement image:", err);
    }
  };

  return (
    <div className="ledger-modal-overlay" onClick={onClose}>
      <div
        className="ledger-modal-box lg-modal-statement"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ledger-modal-header">
          <div className="ledger-modal-title-group">
            <Receipt size={17} strokeWidth={2} aria-hidden="true" />
            <h2 id={titleId} className="ledger-modal-title">
              Ledger Summary Statement
            </h2>
          </div>

          <div className="lg-panel-actions">
            <button
              type="button"
              className="btn-ledger btn-ledger-secondary btn-ledger-xs"
              onClick={handleCopy}
            >
              {copied ? <Check size={12} strokeWidth={2} /> : <Copy size={12} strokeWidth={2} />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="btn-ledger btn-ledger-secondary btn-ledger-xs"
              onClick={handleDownloadImage}
            >
              <Download size={12} strokeWidth={2} aria-hidden="true" />
              PNG
            </button>
            <button
              type="button"
              className="btn-ledger btn-ledger-secondary btn-ledger-xs"
              onClick={handlePrint}
            >
              <Printer size={12} strokeWidth={2} aria-hidden="true" />
              Print
            </button>
            <button
              type="button"
              className="ledger-modal-close-btn"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="lg-statement-scroll">
          <div ref={receiptRef} className="lg-statement-slip tabular-nums">
            <div className="lg-statement-head">
              <strong>Hoard Financial Statement</strong>
              <span>
                {dateStr} · {timeStr}
              </span>
              <span>
                1 USD = ₹{inrRate.toFixed(2)} INR{fxRateLabel}
              </span>
            </div>

            <div className="lg-statement-divider" />

            <div className="lg-statement-section">
              <div className="lg-statement-row">
                <span>Gross Monthly Inflow</span>
                <strong>{formatCurrency(cashFlow.monthlyGrossIncome, 2, "USD")}</strong>
              </div>
              <div className="lg-statement-row is-muted">
                <span>Estimated Tax Withholding</span>
                <span>-{formatCurrency(cashFlow.monthlyTaxWithholding, 2, "USD")}</span>
              </div>
              <div className="lg-statement-row is-emphasis">
                <span>Net Monthly Take-Home</span>
                <span>+{formatCurrency(cashFlow.monthlyNetTakeHome, 2, "USD")}</span>
              </div>
            </div>

            <div className="lg-statement-divider" />

            <div className="lg-statement-section">
              <div className="lg-statement-row">
                <span>Subscriptions ({subscriptionMetrics.activeCount} active)</span>
                <span>-{formatCurrency(cashFlow.monthlySubscriptions, 2, "USD")}</span>
              </div>
              <div className="lg-statement-row">
                <span>Debt Minimums ({debts.length} accounts)</span>
                <span>-{formatCurrency(cashFlow.monthlyDebtMinimums, 2, "USD")}</span>
              </div>
              <div className="lg-statement-row">
                <span>
                  Wealth SIPs ({investments.length} plans ·{" "}
                  {formatCurrency(investmentMetrics.monthlyTotal, 0, investmentCurrency)})
                </span>
                <span>-{formatCurrency(sipUsd, 2, "USD")}</span>
              </div>
            </div>

            <div className="lg-statement-divider" />

            <div className="lg-statement-section">
              <div className="lg-statement-row">
                <span>Total Fixed Outflows</span>
                <span>-{formatCurrency(cashFlow.totalFixedOutflow, 2, "USD")}</span>
              </div>
              <div className="lg-statement-total-banner">
                <span>Free Monthly Surplus</span>
                <strong>{formatSignedCurrency(cashFlow.monthlyNetSurplus, 2, "USD")}</strong>
              </div>
              <div className="lg-statement-row is-muted">
                <span>Savings Rate: {cashFlow.savingsRatePct}%</span>
                <span>Wealth Velocity: {cashFlow.wealthVelocityPct}%</span>
              </div>
            </div>

            <div className="lg-statement-divider" />

            <div className="lg-statement-section">
              <div className="lg-statement-row">
                <span>Total Asset Portfolio</span>
                <strong>{formatCurrency(netWorth.totalAssets, 2, "USD")}</strong>
              </div>
              <div className="lg-statement-row">
                <span>Total Debt Liabilities</span>
                <strong>-{formatCurrency(netWorth.totalLiabilities, 2, "USD")}</strong>
              </div>
              <div className="lg-statement-row is-emphasis">
                <span>Calculated Net Worth</span>
                <strong style={{ color: netWorth.netWorth >= 0 ? "var(--mint)" : "var(--pink)" }}>
                  {formatSignedCurrency(netWorth.netWorth, 2, "USD")}
                </strong>
              </div>
              <div className="lg-statement-row is-muted">
                <span>Emergency Runway</span>
                <span>{cashFlow.runwayMonths.toFixed(1)} months</span>
              </div>
              <div className="lg-statement-row is-muted">
                <span>Audit Health Score</span>
                <span>{auditScoreText}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="ledger-modal-footer">
          <span className="lg-inline-meta">
            Generated from live ledger balance sheet
          </span>
          <button
            type="button"
            className="btn-ledger btn-ledger-primary"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
