"use client";

import React, { useMemo, useState } from "react";
import {
  ASSET_CATEGORIES,
  FinancialAssetRow,
  NetWorthSummary,
} from "@/lib/ledger/types";
import { formatCompactCurrency, formatCurrency, cleanNotesText, getAssetCurrency } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { NetWorthCompositionChart } from "./charts/NetWorthCompositionChart";
import { getAssetCategoryIcon, getCategoryToneVar } from "./ledgerIcons";
import {
  AlertCircle,
  Landmark,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

interface AssetsNetWorthProps {
  assets: FinancialAssetRow[];
  netWorth: NetWorthSummary;
  currency?: string;
  onAddAsset: () => void;
  onEditAsset: (asset: FinancialAssetRow) => void;
  onUpdateAsset: (asset: FinancialAssetRow) => void;
  onDeleteAsset: (id: string) => void;
}

const ASSET_CATEGORY_LABELS: Record<string, string> = {
  CASH_CHECKING: "Cash & Checking",
  HYSA: "High-Yield Savings",
  SAVINGS_HYSA: "High-Yield Savings",
  INVESTMENT: "Brokerage & Equities",
  RETIREMENT: "Retirement Accounts",
  REAL_ESTATE: "Real Estate",
  CRYPTO: "Crypto & Digital",
  OTHER: "Other Assets",
};

export const AssetsNetWorth: React.FC<AssetsNetWorthProps> = ({
  assets,
  netWorth,
  currency = "USD",
  onAddAsset,
  onEditAsset,
  onUpdateAsset,
  onDeleteAsset,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [editingBalanceId, setEditingBalanceId] = useState<string | null>(null);
  const [balanceDraft, setBalanceDraft] = useState<string>("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredAssets = useMemo(() => {
    if (selectedCategory === "ALL") return assets;
    if (selectedCategory === "LIQUID_GROUP") {
      return assets.filter(
        (a) =>
          a.category === "CASH_CHECKING" ||
          a.category === "HYSA" ||
          a.category === "SAVINGS_HYSA"
      );
    }
    return assets.filter((a) => a.category === selectedCategory);
  }, [assets, selectedCategory]);

  const allocationSegments = useMemo(() => {
    const items = [
      {
        key: "LIQUID_GROUP",
        label: "Liquid Cash",
        value: netWorth.totalLiquidCash,
        tone: "var(--mint)",
        bg: "color-mix(in oklab, var(--mint) var(--lg-plate-mix, 100%), var(--paper))",
        inkClass: "on-dark-plate",
      },
      {
        key: "INVESTMENT",
        label: "Investments",
        value: netWorth.totalInvestments,
        tone: "var(--cyan)",
        bg: "color-mix(in oklab, var(--cyan) var(--lg-plate-mix, 100%), var(--paper))",
        inkClass: "on-plate",
      },
      {
        key: "RETIREMENT",
        label: "Retirement",
        value: netWorth.totalRetirement,
        tone: "var(--violet)",
        bg: "color-mix(in oklab, var(--violet) var(--lg-hue-soft-mix, 52%), var(--paper))",
        inkClass: "on-plate",
      },
      {
        key: "REAL_ESTATE",
        label: "Real Estate",
        value: netWorth.totalRealEstate,
        tone: "var(--orange)",
        bg: "color-mix(in oklab, var(--orange) var(--lg-plate-mix, 100%), var(--paper))",
        inkClass: "on-plate",
      },
      {
        key: "CRYPTO",
        label: "Crypto",
        value: netWorth.totalCrypto,
        tone: "var(--yel)",
        bg: "color-mix(in oklab, var(--yel) var(--lg-plate-mix, 100%), var(--paper))",
        inkClass: "on-plate",
      },
      {
        key: "OTHER",
        label: "Other",
        value: netWorth.totalOtherAssets,
        tone: "var(--lime)",
        bg: "color-mix(in oklab, var(--lime) var(--lg-plate-mix, 100%), var(--paper))",
        inkClass: "on-plate",
      },
    ];
    return items
      .filter((s) => s.value > 0)
      .map((s) => {
        const exactPct = netWorth.totalAssets > 0 ? (s.value / netWorth.totalAssets) * 100 : 0;
        return {
          ...s,
          pct: exactPct,
          flexWeight: Math.max(2, exactPct),
        };
      });
  }, [netWorth]);

  const handleSaveQuickBalance = async (asset: FinancialAssetRow) => {
    const nextVal = parseFloat(balanceDraft);
    if (!Number.isFinite(nextVal) || nextVal < 0) {
      setActionError("Enter a valid non-negative asset valuation.");
      return;
    }
    setActionError(null);
    playSound.click();
    try {
      setBusyId(asset.id);
      const res = await fetch(`/api/financial/assets/${asset.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: nextVal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update balance");
      }
      playSound.fileIt();
      onUpdateAsset(data.asset || data);
      setEditingBalanceId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update balance");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (asset: FinancialAssetRow) => {
    setActionError(null);
    playSound.click();
    try {
      setBusyId(asset.id);
      const res = await fetch(`/api/financial/assets/${asset.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to delete asset");
      }
      playSound.bury();
      onDeleteAsset(asset.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete asset");
    } finally {
      setBusyId(null);
    }
  };

  const toggleMekkoFilter = (key: string) => {
    playSound.click();
    setSelectedCategory((prev) => (prev === key ? "ALL" : key));
  };

  return (
    <div className="lg-book-root">
      {/* 4-Cell Hard-Ruled Balance Sheet Hero Band */}
      <section className="lg-hero-band lg-hero-band--4" aria-label="Balance sheet headline totals">
        <div className="lg-hero-cell lg-hero-plate--lime">
          <span className="lg-cell-label">Verified Net Worth</span>
          <div className={`lg-hero-num lg-hero-num--med tabular-nums ${netWorth.netWorth < 0 ? "is-neg" : ""}`}>
            {formatCurrency(netWorth.netWorth, 0, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>{netWorth.debtToAssetRatioPct.toFixed(1)}% debt-to-asset ratio</span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--paper">
          <span className="lg-cell-label">Gross Assets</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(netWorth.totalAssets, 0, currency)}
          </div>
          <div className="lg-cell-foot">
            <span>{assets.length} tracked asset accounts</span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--paper">
          <span className="lg-cell-label">Liquid Cash</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(netWorth.totalLiquidCash, 0, currency)}
          </div>
          <div className="lg-cell-foot tabular-nums">
            <span>
              {netWorth.totalAssets > 0
                ? `${Math.round((netWorth.totalLiquidCash / netWorth.totalAssets) * 100)}% of assets`
                : "Checking & HYSA"}
            </span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--ink">
          <span className="lg-cell-label lg-cell-label--accent">Liabilities &amp; Intake</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums lg-rev-neg">
            {formatCurrency(netWorth.totalLiabilities, 0, currency)}
          </div>
          <div className="lg-cell-foot" style={{ justifyContent: "space-between", width: "100%" }}>
            <span>{netWorth.totalLiabilities > 0 ? "Active debt principals" : "Debt free"}</span>
            <button
              type="button"
              className="btn-ledger btn-ledger-primary btn-ledger-sm"
              onClick={() => {
                playSound.click();
                onAddAsset();
              }}
            >
              <Plus size={13} strokeWidth={2} aria-hidden="true" />
              Add Asset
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

      {/* Edge-to-Edge Marimekko Asset Class Allocation Band */}
      {allocationSegments.length > 0 && (
        <section className="lg-mekko-band" aria-label="Asset allocation breakdown">
          <div className="lg-mekko">
            {allocationSegments.map((seg) => {
              const isSelected = selectedCategory === seg.key;
              return (
                <button
                  key={seg.key}
                  type="button"
                  onClick={() => toggleMekkoFilter(seg.key)}
                  className={`lg-mekko__seg ${seg.inkClass} ${isSelected ? "is-selected" : ""}`}
                  style={{
                    flexGrow: seg.flexWeight,
                    background: seg.bg,
                  }}
                  title={`${seg.label}: ${formatCurrency(seg.value, 0, currency)} (${seg.pct.toFixed(1)}%)`}
                >
                  <span className="lg-mekko__label">{seg.label}</span>
                  <span className="lg-mekko__val tabular-nums">
                    {formatCompactCurrency(seg.value, currency)} · {Math.round(seg.pct)}%
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg-mekko-mobile-grid">
            {allocationSegments.map((seg) => {
              const isSelected = selectedCategory === seg.key;
              return (
                <button
                  key={`mob-${seg.key}`}
                  type="button"
                  onClick={() => toggleMekkoFilter(seg.key)}
                  className={`lg-mekko-mobile-cell ${isSelected ? "is-selected" : ""}`}
                >
                  <div className="lg-mekko-mobile-cell__top">
                    <span className="lg-swatch" style={{ background: seg.tone }} aria-hidden="true" />
                    <span>{seg.label}</span>
                  </div>
                  <strong className="tabular-nums">
                    {formatCompactCurrency(seg.value, currency)} ({Math.round(seg.pct)}%)
                  </strong>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 2:1 Split Balance Sheet Desk */}
      <div className="lg-desk">
        <section className="lg-desk__stream lg-desk__stream--flush" aria-label="Holdings and accounts directory">
          <div className="lg-subbar">
            <div className="lg-filter-pills" role="group" aria-label="Filter assets by category">
              <button
                type="button"
                className={`lg-filter-pill ${selectedCategory === "ALL" ? "active" : ""}`}
                onClick={() => {
                  playSound.click();
                  setSelectedCategory("ALL");
                }}
              >
                All ({assets.length})
              </button>
              {ASSET_CATEGORIES.map((cat) => {
                const count = assets.filter((a) => a.category === cat).length;
                if (count === 0) return null;
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`lg-filter-pill ${selectedCategory === cat ? "active" : ""}`}
                    onClick={() => {
                      playSound.click();
                      setSelectedCategory(cat);
                    }}
                  >
                    {ASSET_CATEGORY_LABELS[cat] || cat} ({count})
                  </button>
                );
              })}
            </div>

            <span className="lg-panel-badge tabular-nums">
              {filteredAssets.length} shown
            </span>
          </div>

          {filteredAssets.length === 0 ? (
            <div className="lg-folio-empty-pad">
              <div className="lg-empty-state">
                <Landmark size={24} strokeWidth={1.75} aria-hidden="true" />
                <p className="lg-empty-title">No assets in this category</p>
                <p className="lg-empty-copy">
                  Add bank checking/savings balances, investment accounts, retirement funds, real estate, crypto, or collectibles.
                </p>
                <button type="button" className="btn-ledger btn-ledger-primary" onClick={onAddAsset}>
                  <Plus size={14} strokeWidth={2} aria-hidden="true" />
                  Add First Asset
                </button>
              </div>
            </div>
          ) : (
            <div className="lg-folio-grid">
              {filteredAssets.map((asset) => {
                const Icon = getAssetCategoryIcon(asset.category);
                const toneVar = getCategoryToneVar(asset.category);
                const assetCurrency = getAssetCurrency(asset, currency);
                const notesText = cleanNotesText(asset.notes);
                const isEditingVal = editingBalanceId === asset.id;

                return (
                  <article key={asset.id} className="lg-folio-cell">
                    <div className="sub-card-top">
                      <div className="sub-card-identity">
                        <span
                          className="lg-icon-badge lg-icon-badge-lg"
                          style={{
                            borderColor: `color-mix(in srgb, ${toneVar} 45%, var(--border-ink))`,
                            backgroundColor: `color-mix(in srgb, ${toneVar} 20%, var(--card))`,
                            color: "var(--ink)",
                          }}
                        >
                          <Icon size={16} strokeWidth={2} aria-hidden="true" />
                        </span>
                        <div className="sub-card-title-group">
                          <div className="sub-card-name">{asset.name}</div>
                          <div className="sub-card-meta">
                            <span>{ASSET_CATEGORY_LABELS[asset.category] || asset.category}</span>
                            {asset.institution && <span>· {asset.institution}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="sub-card-amount-wrap tabular-nums">
                        <div className="sub-card-amount">
                          {formatCurrency(asset.value, 2, assetCurrency)}
                        </div>
                        <div className="sub-card-cadence">{assetCurrency}</div>
                      </div>
                    </div>

                    <div className="sub-card-badges">
                      {asset.expectedYield != null && (
                        <span className="lg-pill lg-pill-mint tabular-nums">
                          {asset.expectedYield.toFixed(2)}% APY / yield
                        </span>
                      )}
                      {assetCurrency !== currency && (
                        <span className="lg-pill lg-pill-cyan">FX → {currency}</span>
                      )}
                    </div>

                    {notesText && <p className="sub-card-notes">{notesText}</p>}

                    {isEditingVal ? (
                      <div className="debt-pay-inputs">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="lg-input lg-input-sm tabular-nums"
                          aria-label={`Updated balance for ${asset.name}`}
                          value={balanceDraft}
                          onChange={(e) => setBalanceDraft(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn-ledger btn-ledger-primary btn-ledger-xs"
                          disabled={busyId === asset.id}
                          onClick={() => handleSaveQuickBalance(asset)}
                        >
                          {busyId === asset.id ? "Saving…" : "Save"}
                        </button>
                        <button
                          type="button"
                          className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                          onClick={() => setEditingBalanceId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="sub-card-actions">
                        <button
                          type="button"
                          className="btn-ledger btn-ledger-secondary btn-ledger-sm"
                          onClick={() => {
                            setEditingBalanceId(asset.id);
                            setBalanceDraft(String(asset.value));
                          }}
                        >
                          Update Value
                        </button>

                        <div className="sub-card-icon-actions">
                          <button
                            type="button"
                            className="btn-ledger-icon"
                            title="Edit asset"
                            aria-label={`Edit ${asset.name}`}
                            onClick={() => {
                              playSound.click();
                              onEditAsset(asset);
                            }}
                          >
                            <Pencil size={14} strokeWidth={2} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn-ledger-icon btn-ledger-icon-danger"
                            disabled={busyId === asset.id}
                            title="Delete asset"
                            aria-label={`Delete ${asset.name}`}
                            onClick={() => handleDelete(asset)}
                          >
                            <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="lg-desk__side lg-desk__side--flush" aria-label="Net worth composition sunburst">
          <NetWorthCompositionChart netWorth={netWorth} assets={assets} currency={currency} />
        </aside>
      </div>
    </div>
  );
};
