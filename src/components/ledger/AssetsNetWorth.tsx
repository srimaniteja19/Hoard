"use client";

import React, { useMemo, useState } from "react";
import {
  ASSET_CATEGORIES,
  FinancialAssetRow,
  NetWorthSummary,
} from "@/lib/ledger/types";
import {
  cleanNotesText,
  formatCurrency,
  getAssetCurrency,
} from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { NetWorthCompositionChart } from "./charts/NetWorthCompositionChart";
import { getAssetCategoryIcon, getCategoryToneVar } from "./ledgerIcons";
import {
  AlertCircle,
  CreditCard,
  Landmark,
  Layers,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Wallet,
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
    return assets.filter((a) => a.category === selectedCategory);
  }, [assets, selectedCategory]);

  const allocationSegments = useMemo(() => {
    const items = [
      { key: "LIQUID_CASH", label: "Liquid Cash", value: netWorth.totalLiquidCash, tone: "var(--mint)" },
      { key: "INVESTMENT", label: "Investments", value: netWorth.totalInvestments, tone: "var(--cyan)" },
      { key: "RETIREMENT", label: "Retirement", value: netWorth.totalRetirement, tone: "var(--violet)" },
      { key: "REAL_ESTATE", label: "Real Estate", value: netWorth.totalRealEstate, tone: "var(--orange)" },
      { key: "CRYPTO", label: "Crypto", value: netWorth.totalCrypto, tone: "var(--yel)" },
      { key: "OTHER", label: "Other Assets", value: netWorth.totalOtherAssets, tone: "var(--pink)" },
    ];
    return items
      .filter((s) => s.value > 0)
      .map((s) => ({
        ...s,
        pct: netWorth.totalAssets > 0 ? (s.value / netWorth.totalAssets) * 100 : 0,
      }));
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

  return (
    <div className="sub-tracker-container">
      {/* Toolbar */}
      <div className="sub-toolbar">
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

        <button
          type="button"
          className="btn-ledger btn-ledger-primary"
          onClick={() => {
            playSound.click();
            onAddAsset();
          }}
        >
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
          Add Asset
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

      {/* KPI Strip */}
      <div className="lg-stats-grid lg-stats-grid-4">
        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Net Worth</span>
            <span className="lg-stat-icon" style={{ color: "var(--mint)" }}>
              <ShieldCheck size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div
            className="lg-stat-value tabular-nums"
            style={{ color: netWorth.netWorth >= 0 ? "var(--ink)" : "var(--pink)" }}
          >
            {formatCurrency(netWorth.netWorth, 2, currency)}
          </div>
          <div className="lg-stat-sub tabular-nums">
            {netWorth.debtToAssetRatioPct.toFixed(1)}% debt-to-asset ratio
          </div>
        </div>

        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Gross Assets</span>
            <span className="lg-stat-icon" style={{ color: "var(--cyan)" }}>
              <Landmark size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="lg-stat-value tabular-nums">
            {formatCurrency(netWorth.totalAssets, 2, currency)}
          </div>
          <div className="lg-stat-sub">{assets.length} tracked asset accounts</div>
        </div>

        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Liquid Cash</span>
            <span className="lg-stat-icon" style={{ color: "var(--mint)" }}>
              <Wallet size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="lg-stat-value tabular-nums">
            {formatCurrency(netWorth.totalLiquidCash, 2, currency)}
          </div>
          <div className="lg-stat-sub tabular-nums">
            {netWorth.totalAssets > 0
              ? `${Math.round((netWorth.totalLiquidCash / netWorth.totalAssets) * 100)}% of assets`
              : "Checking & HYSA"}
          </div>
        </div>

        <div className="lg-stat-card">
          <div className="lg-stat-head">
            <span className="lg-stat-label">Total Liabilities</span>
            <span className="lg-stat-icon" style={{ color: "var(--pink)" }}>
              <CreditCard size={15} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="lg-stat-value tabular-nums" style={{ color: "var(--pink)" }}>
            {formatCurrency(netWorth.totalLiabilities, 2, currency)}
          </div>
          <div className="lg-stat-sub">Active debt principals</div>
        </div>
      </div>

      {/* Allocation Bar & Composition Chart */}
      {allocationSegments.length > 0 && (
        <section className="lg-panel">
          <div className="lg-panel-header">
            <div className="lg-panel-title-wrap">
              <Layers size={15} strokeWidth={2} aria-hidden="true" />
              <h3 className="lg-panel-title">Asset Allocation</h3>
            </div>
            <span className="lg-panel-badge tabular-nums">
              {formatCurrency(netWorth.totalAssets, 2, currency)} total
            </span>
          </div>

          <div className="nw-alloc-bar" aria-label="Asset allocation breakdown">
            {allocationSegments.map((seg) => (
              <div
                key={seg.key}
                className="nw-alloc-segment"
                style={{ width: `${Math.max(2, seg.pct)}%`, backgroundColor: seg.tone }}
                title={`${seg.label}: ${formatCurrency(seg.value, 2, currency)} (${seg.pct.toFixed(1)}%)`}
              />
            ))}
          </div>

          <div className="nw-alloc-legend tabular-nums">
            {allocationSegments.map((seg) => (
              <div key={seg.key} className="nw-alloc-legend-item">
                <span className="nw-alloc-swatch" style={{ backgroundColor: seg.tone }} />
                <span>{seg.label}</span>
                <strong>{formatCurrency(seg.value, 2, currency)}</strong>
                <span className="lg-table-muted">({seg.pct.toFixed(1)}%)</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <NetWorthCompositionChart netWorth={netWorth} assets={assets} currency={currency} />

      {/* Asset Accounts Grid */}
      <section className="lg-panel">
        <div className="lg-panel-header">
          <div className="lg-panel-title-wrap">
            <Landmark size={15} strokeWidth={2} aria-hidden="true" />
            <h3 className="lg-panel-title">Holdings & Accounts</h3>
          </div>
          <span className="lg-panel-badge tabular-nums">
            {filteredAssets.length} shown
          </span>
        </div>

        {filteredAssets.length === 0 ? (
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
        ) : (
          <div className="sub-cards-grid">
            {filteredAssets.map((asset) => {
              const Icon = getAssetCategoryIcon(asset.category);
              const toneVar = getCategoryToneVar(asset.category);
              const assetCurrency = getAssetCurrency(asset, currency);
              const notesText = cleanNotesText(asset.notes);
              const isEditingVal = editingBalanceId === asset.id;

              return (
                <article
                  key={asset.id}
                  className="sub-card"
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
    </div>
  );
};
