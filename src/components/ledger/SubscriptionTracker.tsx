"use client";

import React, { useState, useMemo } from "react";
import {
  FinancialSubscriptionRow,
  SubscriptionCategory,
  SUBSCRIPTION_CATEGORIES,
  CATEGORY_THEMES,
} from "@/lib/ledger/types";
import {
  normalizeCadenceToMonthly,
  normalizeCadenceToYearly,
  calculateDaysUntilRenewal,
} from "@/lib/ledger/subscriptionMetrics";
import { formatCurrency } from "@/lib/ledger/formatters";
import { convertToUsd } from "@/lib/ledger/fx";
import { playSound } from "@/lib/sound";
import { SubscriptionBreakdownChart } from "./charts/SubscriptionBreakdownChart";
import { getCategoryToneVar, getSubscriptionCategoryIcon } from "./ledgerIcons";
import {
  Calendar,
  ExternalLink,
  Package,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";

interface SubscriptionTrackerProps {
  subscriptions: FinancialSubscriptionRow[];
  onAddSubscription: () => void;
  onEditSubscription: (sub: FinancialSubscriptionRow) => void;
  onUpdateSubscription: (sub: FinancialSubscriptionRow) => void;
  onDeleteSubscription: (id: string) => void;
  currency?: string;
}

export const SubscriptionTracker: React.FC<SubscriptionTrackerProps> = ({
  subscriptions,
  onAddSubscription,
  onEditSubscription,
  onUpdateSubscription,
  onDeleteSubscription,
  currency = "USD",
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [viewCadence, setViewCadence] = useState<"MONTHLY" | "YEARLY">("MONTHLY");

  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter((sub) => {
      if (selectedCategory !== "ALL" && sub.category !== selectedCategory) return false;
      if (statusFilter === "ACTIVE" && sub.status !== "ACTIVE" && sub.status !== "TRIAL") return false;
      if (statusFilter === "PAUSED" && sub.status !== "PAUSED") return false;
      if (statusFilter === "TRIAL" && sub.status !== "TRIAL") return false;
      return true;
    });
  }, [subscriptions, selectedCategory, statusFilter]);

  const activeMonthlyBurn = useMemo(() => {
    return subscriptions
      .filter((s) => s.status === "ACTIVE" || s.status === "TRIAL")
      .reduce((sum, s) => {
        const raw = normalizeCadenceToMonthly(s.amount, s.cadence as any);
        return sum + convertToUsd(raw, s.currency || "USD");
      }, 0);
  }, [subscriptions]);

  const activeYearlyBurn = useMemo(() => {
    return subscriptions
      .filter((s) => s.status === "ACTIVE" || s.status === "TRIAL")
      .reduce((sum, s) => {
        const raw = normalizeCadenceToYearly(s.amount, s.cadence as any);
        return sum + convertToUsd(raw, s.currency || "USD");
      }, 0);
  }, [subscriptions]);

  const handleTogglePause = async (sub: FinancialSubscriptionRow) => {
    playSound.click();
    const newStatus = sub.status === "PAUSED" ? "ACTIVE" : "PAUSED";
    try {
      const res = await fetch(`/api/financial/subscriptions/${sub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        const updated = await res.json();
        onUpdateSubscription(updated);
        playSound.fileIt();
      }
    } catch {
      // ignore
    }
  };

  const handleDelete = async (subId: string) => {
    if (!confirm("Remove this recurring commitment?")) return;
    playSound.bury();
    try {
      const res = await fetch(`/api/financial/subscriptions/${subId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        onDeleteSubscription(subId);
      }
    } catch {
      // ignore
    }
  };

  const activeSubscriptionsCount = useMemo(
    () => subscriptions.filter((s) => s.status === "ACTIVE" || s.status === "TRIAL").length,
    [subscriptions]
  );

  const pausedSubscriptionsCount = useMemo(
    () => subscriptions.filter((s) => s.status === "PAUSED").length,
    [subscriptions]
  );

  const urgentRenewalsCount = useMemo(() => {
    return subscriptions.filter((sub) => {
      if (sub.status === "PAUSED") return false;
      const { daysUntil } = calculateDaysUntilRenewal(
        sub.billingDay,
        sub.status === "TRIAL" && sub.trialEndsDate ? sub.trialEndsDate : sub.nextRenewalDate
      );
      return daysUntil >= 0 && daysUntil <= 3;
    }).length;
  }, [subscriptions]);

  return (
    <div className="lg-book-root">
      {/* ── 3-CELL HARD-RULED SUBSCRIPTIONS HERO BAND ── */}
      <section className="lg-hero-band" aria-label="Recurring commitment totals">
        <div className="lg-hero-cell lg-hero-plate--paper">
          <span className="lg-cell-label">Active Monthly Burn</span>
          <div className="lg-hero-num tabular-nums">
            {formatCurrency(activeMonthlyBurn, 2, currency)}
          </div>
          <div className="lg-cell-foot">
            <span>
              {activeSubscriptionsCount} active · {pausedSubscriptionsCount} paused
            </span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--violet">
          <span className="lg-cell-label">Annualized Commitment</span>
          <div className="lg-hero-num lg-hero-num--med tabular-nums">
            {formatCurrency(activeYearlyBurn, 0, currency)}
          </div>
          <div className="lg-cell-foot">
            <span>
              {urgentRenewalsCount > 0
                ? `${urgentRenewalsCount} renewing within 3 days`
                : `${subscriptions.length} tracked recurring services`}
            </span>
          </div>
        </div>

        <div className="lg-hero-cell lg-hero-plate--ink">
          <span className="lg-cell-label lg-cell-label--accent">Cadence &amp; Intake</span>
          <div className="lg-segmented lg-segmented--ink" role="group" aria-label="Price display cadence">
            <button
              type="button"
              className={`lg-seg-btn ${viewCadence === "MONTHLY" ? "active" : ""}`}
              onClick={() => {
                playSound.click();
                setViewCadence("MONTHLY");
              }}
            >
              Monthly
            </button>
            <button
              type="button"
              className={`lg-seg-btn ${viewCadence === "YEARLY" ? "active" : ""}`}
              onClick={() => {
                playSound.click();
                setViewCadence("YEARLY");
              }}
            >
              Annual
            </button>
          </div>
          <div className="lg-cell-foot">
            <button type="button" className="btn-ledger btn-ledger-primary" onClick={onAddSubscription}>
              <Plus size={14} aria-hidden="true" />
              Add subscription
            </button>
          </div>
        </div>
      </section>

      {/* ── FLUSH FILTER BAR ── */}
      <div className="lg-subbar">
        <div className="lg-filter-pills" role="group" aria-label="Filter subscriptions by sector">
          <button
            type="button"
            className={`lg-filter-pill ${selectedCategory === "ALL" ? "active" : ""}`}
            onClick={() => setSelectedCategory("ALL")}
          >
            All ({subscriptions.length})
          </button>
          {SUBSCRIPTION_CATEGORIES.map((cat) => {
            const count = subscriptions.filter((s) => s.category === cat).length;
            if (count === 0) return null;
            const theme = CATEGORY_THEMES[cat];
            const CatIcon = getSubscriptionCategoryIcon(cat);
            return (
              <button
                key={cat}
                type="button"
                className={`lg-filter-pill ${selectedCategory === cat ? "active" : ""}`}
                onClick={() => setSelectedCategory(cat)}
              >
                <CatIcon size={12} aria-hidden="true" />
                <span>
                  {theme.label} ({count})
                </span>
              </button>
            );
          })}
        </div>

        <div className="lg-segmented" role="group" aria-label="Filter subscriptions by status">
          <button
            type="button"
            className={`lg-seg-btn ${statusFilter === "ALL" ? "active" : ""}`}
            onClick={() => setStatusFilter("ALL")}
          >
            All
          </button>
          <button
            type="button"
            className={`lg-seg-btn ${statusFilter === "ACTIVE" ? "active" : ""}`}
            onClick={() => setStatusFilter("ACTIVE")}
          >
            Active ({activeSubscriptionsCount})
          </button>
          <button
            type="button"
            className={`lg-seg-btn ${statusFilter === "PAUSED" ? "active" : ""}`}
            onClick={() => setStatusFilter("PAUSED")}
          >
            Paused ({pausedSubscriptionsCount})
          </button>
        </div>
      </div>

      {/* ── 2:1 SPLIT FOLIO MATRIX & BURN RING ── */}
      <div className="lg-desk">
        <section className="lg-desk__stream lg-desk__stream--flush" aria-label="Subscription services schedule">
          {filteredSubscriptions.length === 0 ? (
            <div className="lg-folio-empty-pad">
              <div className="lg-empty-card">
                <Package size={28} className="lg-empty-card__icon" aria-hidden="true" />
                <h4>
                  {subscriptions.length === 0 ? "No subscriptions recorded" : "No matching subscriptions"}
                </h4>
                <p>
                  {subscriptions.length === 0
                    ? "Track recurring SaaS, media, fitness, and infrastructure commitments to spot forgotten leaks."
                    : "Try changing your active category or status filters above."}
                </p>
                <button type="button" className="btn-ledger btn-ledger-primary" onClick={onAddSubscription}>
                  <Plus size={14} aria-hidden="true" />
                  Add subscription
                </button>
              </div>
            </div>
          ) : (
            <div className="lg-folio-grid">
              {filteredSubscriptions.map((sub) => {
                const cat = (sub.category as SubscriptionCategory) || "OTHER";
                const theme = CATEGORY_THEMES[cat] || CATEGORY_THEMES.OTHER;
                const subCurrency = (sub.currency || currency).toUpperCase();
                const CatIcon = getSubscriptionCategoryIcon(cat);
                const catTone = getCategoryToneVar(cat);

                const isPaused = sub.status === "PAUSED";
                const isTrial = sub.status === "TRIAL";

                const displayPrice =
                  viewCadence === "MONTHLY"
                    ? normalizeCadenceToMonthly(sub.amount, sub.cadence as any)
                    : normalizeCadenceToYearly(sub.amount, sub.cadence as any);

                const displayUnit = viewCadence === "MONTHLY" ? "/ mo" : "/ yr";
                const isForeign = subCurrency !== currency;
                const usdEquivalent = isForeign ? convertToUsd(displayPrice, subCurrency) : null;

                const { daysUntil, formattedDate } = calculateDaysUntilRenewal(
                  sub.billingDay,
                  sub.status === "TRIAL" && sub.trialEndsDate ? sub.trialEndsDate : sub.nextRenewalDate
                );

                const isUrgent = !isPaused && daysUntil <= 3 && daysUntil >= 0;

                return (
                  <article
                    key={sub.id}
                    className={`lg-folio-cell ${isPaused ? "is-paused" : isUrgent ? "is-urgent" : ""}`}
                  >
                    <div className="sub-card-header">
                      <span className="sub-card-category">
                        <span
                          className="sub-card-category-icon"
                          style={{
                            backgroundColor: `color-mix(in oklab, ${catTone} 28%, var(--paper))`,
                          }}
                        >
                          <CatIcon size={12} aria-hidden="true" />
                        </span>
                        <span>{theme.label}</span>
                      </span>

                      <span
                        className={`lg-pill ${
                          isPaused ? "is-neutral" : isTrial ? "is-warn" : "is-pos"
                        }`}
                      >
                        {isPaused ? "Paused" : isTrial ? "Trial" : "Active"}
                      </span>
                    </div>

                    <div className="sub-card-body">
                      <div className="sub-card-title-row">
                        <h4 className="sub-card-title" style={{ flex: 1 }}>
                          {sub.name}
                        </h4>
                        <div className="sub-card-price-box">
                          <span className="sub-card-price">
                            {formatCurrency(displayPrice, 2, subCurrency)}
                          </span>
                          <span className="sub-card-price-unit"> {displayUnit}</span>
                          {usdEquivalent !== null && (
                            <div className="lg-inline-meta">
                              ~{formatCurrency(usdEquivalent, 2, currency)}
                            </div>
                          )}
                        </div>
                      </div>

                      {sub.status !== "PAUSED" && (
                        <div className={`sub-card-renewal ${isUrgent ? "is-warn" : ""}`}>
                          <Calendar size={12} aria-hidden="true" />
                          <span>
                            {sub.status === "TRIAL"
                              ? "Trial ends in "
                              : daysUntil === 0
                              ? "Renews "
                              : "Renews in "}
                            <b>{daysUntil === 0 ? "today" : `${daysUntil} ${daysUntil === 1 ? "day" : "days"}`}</b>
                            {formattedDate && <span className="lg-inline-meta">({formattedDate})</span>}
                          </span>
                        </div>
                      )}

                      {sub.notes && <div className="sub-card-notes">“{sub.notes}”</div>}
                    </div>

                    <div className="sub-card-footer">
                      <div className="sub-card-icon-actions">
                        {sub.url && (
                          <a
                            href={sub.url}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-card-action"
                          >
                            <span>Portal</span>
                            <ExternalLink size={11} aria-hidden="true" />
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn-card-action"
                          onClick={() => {
                            playSound.click();
                            onEditSubscription(sub);
                          }}
                        >
                          <Pencil size={11} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn-card-action"
                          onClick={() => handleTogglePause(sub)}
                        >
                          {isPaused ? <Play size={11} aria-hidden="true" /> : <Pause size={11} aria-hidden="true" />}
                          <span>{isPaused ? "Resume" : "Pause"}</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn-card-action btn-card-delete"
                        onClick={() => handleDelete(sub.id)}
                        aria-label={`Delete ${sub.name}`}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="lg-desk__side lg-desk__side--flush" aria-label="Subscription sector breakdown">
          {subscriptions.length > 0 ? (
            <SubscriptionBreakdownChart
              subscriptions={subscriptions}
              onSelectCategory={(cat) => setSelectedCategory(cat)}
              currency={currency}
            />
          ) : (
            <div className="lg-folio-empty-pad">
              <div className="lg-empty-inline">Add recurring services to inspect sector weight.</div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
