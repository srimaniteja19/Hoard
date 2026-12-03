"use client";

import React, { useMemo, useState } from "react";
import {
  AuditSubscriptionCull,
  AuditTacticalAction,
  FinancialAuditAnalysis,
  FinancialAuditRow,
} from "@/lib/ledger/types";
import { formatCurrency, getCurrencySymbol } from "@/lib/ledger/formatters";
import { playSound } from "@/lib/sound";
import { AuditTrajectoryChart } from "./charts/AuditTrajectoryChart";
import { LedgerErrorBoundary } from "./LedgerErrorBoundary";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Copy,
  Flame,
  ListChecks,
  MessageSquareQuote,
  PieChart,
  RefreshCw,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import { useModalDialog } from "./useModalDialog";

interface LedgerAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  latestAudit: FinancialAuditRow | null;
  onAuditGenerated: (audit: FinancialAuditRow) => void;
}

type AuditTab = "OVERVIEW" | "TRAJECTORY" | "CULLS" | "DEBT_SIP" | "CHECKLIST";

const PILLAR_LABELS: Array<{
  key: "runway" | "debt" | "burn" | "wealth";
  fallbackTitle: string;
}> = [
  { key: "runway", fallbackTitle: "Emergency Runway" },
  { key: "debt", fallbackTitle: "Debt Load" },
  { key: "burn", fallbackTitle: "Fixed Burn Efficiency" },
  { key: "wealth", fallbackTitle: "Wealth Velocity" },
];

export const LedgerAuditModal: React.FC<LedgerAuditModalProps> = ({
  isOpen,
  onClose,
  latestAudit,
  onAuditGenerated,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [activeTab, setActiveTab] = useState<AuditTab>("OVERVIEW");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [expandedScriptIndex, setExpandedScriptIndex] = useState<number | null>(null);
  const [completedTaskIds, setCompletedTaskIds] = useState<Record<string, boolean>>({});

  const analysis = latestAudit?.analysis as unknown as FinancialAuditAnalysis | undefined;
  const currency = analysis?.currency || "USD";
  const sym = getCurrencySymbol(currency);

  const totalAnnualCullSavings = useMemo(() => {
    if (!analysis?.subscriptionCullList || !Array.isArray(analysis.subscriptionCullList)) {
      return 0;
    }
    return analysis.subscriptionCullList.reduce(
      (acc, c) => acc + (Number(c?.annualSavings) || 0),
      0
    );
  }, [analysis]);

  const handleRunAudit = async () => {
    try {
      setLoading(true);
      setError(null);
      playSound.click();

      const res = await fetch("/api/financial/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate financial audit");
      }

      onAuditGenerated(data.audit);
      playSound.fileIt();
      setActiveTab("OVERVIEW");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to synthesize audit");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyExecutiveBrief = () => {
    if (!analysis) return;
    playSound.click();

    const brief = [
      "HOARD FINANCIAL HEALTH AUDIT",
      `Date: ${latestAudit?.createdAt ? new Date(latestAudit.createdAt).toLocaleDateString() : new Date().toLocaleDateString()}`,
      `Overall Health Score: ${analysis.healthScore ?? 75}/100`,
      "",
      "Executive Summary:",
      analysis.summaryVerdict || "Financial velocity analyzed.",
      "",
      "4-Pillar Scorecard:",
      `- Emergency Runway: ${analysis.pillars?.runway?.score ?? "N/A"}/100 (${analysis.pillars?.runway?.status ?? analysis.runwayAnalysis?.safetyEvaluation ?? "STABLE"})`,
      `- Debt Control: ${analysis.pillars?.debt?.score ?? "N/A"}/100 (${analysis.pillars?.debt?.status ?? "N/A"})`,
      `- Fixed Burn Efficiency: ${analysis.pillars?.burn?.score ?? "N/A"}/100 (${analysis.pillars?.burn?.status ?? "N/A"})`,
      `- Wealth Velocity: ${analysis.pillars?.wealth?.score ?? "N/A"}/100 (${analysis.pillars?.wealth?.status ?? "N/A"})`,
      "",
      `Subscription Review Targets (Annual Savings: ${sym}${totalAnnualCullSavings.toLocaleString()}):`,
      Array.isArray(analysis.subscriptionCullList) && analysis.subscriptionCullList.length > 0
        ? analysis.subscriptionCullList
            .map((c) => `- ${c.name}: +${sym}${c.annualSavings}/yr (${c.reason})`)
            .join("\n")
        : "- None flagged",
      "",
      `Debt Strategy (${analysis.debtAccelerationStrategy?.recommendedStrategy || "AVALANCHE"}):`,
      `- Priority Target: ${analysis.debtAccelerationStrategy?.targetPriorityDebt || "Primary balance"}`,
      `- Extra Monthly Target: +${sym}${analysis.debtAccelerationStrategy?.extraPaymentRecommendation ?? 0}/mo`,
      `- Projected Interest Savings: ${sym}${(analysis.debtAccelerationStrategy?.projectedInterestSavings ?? 0).toLocaleString()}`,
    ].join("\n");

    navigator.clipboard.writeText(brief);
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 2000);
  };

  const toggleTask = (taskId: string) => {
    playSound.click();
    setCompletedTaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  if (!isOpen) return null;

  const getScoreTone = (score: number) => {
    if (score >= 80) return "var(--mint)";
    if (score >= 60) return "var(--yel)";
    if (score >= 40) return "var(--orange)";
    return "var(--pink)";
  };

  const navItems: Array<{ id: AuditTab; label: string; icon: typeof ShieldCheck }> = [
    { id: "OVERVIEW", label: "Overview", icon: ShieldCheck },
    { id: "TRAJECTORY", label: "Trajectory", icon: TrendingUp },
    { id: "CULLS", label: "Subscriptions", icon: Scissors },
    { id: "DEBT_SIP", label: "Debt & SIP", icon: Target },
    { id: "CHECKLIST", label: "Action Plan", icon: ListChecks },
  ];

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
            <Sparkles size={17} strokeWidth={2} style={{ color: "var(--violet)" }} aria-hidden="true" />
            <h2 id={titleId} className="ledger-modal-title">
              Financial Health Audit
            </h2>
          </div>

          <div className="lg-panel-actions">
            {analysis && (
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                onClick={handleCopyExecutiveBrief}
              >
                {copiedBrief ? <Check size={12} strokeWidth={2} /> : <Copy size={12} strokeWidth={2} />}
                {copiedBrief ? "Copied" : "Copy Brief"}
              </button>
            )}
            <button
              type="button"
              className="btn-ledger btn-ledger-primary btn-ledger-xs"
              onClick={handleRunAudit}
              disabled={loading}
            >
              <RefreshCw
                size={12}
                strokeWidth={2}
                className={loading ? "lg-spin" : undefined}
                aria-hidden="true"
              />
              {loading ? "Analyzing…" : analysis ? "Re-run Audit" : "Run Audit"}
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

        <div className="ledger-modal-body">
          {error && (
            <div className="lg-inline-banner lg-inline-banner-error" role="alert">
              <AlertCircle size={15} strokeWidth={2} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="lg-empty-state">
              <RefreshCw size={24} strokeWidth={2} className="lg-spin" aria-hidden="true" />
              <p className="lg-empty-title">Running full balance-sheet and cash-flow audit…</p>
              <p className="lg-empty-copy">
                Evaluating liquidity runway, recurring subscription efficiency, APR drag, and compounding pace.
              </p>
            </div>
          ) : !analysis ? (
            <div className="lg-empty-state">
              <Sparkles size={24} strokeWidth={1.75} aria-hidden="true" />
              <p className="lg-empty-title">No health audit generated yet</p>
              <p className="lg-empty-copy">
                Synthesize a quantified health scorecard, 10-year net-worth trajectory, subscription cull targets, and prioritized payoff recommendations from your ledger records.
              </p>
              <button
                type="button"
                className="btn-ledger btn-ledger-primary"
                onClick={handleRunAudit}
              >
                <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
                Generate Financial Audit
              </button>
            </div>
          ) : (
            <LedgerErrorBoundary fallbackTitle="Audit report failed to render">
              <div className="lg-stack-lg">
                {/* Audit Tabs */}
                <div className="lg-segmented lg-audit-tabs" role="tablist">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === item.id}
                        className={`lg-seg-btn ${activeTab === item.id ? "active" : ""}`}
                        onClick={() => {
                          playSound.click();
                          setActiveTab(item.id);
                        }}
                      >
                        <Icon size={13} strokeWidth={2} aria-hidden="true" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* OVERVIEW TAB */}
                {activeTab === "OVERVIEW" && (
                  <div className="lg-stack-lg">
                    <div className="lg-audit-score-hero">
                      <div className="lg-audit-score-badge">
                        <span className="lg-audit-score-label">Health Score</span>
                        <strong
                          className="lg-audit-score-num tabular-nums"
                          style={{ color: getScoreTone(analysis.healthScore ?? 75) }}
                        >
                          {analysis.healthScore ?? 75}
                          <small>/100</small>
                        </strong>
                      </div>
                      <div className="lg-audit-verdict">
                        <h3>Executive Assessment</h3>
                        <p>{analysis.summaryVerdict}</p>
                        {latestAudit?.createdAt && (
                          <span className="lg-inline-meta">
                            Generated {new Date(latestAudit.createdAt).toLocaleDateString()} · Currency{" "}
                            {currency}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="lg-stats-grid lg-stats-grid-4">
                      {PILLAR_LABELS.map(({ key, fallbackTitle }) => {
                        const pillar = analysis.pillars?.[key];
                        const score = pillar?.score ?? (key === "runway" ? 70 : 75);
                        const tone = getScoreTone(score);
                        return (
                          <div key={key} className="lg-stat-card">
                            <div className="lg-stat-head">
                              <span className="lg-stat-label">
                                {pillar?.name || fallbackTitle}
                              </span>
                              <span className="lg-pill tabular-nums" style={{ color: tone }}>
                                {pillar?.grade || `${score}`}
                              </span>
                            </div>
                            <div className="lg-stat-value tabular-nums" style={{ color: tone }}>
                              {score}/100
                            </div>
                            <div className="lg-stat-sub">
                              {pillar?.verdict || pillar?.status || "Assessed"}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {analysis.runwayAnalysis && (
                      <section className="lg-panel lg-panel-compact">
                        <div className="lg-panel-header">
                          <h3 className="lg-panel-title">Emergency Liquidity Reserve</h3>
                          <span className="lg-pill lg-pill-cyan">
                            {analysis.runwayAnalysis.safetyEvaluation}
                          </span>
                        </div>
                        <div className="inv-card-stats tabular-nums">
                          <div className="inv-card-stat">
                            <span>Current Runway</span>
                            <strong>
                              {(analysis.runwayAnalysis.currentRunwayMonths ?? 0).toFixed(1)} months
                            </strong>
                          </div>
                          <div className="inv-card-stat">
                            <span>Target Reserve</span>
                            <strong>
                              {formatCurrency(
                                analysis.runwayAnalysis.targetEmergencyFund ?? 0,
                                0,
                                currency
                              )}
                            </strong>
                          </div>
                          <div className="inv-card-stat">
                            <span>Subscription Waste Flagged</span>
                            <strong>
                              {formatCurrency(totalAnnualCullSavings, 0, currency)}/yr
                            </strong>
                          </div>
                        </div>
                      </section>
                    )}

                    {Array.isArray(analysis.cashFlowOptimization) &&
                      analysis.cashFlowOptimization.length > 0 && (
                        <section className="lg-panel">
                          <div className="lg-panel-header">
                            <h3 className="lg-panel-title">Cash-Flow Findings</h3>
                          </div>
                          <div className="lg-stack">
                            {analysis.cashFlowOptimization.map((item, idx) => (
                              <div key={idx} className="lg-audit-finding">
                                <div className="lg-audit-finding-head">
                                  <strong>{item.title}</strong>
                                  <span className="lg-pill lg-pill-mint">{item.impact}</span>
                                </div>
                                <p>{item.action}</p>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}
                  </div>
                )}

                {/* TRAJECTORY TAB */}
                {activeTab === "TRAJECTORY" && (
                  <div className="lg-stack-lg">
                    {Array.isArray(analysis.projections) && analysis.projections.length > 0 ? (
                      <>
                        <AuditTrajectoryChart
                          projections={analysis.projections}
                          currency={currency}
                        />
                        <section className="lg-panel">
                          <div className="lg-panel-header">
                            <h3 className="lg-panel-title">Projection Comparison</h3>
                          </div>
                          <div className="lg-table-wrap">
                            <table className="lg-table tabular-nums">
                              <thead>
                                <tr>
                                  <th>Horizon</th>
                                  <th>Status Quo Net Worth</th>
                                  <th>Optimized Net Worth</th>
                                  <th>Optimization Delta</th>
                                </tr>
                              </thead>
                              <tbody>
                                {analysis.projections.map((pt, i) => (
                                  <tr key={i}>
                                    <td>{pt.year} yr</td>
                                    <td>{formatCurrency(pt.statusQuoNetWorth, 0, currency)}</td>
                                    <td>
                                      <strong>
                                        {formatCurrency(pt.optimizedNetWorth, 0, currency)}
                                      </strong>
                                    </td>
                                    <td style={{ color: "var(--mint)" }}>
                                      +{formatCurrency(pt.deltaGain, 0, currency)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </section>
                      </>
                    ) : (
                      <div className="lg-empty-inline">
                        Re-run the audit to compute multi-year net worth projections.
                      </div>
                    )}
                  </div>
                )}

                {/* SUBSCRIPTION CULLS TAB */}
                {activeTab === "CULLS" && (
                  <section className="lg-panel">
                    <div className="lg-panel-header">
                      <div className="lg-panel-title-wrap">
                        <Scissors size={15} strokeWidth={2} aria-hidden="true" />
                        <h3 className="lg-panel-title">Subscription Cull &amp; Downgrade Targets</h3>
                      </div>
                      <span className="lg-panel-badge tabular-nums">
                        +{formatCurrency(totalAnnualCullSavings, 0, currency)}/yr recoverable
                      </span>
                    </div>

                    {!Array.isArray(analysis.subscriptionCullList) ||
                    analysis.subscriptionCullList.length === 0 ? (
                      <div className="lg-empty-inline">
                        No redundant or oversized subscriptions flagged in this audit.
                      </div>
                    ) : (
                      <div className="lg-stack">
                        {analysis.subscriptionCullList.map(
                          (item: AuditSubscriptionCull, idx: number) => {
                            const isScriptOpen = expandedScriptIndex === idx;
                            return (
                              <div key={idx} className="lg-audit-finding">
                                <div className="lg-audit-finding-head">
                                  <div>
                                    <strong>{item.name}</strong>
                                    {item.actionType && (
                                      <span className="lg-pill">{item.actionType}</span>
                                    )}
                                  </div>
                                  <span className="lg-pill lg-pill-mint tabular-nums">
                                    Save {formatCurrency(item.annualSavings || 0, 0, currency)}/yr
                                  </span>
                                </div>
                                <p>{item.reason}</p>
                                {item.negotiationScript && (
                                  <div>
                                    <button
                                      type="button"
                                      className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                                      onClick={() =>
                                        setExpandedScriptIndex(isScriptOpen ? null : idx)
                                      }
                                    >
                                      <MessageSquareQuote size={12} strokeWidth={2} aria-hidden="true" />
                                      {isScriptOpen ? "Hide Script" : "Cancellation / Downgrade Script"}
                                      {isScriptOpen ? (
                                        <ChevronUp size={12} />
                                      ) : (
                                        <ChevronDown size={12} />
                                      )}
                                    </button>
                                    {isScriptOpen && (
                                      <blockquote className="lg-audit-script">
                                        {item.negotiationScript}
                                      </blockquote>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          }
                        )}
                      </div>
                    )}
                  </section>
                )}

                {/* DEBT & SIP TAB */}
                {activeTab === "DEBT_SIP" && (
                  <div className="lg-stack-lg">
                    {analysis.debtAccelerationStrategy && (
                      <section className="lg-panel">
                        <div className="lg-panel-header">
                          <div className="lg-panel-title-wrap">
                            <Flame size={15} strokeWidth={2} aria-hidden="true" />
                            <h3 className="lg-panel-title">Debt Acceleration Blueprint</h3>
                          </div>
                          <span className="lg-pill">
                            {analysis.debtAccelerationStrategy.recommendedStrategy}
                          </span>
                        </div>
                        <p className="lg-body-copy">
                          {analysis.debtAccelerationStrategy.strategyRationale}
                        </p>
                        <div className="inv-card-stats tabular-nums">
                          <div className="inv-card-stat">
                            <span>Priority Target</span>
                            <strong>{analysis.debtAccelerationStrategy.targetPriorityDebt}</strong>
                          </div>
                          <div className="inv-card-stat">
                            <span>Recommended Extra Payment</span>
                            <strong>
                              +
                              {formatCurrency(
                                analysis.debtAccelerationStrategy.extraPaymentRecommendation || 0,
                                0,
                                currency
                              )}
                              /mo
                            </strong>
                          </div>
                          <div className="inv-card-stat">
                            <span>Projected Interest Saved</span>
                            <strong style={{ color: "var(--mint)" }}>
                              {formatCurrency(
                                analysis.debtAccelerationStrategy.projectedInterestSavings || 0,
                                0,
                                currency
                              )}
                            </strong>
                          </div>
                        </div>
                      </section>
                    )}

                    {analysis.investmentStrategy && (
                      <section className="lg-panel">
                        <div className="lg-panel-header">
                          <div className="lg-panel-title-wrap">
                            <Coins size={15} strokeWidth={2} aria-hidden="true" />
                            <h3 className="lg-panel-title">SIP &amp; Allocation Guidance</h3>
                          </div>
                        </div>
                        <div className="inv-card-stats tabular-nums">
                          <div className="inv-card-stat">
                            <span>Current Monthly SIP</span>
                            <strong>
                              {formatCurrency(
                                analysis.investmentStrategy.currentMonthlySIP || 0,
                                0,
                                currency
                              )}
                            </strong>
                          </div>
                          <div className="inv-card-stat">
                            <span>Suggested Monthly SIP</span>
                            <strong style={{ color: "var(--mint)" }}>
                              {formatCurrency(
                                analysis.investmentStrategy.suggestedMonthlySIP || 0,
                                0,
                                currency
                              )}
                            </strong>
                          </div>
                          <div className="inv-card-stat">
                            <span>10-Year Compounding Delta</span>
                            <strong>
                              {formatCurrency(
                                analysis.investmentStrategy.tenYearCompoundingImpact || 0,
                                0,
                                currency
                              )}
                            </strong>
                          </div>
                        </div>
                        <p className="lg-body-copy">
                          {analysis.investmentStrategy.assetDiversificationTip}
                        </p>
                        {analysis.assetAllocation?.rebalanceAdvice && (
                          <div className="lg-inline-banner">
                            <PieChart size={14} strokeWidth={2} aria-hidden="true" />
                            <span>{analysis.assetAllocation.rebalanceAdvice}</span>
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                )}

                {/* ACTION CHECKLIST TAB */}
                {activeTab === "CHECKLIST" && (
                  <section className="lg-panel">
                    <div className="lg-panel-header">
                      <div className="lg-panel-title-wrap">
                        <ListChecks size={15} strokeWidth={2} aria-hidden="true" />
                        <h3 className="lg-panel-title">Prioritized Action Plan</h3>
                      </div>
                    </div>

                    {!Array.isArray(analysis.tacticalPlan) ||
                    analysis.tacticalPlan.length === 0 ? (
                      <div className="lg-empty-inline">
                        Re-run the audit to populate step-by-step action checkpoints.
                      </div>
                    ) : (
                      <div className="lg-stack">
                        {analysis.tacticalPlan.map((task: AuditTacticalAction, idx: number) => {
                          const key = `${task.phase}-${idx}`;
                          const done = !!completedTaskIds[key];
                          return (
                            <label
                              key={key}
                              className={`lg-audit-task ${done ? "is-done" : ""}`}
                            >
                              <input
                                type="checkbox"
                                checked={done}
                                onChange={() => toggleTask(key)}
                              />
                              <div className="lg-audit-task-body">
                                <div className="lg-audit-finding-head">
                                  <strong>{task.title}</strong>
                                  <span className="lg-pill">
                                    {task.phase.replace(/_/g, " ")}
                                  </span>
                                </div>
                                <p>{task.action}</p>
                                <span className="lg-inline-meta">Impact: {task.impact}</span>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}
              </div>
            </LedgerErrorBoundary>
          )}
        </div>

        <div className="ledger-modal-footer">
          <div className="lg-inline-meta">
            {analysis
              ? "Based on current ledger assets, liabilities, cash flows, and subscriptions."
              : "Run an audit anytime after updating ledger accounts."}
          </div>
          <div className="lg-panel-actions">
            {analysis && (
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary"
                onClick={handleRunAudit}
                disabled={loading}
              >
                <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                Refresh Audit
              </button>
            )}
            <button type="button" className="btn-ledger btn-ledger-primary" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
