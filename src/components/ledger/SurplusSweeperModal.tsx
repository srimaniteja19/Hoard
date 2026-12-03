"use client";

import React, { useMemo, useState } from "react";
import {
  SWEEPER_PRESET_CONFIGS,
  SweeperAllocationItem,
  SweeperPreset,
  calculateSurplusAllocation,
} from "@/lib/ledger/surplusSweeper";
import {
  FinancialDebtRow,
  FinancialInvestmentRow,
} from "@/lib/ledger/types";
import { formatCurrency } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import {
  ArrowUpRight,
  Check,
  Coins,
  Copy,
  CreditCard,
  Gem,
  Landmark,
  PieChart,
  Plus,
  TrendingUp,
  X,
} from "lucide-react";
import { useModalDialog } from "./useModalDialog";

interface SurplusSweeperModalProps {
  isOpen: boolean;
  onClose: () => void;
  monthlySurplusUsd: number;
  debts: FinancialDebtRow[];
  investments: FinancialInvestmentRow[];
  inrRate?: number;
  currency?: string;
  onNavigateTab?: (
    tab:
      | "OVERVIEW"
      | "DAILY"
      | "SUBSCRIPTIONS"
      | "INVESTMENTS"
      | "DEBTS"
      | "CASHFLOW"
      | "NETWORTH"
  ) => void;
  onAddInvestment?: () => void;
  onAddAsset?: () => void;
  onAllocationExecuted?: (message: string) => void;
}

const CATEGORY_VISUALS: Record<
  SweeperAllocationItem["category"],
  { icon: typeof Coins; tone: string }
> = {
  EQUITY_SIP: { icon: TrendingUp, tone: "var(--mint)" },
  PRECIOUS_METALS: { icon: Gem, tone: "var(--yel)" },
  HYSA_CASH: { icon: Landmark, tone: "var(--cyan)" },
  DEBT_PAYOFF: { icon: CreditCard, tone: "var(--pink)" },
  CRYPTO_ALT: { icon: Coins, tone: "var(--violet)" },
};

export const SurplusSweeperModal: React.FC<SurplusSweeperModalProps> = ({
  isOpen,
  onClose,
  monthlySurplusUsd,
  debts,
  investments,
  inrRate = 86.85,
  currency = "USD",
  onNavigateTab,
  onAddInvestment,
  onAddAsset,
  onAllocationExecuted,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [selectedPreset, setSelectedPreset] = useState<SweeperPreset>(
    "AGGRESSIVE_COMPOUNDER"
  );
  const [copiedPlan, setCopiedPlan] = useState(false);

  const strategy = useMemo(
    () =>
      calculateSurplusAllocation(
        monthlySurplusUsd,
        selectedPreset,
        inrRate,
        debts,
        investments
      ),
    [monthlySurplusUsd, selectedPreset, inrRate, debts, investments]
  );

  if (!isOpen) return null;

  const handleCopyAllocationPlan = async () => {
    playSound.click();
    const lines = [
      `Hoard Surplus Allocation Plan (${strategy.title})`,
      `Deployable Surplus: ${formatCurrency(strategy.totalSurplusUsd, 2, "USD")} (₹${strategy.totalSurplusInr.toLocaleString()} INR)`,
      "",
      ...strategy.allocations.map(
        (item) =>
          `- ${item.targetAccountName} (${item.percentage}%): ${formatCurrency(item.amountUsd, 2, "USD")} / ₹${item.amountInr.toLocaleString()} INR — ${item.rationale}`
      ),
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedPlan(true);
      if (onAllocationExecuted) {
        onAllocationExecuted(`Copied ${strategy.title} allocation plan to clipboard.`);
      }
      setTimeout(() => setCopiedPlan(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="ledger-modal-overlay" onClick={onClose}>
      <div
        className="ledger-modal-box ledger-modal-box-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ledger-modal-header">
          <div className="ledger-modal-title-group">
            <PieChart size={17} strokeWidth={2} style={{ color: "var(--cyan)" }} aria-hidden="true" />
            <h2 id={titleId} className="ledger-modal-title">
              Monthly Surplus Allocator
            </h2>
          </div>

          <button
            type="button"
            className="ledger-modal-close-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="ledger-modal-body lg-stack-lg">
          {/* Surplus Summary Banner */}
          <div className="lg-modal-hero-card">
            <div>
              <div className="lg-modal-hero-sub">Unallocated Monthly Surplus</div>
              <div className="lg-modal-hero-val tabular-nums">
                +{formatCurrency(strategy.totalSurplusUsd, 2, "USD")}
              </div>
              <div className="lg-modal-hero-meta tabular-nums">
                {currency === "INR" || inrRate > 0
                  ? `Approx. +₹${strategy.totalSurplusInr.toLocaleString()} INR/mo at ₹${inrRate.toFixed(2)}/USD`
                  : "Available for automated deployment"}
              </div>
            </div>

            <div className="lg-modal-delta-pill is-pos">
              <span className="lg-modal-delta-label">10Y Compounded Value</span>
              <strong className="lg-modal-delta-val tabular-nums">
                {formatCurrency(strategy.projectedTenYearCompoundedUsd, 0, "USD")}
              </strong>
              <span className="lg-modal-delta-sub tabular-nums">
                {strategy.tenYearWealthMultiplier.toFixed(1)}x multiplier projection
              </span>
            </div>
          </div>

          {/* Strategy Presets */}
          <section className="lg-panel lg-panel-compact">
            <div className="lg-panel-header">
              <h3 className="lg-panel-title">Allocation Preset</h3>
            </div>
            <div className="lg-stats-grid lg-stats-grid-3">
              {(Object.keys(SWEEPER_PRESET_CONFIGS) as Array<
                Exclude<SweeperPreset, "CUSTOM">
              >).map((key) => {
                const cfg = SWEEPER_PRESET_CONFIGS[key];
                const isSelected = selectedPreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`lg-preset-card ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      playSound.click();
                      setSelectedPreset(key);
                    }}
                  >
                    <div className="lg-preset-card__top">
                      <strong>{cfg.title}</strong>
                      <span className="lg-pill">{cfg.badge}</span>
                    </div>
                    <p>{cfg.tagline}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Proportional Allocation Bar */}
          <div className="nw-alloc-bar" aria-label="Preset split visualization">
            {strategy.allocations.map((item) => {
              const vis = CATEGORY_VISUALS[item.category] || {
                icon: Coins,
                tone: "var(--cyan)",
              };
              return (
                <div
                  key={item.id}
                  className="nw-alloc-segment"
                  style={{ width: `${Math.max(4, item.percentage)}%`, backgroundColor: vis.tone }}
                  title={`${item.title}: ${item.percentage}%`}
                />
              );
            })}
          </div>

          {/* Itemized Targets */}
          <section className="lg-panel">
            <div className="lg-panel-header">
              <h3 className="lg-panel-title">
                Deployment Targets ({strategy.allocations.length})
              </h3>
              <span className="lg-panel-badge">{strategy.title}</span>
            </div>

            <div className="lg-stack">
              {strategy.allocations.map((item) => {
                const vis = CATEGORY_VISUALS[item.category] || {
                  icon: Coins,
                  tone: "var(--cyan)",
                };
                const Icon = vis.icon;

                return (
                  <div key={item.id} className="lg-sweeper-item">
                    <div className="lg-sweeper-item__left">
                      <span
                        className="lg-icon-badge lg-icon-badge-lg"
                        style={{
                          borderColor: `color-mix(in srgb, ${vis.tone} 45%, var(--border-ink))`,
                          backgroundColor: `color-mix(in srgb, ${vis.tone} 14%, var(--card))`,
                          color: "var(--ink)",
                        }}
                      >
                        <Icon size={16} strokeWidth={2} aria-hidden="true" />
                      </span>
                      <div>
                        <div className="lg-sweeper-item__title">
                          <strong>{item.targetAccountName}</strong>
                          <span className="lg-pill tabular-nums">{item.percentage}%</span>
                        </div>
                        <div className="lg-sweeper-item__desc">
                          {item.targetPlatform ? `Via ${item.targetPlatform} · ` : ""}
                          {item.rationale}
                        </div>
                      </div>
                    </div>

                    <div className="lg-sweeper-item__right tabular-nums">
                      <strong style={{ color: "var(--mint)" }}>
                        +{formatCurrency(item.amountUsd, 2, "USD")}
                      </strong>
                      <span>+₹{item.amountInr.toLocaleString()} INR/mo</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Direct Action Links */}
          <div className="lg-sweeper-actions-bar">
            <span className="lg-inline-meta">Execute this plan directly in your ledger:</span>
            <div className="lg-panel-actions">
              {onAddInvestment && (
                <button
                  type="button"
                  className="btn-ledger btn-ledger-secondary btn-ledger-sm"
                  onClick={onAddInvestment}
                >
                  <Plus size={13} strokeWidth={2} aria-hidden="true" />
                  New SIP Plan
                </button>
              )}
              {onAddAsset && (
                <button
                  type="button"
                  className="btn-ledger btn-ledger-secondary btn-ledger-sm"
                  onClick={onAddAsset}
                >
                  <Plus size={13} strokeWidth={2} aria-hidden="true" />
                  Add Asset
                </button>
              )}
              {onNavigateTab && (
                <>
                  <button
                    type="button"
                    className="btn-ledger btn-ledger-secondary btn-ledger-sm"
                    onClick={() => onNavigateTab("DEBTS")}
                  >
                    Debts
                    <ArrowUpRight size={13} strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn-ledger btn-ledger-secondary btn-ledger-sm"
                    onClick={() => onNavigateTab("INVESTMENTS")}
                  >
                    Investments
                    <ArrowUpRight size={13} strokeWidth={2} aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="ledger-modal-footer">
          <div className="lg-inline-meta tabular-nums">
            {strategy.title} · +{formatCurrency(strategy.totalSurplusUsd, 2, "USD")}/mo
          </div>

          <div className="lg-panel-actions">
            <button
              type="button"
              className="btn-ledger btn-ledger-secondary"
              onClick={handleCopyAllocationPlan}
            >
              {copiedPlan ? (
                <Check size={13} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Copy size={13} strokeWidth={2} aria-hidden="true" />
              )}
              {copiedPlan ? "Plan Copied" : "Copy Allocation Plan"}
            </button>
            <button
              type="button"
              className="btn-ledger btn-ledger-primary"
              onClick={onClose}
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
