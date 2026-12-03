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

  return (
    <div className="lg-stack-lg">
      {/* ── TOP BURN SUMMARY BANNER ── */}
      <div className="lg-panel lg-subview-hero">
        <div>
          <h3 className="lg-subview-hero__title">
            Recurring Commitments ({subscriptions.length} services)
          </h3>
          <div className="lg-subview-hero__figures">
            <span className="lg-big-figure">
              {formatCurrency(activeMonthlyBurn, 2, currency)}
              <span className="lg-figure-unit">/mo</span>
            </span>
            <span className="lg-pill is-pos">
              {formatCurrency(activeYearlyBurn, 0, currency)} / year
            </span>
          </div>
        </div>

        <div className="lg-subview-hero__controls">
          <div className="debt-strategy-toggle">
            <button
              type="button"
              className={`debt-strategy-btn ${viewCadence === "MONTHLY" ? "active" : ""}`}
              onClick={() => {
                playSound.click();
                setViewCadence("MONTHLY");
              }}
            >
              Monthly
            </button>
            <button
              type="button"
              className={`debt-strategy-btn ${viewCadence === "YEARLY" ? "active" : ""}`}
              onClick={() => {
                playSound.click();
                setViewCadence("YEARLY");
              }}
            >
              Annual
            </button>
          </div>

          <button type="button" className="btn-ledger btn-ledger-primary" onClick={onAddSubscription}>
            <Plus size={14} aria-hidden="true" />
            Add subscription
          </button>
        </div>
      </div>

      {/* ── INTERACTIVE DONUT BREAKDOWN ── */}
      {subscriptions.length > 0 && (
        <SubscriptionBreakdownChart
          subscriptions={subscriptions}
          onSelectCategory={(cat) => setSelectedCategory(cat)}
          currency={currency}
        />
      )}

      {/* ── TOOLBAR & CATEGORY CHIPS ── */}
      <div className="sub-toolbar">
        <div className="sub-filter-group">
          <button
            type="button"
            className={`sub-filter-btn ${selectedCategory === "ALL" ? "active" : ""}`}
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
                className={`sub-filter-btn ${selectedCategory === cat ? "active" : ""}`}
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

        <div className="sub-filter-group">
          <button
            type="button"
            className={`sub-filter-btn ${statusFilter === "ALL" ? "active" : ""}`}
            onClick={() => setStatusFilter("ALL")}
          >
            All status
          </button>
          <button
            type="button"
            className={`sub-filter-btn ${statusFilter === "ACTIVE" ? "active" : ""}`}
            onClick={() => setStatusFilter("ACTIVE")}
          >
            Active ({subscriptions.filter((s) => s.status === "ACTIVE" || s.status === "TRIAL").length})
          </button>
          <button
            type="button"
            className={`sub-filter-btn ${statusFilter === "PAUSED" ? "active" : ""}`}
            onClick={() => setStatusFilter("PAUSED")}
          >
            Paused ({subscriptions.filter((s) => s.status === "PAUSED").length})
          </button>
        </div>
      </div>

      {/* ── SUBSCRIPTIONS GRID ── */}
      {filteredSubscriptions.length === 0 ? (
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
      ) : (
        <div className="sub-grid">
          {filteredSubscriptions.map((sub, index) => {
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

            const isUrgent = daysUntil <= 3 && daysUntil >= 0;

            return (
              <div
                key={sub.id}
                className={`sub-card-editorial ${isPaused ? "is-paused" : ""}`}
                style={
                  {
                    "--card-accent": catTone,
                    "--cat-tone": catTone,
                    "--sub-index": index,
                  } as React.CSSProperties
                }
              >
                <div className="sub-card-header">
                  <span className="sub-card-category">
                    <span className="sub-card-category-icon" style={{ background: catTone }}>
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
                    <h4 className="sub-card-title">{sub.name}</h4>
                    <div className="sub-card-price-box">
                      <span className="sub-card-price">
                        {formatCurrency(displayPrice, 2, subCurrency)}
                      </span>
                      <span className="sub-card-price-unit">{displayUnit}</span>
                      {usdEquivalent !== null && (
                        <div className="lg-inline-meta">
                          ~{formatCurrency(usdEquivalent, 2, currency)}
                        </div>
                      )}
                    </div>
                  </div>

                  {sub.status !== "PAUSED" && (
                    <div className={`sub-card-renewal ${isUrgent ? "urgent" : ""}`}>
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
                  <button
                    type="button"
                    className="btn-card-action btn-card-delete"
                    onClick={() => handleDelete(sub.id)}
                    aria-label={`Delete ${sub.name}`}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
