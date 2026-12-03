"use client";

import React, { useState, useEffect, useMemo, useRef, Suspense } from "react";
import {
  LucideIcon,
  ChevronDown,
  Coins,
  CreditCard,
  Flame,
  Landmark,
  LayoutDashboard,
  PieChart,
  Plus,
  Receipt,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
  AlertCircle,
} from "lucide-react";
import { AppPage } from "@/components/chrome/AppPage";
import { AppLoading } from "@/components/chrome/AppLoading";
import {
  FinancialOverviewPayload,
  FinancialSubscriptionRow,
  FinancialDebtRow,
  FinancialAssetRow,
  FinancialIncomeRow,
  FinancialAuditRow,
  FinancialInvestmentRow,
  FinancialDailyExpenseRow,
  FinancialDebtPaymentRow,
  AssetCategory,
  InvestmentAssetType,
} from "@/lib/ledger/types";
import { LedgerOverview } from "@/components/ledger/LedgerOverview";
import { DailyExpenseTracker } from "@/components/ledger/DailyExpenseTracker";
import { SubscriptionTracker } from "@/components/ledger/SubscriptionTracker";
import { RecurringInvestmentsTracker } from "@/components/ledger/RecurringInvestmentsTracker";
import { DebtPayoffTracker } from "@/components/ledger/DebtPayoffTracker";
import { CashFlowPlanner } from "@/components/ledger/CashFlowPlanner";
import { AssetsNetWorth } from "@/components/ledger/AssetsNetWorth";
import { AddSubscriptionModal } from "@/components/ledger/AddSubscriptionModal";
import { AddInvestmentModal, type InvestmentPrefill } from "@/components/ledger/AddInvestmentModal";
import { AddDebtModal } from "@/components/ledger/AddDebtModal";
import { AddAssetModal, type AssetPrefill } from "@/components/ledger/AddAssetModal";
import { AddIncomeModal } from "@/components/ledger/AddIncomeModal";
import { LedgerAuditModal } from "@/components/ledger/LedgerAuditModal";
import { FireFreedomWarRoom } from "@/components/ledger/FireFreedomWarRoom";
import { SurplusSweeperModal } from "@/components/ledger/SurplusSweeperModal";
import { ThermalReceiptModal } from "@/components/ledger/ThermalReceiptModal";
import { LiveMarketOracleModal } from "@/components/ledger/LiveMarketOracleModal";
import { LedgerErrorBoundary } from "@/components/ledger/LedgerErrorBoundary";
import { calculateSubscriptionMetrics } from "@/lib/ledger/subscriptionMetrics";
import { calculateInvestmentMetrics } from "@/lib/ledger/investmentMetrics";
import { calculateCashFlow } from "@/lib/ledger/cashFlow";
import { calculateDebtPayoff } from "@/lib/ledger/debtPayoff";
import { calculateDailyMetrics } from "@/lib/ledger/dailyExpenses";
import { removeCyclePayment } from "@/lib/ledger/debtCycleTracker";
import { playSound } from "@/lib/sound";
import { formatCompactCurrency, formatSignedCurrency } from "@/lib/ledger/formatters";

type LedgerTab = "OVERVIEW" | "DAILY" | "SUBSCRIPTIONS" | "INVESTMENTS" | "DEBTS" | "CASHFLOW" | "NETWORTH";
const PINNED_STORAGE_KEY = "hoard_ledger_pinned_bulletin_items";
const DEFAULT_PINNED_IDS = ["GOLD_24K", "SILVER_999", "bitcoin", "ethereum"];

function LedgerContent() {
  const [overview, setOverview] = useState<FinancialOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<LedgerTab>("OVERVIEW");

  // Base ledger currency (USD for debts, subscriptions, assets, cash flow)
  const primaryCurrency = "USD";

  // Investment-specific currency (INR for recurring SIPs / DCA)
  const investmentCurrency = useMemo(() => {
    if (!overview?.investments || overview.investments.length === 0) return "INR";
    const counts: Record<string, number> = {};
    overview.investments.forEach((i) => {
      const c = i.currency || "INR";
      counts[c] = (counts[c] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "INR";
  }, [overview]);

  // Modals & Editing State
  const [isAddSubOpen, setIsAddSubOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<FinancialSubscriptionRow | null>(null);

  const [isAddInvestmentOpen, setIsAddInvestmentOpen] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<FinancialInvestmentRow | null>(null);

  const [isAddDebtOpen, setIsAddDebtOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<FinancialDebtRow | null>(null);

  const [isAddAssetOpen, setIsAddAssetOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<FinancialAssetRow | null>(null);

  const [isAddIncomeOpen, setIsAddIncomeOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<FinancialIncomeRow | null>(null);

  const [isAddDailyExpenseOpen, setIsAddDailyExpenseOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [isFireWarRoomOpen, setIsFireWarRoomOpen] = useState(false);
  const [isSurplusSweeperOpen, setIsSurplusSweeperOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isMarketOracleOpen, setIsMarketOracleOpen] = useState(false);
  const [isQuickAddMenuOpen, setIsQuickAddMenuOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [assetPrefill, setAssetPrefill] = useState<AssetPrefill | null>(null);
  const [investmentPrefill, setInvestmentPrefill] = useState<InvestmentPrefill | null>(null);
  const [pinnedTickerIds, setPinnedTickerIds] = useState<string[]>(DEFAULT_PINNED_IDS);
  const quickAddRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PINNED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPinnedTickerIds(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!isQuickAddMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (quickAddRef.current && !quickAddRef.current.contains(e.target as Node)) {
        setIsQuickAddMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsQuickAddMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isQuickAddMenuOpen]);

  const fetchOverview = async (silent = false) => {
    try {
      if (!silent) {
        setLoading(true);
        setLoadError(null);
      }
      const res = await fetch("/api/financial/overview");
      if (res.ok) {
        const data: FinancialOverviewPayload = await res.json();
        setOverview(data);
        setLoadError(null);
      } else if (!silent) {
        setLoadError(`Could not load ledger (${res.status})`);
      }
    } catch {
      if (!silent) {
        setLoadError("Network error while loading ledger records.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  // Helper to re-derive metrics when local data changes
  const recomputeOverview = (
    subs: FinancialSubscriptionRow[],
    debts: FinancialDebtRow[],
    assets: FinancialAssetRow[],
    incomes: FinancialIncomeRow[],
    investments: FinancialInvestmentRow[],
    latestAudit: FinancialAuditRow | null = overview?.latestAudit || null,
    dailyExpenses: FinancialDailyExpenseRow[] = overview?.dailyExpenses || [],
    debtPayments: FinancialDebtPaymentRow[] = overview?.debtPayments || []
  ): FinancialOverviewPayload => {
    const inrRate = overview?.fxSnapshot?.inrPerUsd;
    const subscriptionMetrics = calculateSubscriptionMetrics(subs, inrRate);
    const investmentMetrics = calculateInvestmentMetrics(investments, inrRate);
    const { cashFlow, netWorth } = calculateCashFlow(incomes, subs, debts, assets, investments, inrRate);
    const avalanchePayoff = calculateDebtPayoff(debts, "AVALANCHE", 0);
    const snowballPayoff = calculateDebtPayoff(debts, "SNOWBALL", 0);
    const dailyMetrics = calculateDailyMetrics({
      incomes,
      subscriptions: subs,
      debts,
      investments,
      assets,
      dailyExpenses,
      customFxInrRate: inrRate,
    });

    return {
      subscriptions: subs,
      debts,
      assets,
      incomes,
      investments,
      dailyExpenses,
      debtPayments,
      fxSnapshot: overview?.fxSnapshot,
      metrics: {
        subscriptionMetrics,
        investmentMetrics,
        cashFlow,
        netWorth,
        avalanchePayoff,
        snowballPayoff,
        dailyMetrics,
      },
      latestAudit,
    };
  };

  // Handlers for Daily Expenses
  const handleDailyExpenseCreated = (expense: FinancialDailyExpenseRow) => {
    if (!overview) return;
    const newDaily = [expense, ...(overview.dailyExpenses || [])];
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        overview.assets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        newDaily
      )
    );
  };

  const handleDailyExpenseUpdated = (expense: FinancialDailyExpenseRow) => {
    if (!overview) return;
    const newDaily = (overview.dailyExpenses || []).map((e) =>
      e.id === expense.id ? expense : e
    );
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        overview.assets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        newDaily,
        overview.debtPayments || []
      )
    );
  };

  const handleDailyExpenseDeleted = (id: string) => {
    if (!overview) return;
    const newDaily = (overview.dailyExpenses || []).filter((e) => e.id !== id);
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        overview.assets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        newDaily,
        overview.debtPayments || []
      )
    );
  };

  // Handlers for Subscriptions
  const handleSubscriptionCreated = (sub: FinancialSubscriptionRow) => {
    if (!overview) return;
    const newSubs = [sub, ...overview.subscriptions];
    setOverview(
      recomputeOverview(
        newSubs,
        overview.debts,
        overview.assets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleSubscriptionUpdated = (updated: FinancialSubscriptionRow) => {
    if (!overview) return;
    const newSubs = overview.subscriptions.map((s) => (s.id === updated.id ? updated : s));
    setOverview(
      recomputeOverview(
        newSubs,
        overview.debts,
        overview.assets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleSubscriptionDeleted = (id: string) => {
    if (!overview) return;
    const newSubs = overview.subscriptions.filter((s) => s.id !== id);
    setOverview(
      recomputeOverview(
        newSubs,
        overview.debts,
        overview.assets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const upsertSyncedAsset = (
    currentAssets: FinancialAssetRow[],
    syncedAsset?: FinancialAssetRow | null
  ): FinancialAssetRow[] => {
    if (!syncedAsset) return currentAssets;
    const exists = currentAssets.some((a) => a.id === syncedAsset.id);
    if (exists) {
      return currentAssets.map((a) => (a.id === syncedAsset.id ? syncedAsset : a));
    }
    return [syncedAsset, ...currentAssets];
  };

  // Handlers for Recurring Investments
  const handleInvestmentCreated = (
    invPayload: FinancialInvestmentRow & { syncedAsset?: FinancialAssetRow | null }
  ) => {
    if (!overview) return;
    const { syncedAsset, ...inv } = invPayload;
    const newInvestments = [inv, ...(overview.investments || [])];
    const newAssets = upsertSyncedAsset(overview.assets, syncedAsset);
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        newAssets,
        overview.incomes,
        newInvestments,
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleInvestmentUpdated = (
    updatedPayload: FinancialInvestmentRow & { syncedAsset?: FinancialAssetRow | null }
  ) => {
    if (!overview) return;
    const { syncedAsset, ...updated } = updatedPayload;
    const newInvestments = (overview.investments || []).map((i) => (i.id === updated.id ? updated : i));
    const newAssets = upsertSyncedAsset(overview.assets, syncedAsset);
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        newAssets,
        overview.incomes,
        newInvestments,
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleInvestmentDeleted = (id: string) => {
    if (!overview) return;
    const newInvestments = (overview.investments || []).filter((i) => i.id !== id);
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        overview.assets,
        overview.incomes,
        newInvestments,
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
    void fetchOverview(true);
  };

  // Handlers for Debts
  const handleDebtCreated = (debt: FinancialDebtRow) => {
    if (!overview) return;
    const newDebts = [debt, ...overview.debts];
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        newDebts,
        overview.assets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleDebtUpdated = (updated: FinancialDebtRow) => {
    if (!overview) return;
    const newDebts = overview.debts.map((d) => (d.id === updated.id ? updated : d));
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        newDebts,
        overview.assets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleDebtDeleted = (id: string) => {
    if (!overview) return;
    const newDebts = overview.debts.filter((d) => d.id !== id);
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        newDebts,
        overview.assets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleDebtPaymentCreated = (payment: FinancialDebtPaymentRow, updatedDebt: FinancialDebtRow) => {
    if (!overview) return;
    const newPayments = [payment, ...(overview.debtPayments || [])];
    const newDebts = overview.debts.map((d) => (d.id === updatedDebt.id ? updatedDebt : d));
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        newDebts,
        overview.assets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        newPayments
      )
    );
  };

  const handleDebtPaymentDeleted = async (paymentId: string) => {
    if (!overview) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/financial/debts/payments/${paymentId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to delete payment record");
      }
      const data: {
        payment?: FinancialDebtPaymentRow | null;
        updatedDebt?: FinancialDebtRow | null;
      } = await res.json();

      if (data.payment) {
        const parentDebt = overview.debts.find((d) => d.id === data.payment!.debtId);
        removeCyclePayment(
          data.payment.debtId,
          data.payment.amount,
          data.payment.interestPortion,
          data.payment.principalPortion,
          parentDebt?.dueDay || 1
        );
      }

      const newPayments = (overview.debtPayments || []).filter((p) => p.id !== paymentId);
      const newDebts = data.updatedDebt
        ? overview.debts.map((d) => (d.id === data.updatedDebt!.id ? data.updatedDebt! : d))
        : overview.debts;

      setOverview(
        recomputeOverview(
          overview.subscriptions,
          newDebts,
          overview.assets,
          overview.incomes,
          overview.investments || [],
          overview.latestAudit,
          overview.dailyExpenses || [],
          newPayments
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not delete debt payment.";
      setActionError(msg);
    }
  };

  // Handlers for Assets
  const handleAssetCreated = (asset: FinancialAssetRow) => {
    if (!overview) return;
    const newAssets = [asset, ...overview.assets];
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        newAssets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleAssetUpdated = (updated: FinancialAssetRow) => {
    if (!overview) return;
    const newAssets = overview.assets.map((a) => (a.id === updated.id ? updated : a));
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        newAssets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleAssetDeleted = (id: string) => {
    if (!overview) return;
    const newAssets = overview.assets.filter((a) => a.id !== id);
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        newAssets,
        overview.incomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  // Handlers for Incomes
  const handleIncomeCreated = (income: FinancialIncomeRow) => {
    if (!overview) return;
    const newIncomes = [income, ...overview.incomes];
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        overview.assets,
        newIncomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleIncomeUpdated = (updated: FinancialIncomeRow) => {
    if (!overview) return;
    const newIncomes = overview.incomes.map((i) => (i.id === updated.id ? updated : i));
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        overview.assets,
        newIncomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  const handleIncomeDeleted = (id: string) => {
    if (!overview) return;
    const newIncomes = overview.incomes.filter((i) => i.id !== id);
    setOverview(
      recomputeOverview(
        overview.subscriptions,
        overview.debts,
        overview.assets,
        newIncomes,
        overview.investments || [],
        overview.latestAudit,
        overview.dailyExpenses || [],
        overview.debtPayments || []
      )
    );
  };

  // Audit
  const handleAuditGenerated = (audit: FinancialAuditRow) => {
    if (!overview) return;
    setOverview({ ...overview, latestAudit: audit });
  };

  const totalRecords =
    (overview?.dailyExpenses?.length || 0) +
    (overview?.subscriptions?.length || 0) +
    (overview?.investments?.length || 0) +
    (overview?.debts?.length || 0) +
    (overview?.incomes?.length || 0) +
    (overview?.assets?.length || 0);

  const tabs: Array<{
    id: LedgerTab;
    label: string;
    shortLabel: string;
    icon: LucideIcon;
    count?: number;
    shortcut: string;
    colorKey: "overview" | "daily" | "subscriptions" | "investments" | "debts" | "cashflow" | "networth";
  }> = [
    {
      id: "OVERVIEW",
      label: "Overview",
      shortLabel: "Overview",
      icon: LayoutDashboard,
      shortcut: "1",
      colorKey: "overview",
    },
    {
      id: "DAILY",
      label: "Daily Expenses",
      shortLabel: "Daily",
      icon: Receipt,
      count: overview?.dailyExpenses?.length || 0,
      shortcut: "2",
      colorKey: "daily",
    },
    {
      id: "SUBSCRIPTIONS",
      label: "Subscriptions",
      shortLabel: "Subs",
      icon: Repeat,
      count: overview?.subscriptions?.length || 0,
      shortcut: "3",
      colorKey: "subscriptions",
    },
    {
      id: "INVESTMENTS",
      label: "Investments",
      shortLabel: "Invest",
      icon: Coins,
      count: overview?.investments?.length || 0,
      shortcut: "4",
      colorKey: "investments",
    },
    {
      id: "DEBTS",
      label: "Debt Payoff",
      shortLabel: "Debts",
      icon: CreditCard,
      count: overview?.debts?.length || 0,
      shortcut: "5",
      colorKey: "debts",
    },
    {
      id: "CASHFLOW",
      label: "Cash Flow",
      shortLabel: "Cash",
      icon: TrendingUp,
      count: overview?.incomes?.length || 0,
      shortcut: "6",
      colorKey: "cashflow",
    },
    {
      id: "NETWORTH",
      label: "Net Worth",
      shortLabel: "Net Worth",
      icon: Landmark,
      count: overview?.assets?.length || 0,
      shortcut: "7",
      colorKey: "networth",
    },
  ];

  const spineTabs = useMemo(() => {
    const nw = overview?.metrics.netWorth;
    const cf = overview?.metrics.cashFlow;
    const dm = overview?.metrics.dailyMetrics;

    const netWorthVal = nw?.netWorth ?? 0;
    const totalAssetsVal = nw?.totalAssets ?? 0;
    const totalDebtVal = nw?.totalLiabilities ?? 0;
    const dailySpentVal = dm?.totalSpentThisMonth ?? 0;
    const subsMonthlyVal = cf?.monthlySubscriptions ?? 0;
    const invMonthlyUsd = cf?.monthlyRecurringInvestmentsUsd ?? 0;
    const invMonthlyNative = cf?.monthlyRecurringInvestments ?? 0;
    const cashInflowVal = cf?.monthlyGrossIncome ?? 0;
    const netTakeHomeVal = cf?.monthlyNetTakeHome ?? 0;

    const sheetScale = Math.max(Math.abs(netWorthVal), totalAssetsVal, totalDebtVal, 1);
    const flowScale = Math.max(
      cashInflowVal,
      Math.abs(netTakeHomeVal),
      dailySpentVal,
      subsMonthlyVal,
      invMonthlyUsd,
      1
    );

    const clampPct = (val: number, max: number) =>
      overview ? Math.max(12, Math.min(100, Math.round((Math.abs(val) / max) * 100))) : 24;

    const specMap: Record<
      LedgerTab,
      { valueText: string; barPct: number; hue: string; heading: string }
    > = {
      OVERVIEW: {
        valueText: overview ? formatCompactCurrency(netWorthVal, primaryCurrency) : "—",
        barPct: overview ? 100 : 32,
        hue: "var(--yel)",
        heading: "Financial Ledger — Overview Folio",
      },
      DAILY: {
        valueText: overview ? `${formatCompactCurrency(dailySpentVal, primaryCurrency)}/m` : "—",
        barPct: clampPct(dailySpentVal, flowScale),
        hue: "var(--orange)",
        heading: "Daily Discretionary Ledger",
      },
      SUBSCRIPTIONS: {
        valueText: overview ? `${formatCompactCurrency(subsMonthlyVal, primaryCurrency)}/m` : "—",
        barPct: clampPct(subsMonthlyVal, flowScale),
        hue: "var(--violet)",
        heading: "Recurring Subscriptions",
      },
      INVESTMENTS: {
        valueText: overview
          ? `${formatCompactCurrency(invMonthlyNative, investmentCurrency)}/m`
          : "—",
        barPct: clampPct(invMonthlyUsd, flowScale),
        hue: "var(--mint)",
        heading: "Systematic Investments (SIP & DCA)",
      },
      DEBTS: {
        valueText: overview ? formatCompactCurrency(totalDebtVal, primaryCurrency) : "—",
        barPct: clampPct(totalDebtVal, sheetScale),
        hue: "var(--pink)",
        heading: "Debt Amortization Ledger",
      },
      CASHFLOW: {
        valueText: overview ? `${formatSignedCurrency(netTakeHomeVal, 0, primaryCurrency)}/m` : "—",
        barPct: clampPct(cashInflowVal, flowScale),
        hue: "var(--cyan)",
        heading: "Monthly Cash-Flow Statement",
      },
      NETWORTH: {
        valueText: overview ? formatCompactCurrency(totalAssetsVal, primaryCurrency) : "—",
        barPct: clampPct(totalAssetsVal, sheetScale),
        hue: "var(--lime)",
        heading: "Net Worth & Balance Sheet",
      },
    };

    return tabs.map((tab) => ({
      ...tab,
      ...specMap[tab.id],
    }));
  }, [tabs, overview, primaryCurrency, investmentCurrency]);

  const activeBookSpec = useMemo(
    () => spineTabs.find((t) => t.id === activeTab) || spineTabs[0],
    [spineTabs, activeTab]
  );

  // Number key shortcuts (1-7) to switch sectors instantly
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl?.getAttribute("contenteditable") === "true";

      if (isInput || e.metaKey || e.ctrlKey || e.altKey) return;

      const keyMap: Record<string, LedgerTab> = {
        "1": "OVERVIEW",
        "2": "DAILY",
        "3": "SUBSCRIPTIONS",
        "4": "INVESTMENTS",
        "5": "DEBTS",
        "6": "CASHFLOW",
        "7": "NETWORTH",
      };

      const targetTab = keyMap[e.key];
      if (targetTab) {
        e.preventDefault();
        playSound.click();
        setActiveTab(targetTab);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const primaryAddLabel = useMemo(() => {
    switch (activeTab) {
      case "DAILY":
        return "Log expense";
      case "SUBSCRIPTIONS":
        return "Add subscription";
      case "INVESTMENTS":
        return "Add investment";
      case "DEBTS":
        return "Add debt";
      case "CASHFLOW":
        return "Add income";
      case "NETWORTH":
        return "Add asset";
      default:
        return "Log entry";
    }
  }, [activeTab]);

  const handlePrimaryAdd = () => {
    playSound.click();
    if (activeTab === "DAILY") {
      setIsAddDailyExpenseOpen(true);
    } else if (activeTab === "SUBSCRIPTIONS") {
      setEditingSub(null);
      setIsAddSubOpen(true);
    } else if (activeTab === "INVESTMENTS") {
      setEditingInvestment(null);
      setInvestmentPrefill(null);
      setIsAddInvestmentOpen(true);
    } else if (activeTab === "DEBTS") {
      setEditingDebt(null);
      setIsAddDebtOpen(true);
    } else if (activeTab === "NETWORTH") {
      setEditingAsset(null);
      setAssetPrefill(null);
      setIsAddAssetOpen(true);
    } else if (activeTab === "CASHFLOW") {
      setEditingIncome(null);
      setIsAddIncomeOpen(true);
    } else {
      setIsQuickAddMenuOpen((v) => !v);
    }
  };

  return (
    <div className="lg-shell" data-active-sector={activeTab.toLowerCase()}>
      {/* ── PROPORTIONAL 7-BOOK SPINE (DESKTOP RAIL / MOBILE STICKY RIBBON) ── */}
      <aside className="lg-spine" aria-label="Ledger Books">
        <div className="lg-spine__head">
          <h2 className="lg-spine__brand">HOARD</h2>
          <span className="lg-spine__count tabular-nums">{totalRecords} entries</span>
        </div>

        <nav className="lg-spine__books" role="tablist" aria-label="Ledger Sections">
          {spineTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-keyshortcuts={tab.shortcut}
                data-tab={tab.colorKey}
                className={`lg-book-btn tab-${tab.colorKey} ${isActive ? "is-active active" : ""}`}
                style={{ "--book-hue": tab.hue } as React.CSSProperties}
                onClick={() => {
                  playSound.click();
                  setActiveTab(tab.id);
                }}
                title={`${tab.label} (Shortcut ${tab.shortcut})`}
              >
                <div className="lg-book-btn__top">
                  <span className="lg-book-btn__name">
                    <Icon size={13} aria-hidden="true" />
                    <span className="label-full">{tab.label}</span>
                    <span className="label-compact">{tab.shortLabel}</span>
                  </span>
                  <span className="lg-book-btn__val tabular-nums">{tab.valueText}</span>
                </div>
                <div className="lg-book-btn__track" aria-hidden="true">
                  <div
                    className="lg-book-btn__fill"
                    style={{ width: `${tab.barPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </nav>

        <div className="lg-spine__tools" aria-label="Ledger Studio Utilities">
          <button
            type="button"
            className="lg-spine-tool"
            onClick={() => {
              playSound.click();
              setIsFireWarRoomOpen(true);
            }}
          >
            <Flame size={13} aria-hidden="true" />
            <span>FIRE War Room</span>
          </button>
          <button
            type="button"
            className="lg-spine-tool"
            onClick={() => {
              playSound.click();
              setIsSurplusSweeperOpen(true);
            }}
          >
            <PieChart size={13} aria-hidden="true" />
            <span>Sweep Surplus</span>
          </button>
          <button
            type="button"
            className="lg-spine-tool"
            onClick={() => {
              playSound.click();
              setIsReceiptOpen(true);
            }}
          >
            <Receipt size={13} aria-hidden="true" />
            <span>Statement Slip</span>
          </button>
        </div>

        {/* Mobile Quick Utility Row (surfaces key tools in sticky header below 960px) */}
        <div className="lg-mobile-tools-bar" aria-label="Studio shortcuts">
          <button
            type="button"
            className="lg-mobile-tool-btn"
            onClick={() => {
              playSound.click();
              setIsFireWarRoomOpen(true);
            }}
          >
            <Flame size={12} aria-hidden="true" />
            <span>FIRE Sim</span>
          </button>
          <button
            type="button"
            className="lg-mobile-tool-btn"
            onClick={() => {
              playSound.click();
              setIsSurplusSweeperOpen(true);
            }}
          >
            <PieChart size={12} aria-hidden="true" />
            <span>Sweep</span>
          </button>
          <button
            type="button"
            className="lg-mobile-tool-btn"
            onClick={() => {
              playSound.click();
              setIsReceiptOpen(true);
            }}
          >
            <Receipt size={12} aria-hidden="true" />
            <span>Slip</span>
          </button>
        </div>
      </aside>

      {/* ── MAIN WORKSPACE COLUMN ── */}
      <div className="lg-main">
        <header className="lg-topbar">
          <h1 className="lg-topbar__title">{activeBookSpec.heading}</h1>

          <div className="lg-topbar__actions">
            <button
              type="button"
              className="btn-ledger btn-ledger-ai"
              onClick={() => {
                playSound.click();
                setIsAuditModalOpen(true);
              }}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>AI Audit</span>
            </button>

            <div className="lg-quick-add-wrap" ref={quickAddRef}>
              <button
                type="button"
                className="btn-ledger btn-ledger-primary"
                aria-expanded={activeTab === "OVERVIEW" ? isQuickAddMenuOpen : undefined}
                aria-haspopup={activeTab === "OVERVIEW" ? "menu" : undefined}
                onClick={handlePrimaryAdd}
              >
                <Plus size={14} aria-hidden="true" />
                <span>{primaryAddLabel}</span>
                {activeTab === "OVERVIEW" && <ChevronDown size={13} aria-hidden="true" />}
              </button>

              {activeTab === "OVERVIEW" && isQuickAddMenuOpen && (
                <div className="lg-quick-add-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsQuickAddMenuOpen(false);
                      setActiveTab("DAILY");
                      setIsAddDailyExpenseOpen(true);
                    }}
                  >
                    <Receipt size={14} aria-hidden="true" />
                    <span>Daily expense</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsQuickAddMenuOpen(false);
                      setEditingSub(null);
                      setIsAddSubOpen(true);
                    }}
                  >
                    <Repeat size={14} aria-hidden="true" />
                    <span>Subscription</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsQuickAddMenuOpen(false);
                      setEditingInvestment(null);
                      setInvestmentPrefill(null);
                      setIsAddInvestmentOpen(true);
                    }}
                  >
                    <Coins size={14} aria-hidden="true" />
                    <span>Recurring investment</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsQuickAddMenuOpen(false);
                      setEditingDebt(null);
                      setIsAddDebtOpen(true);
                    }}
                  >
                    <CreditCard size={14} aria-hidden="true" />
                    <span>Debt account</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsQuickAddMenuOpen(false);
                      setEditingIncome(null);
                      setIsAddIncomeOpen(true);
                    }}
                  >
                    <TrendingUp size={14} aria-hidden="true" />
                    <span>Income stream</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsQuickAddMenuOpen(false);
                      setEditingAsset(null);
                      setAssetPrefill(null);
                      setIsAddAssetOpen(true);
                    }}
                  >
                    <Landmark size={14} aria-hidden="true" />
                    <span>Asset / holding</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {actionError && (
          <div className="lg-inline-alert is-error" role="alert">
            <div className="lg-inline-alert__msg">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              className="lg-icon-btn"
              onClick={() => setActionError(null)}
              aria-label="Dismiss error"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="lg-workspace">
          {/* ── TAB CONTENT ── */}
      {loading ? (
        <div className="ledger-loading-state">
          <div className="ledger-loading-label">Loading financial ledger…</div>
        </div>
      ) : !overview ? (
        <div className="ledger-error-state" role="alert">
          <p>{loadError || "Failed to load ledger records."}</p>
          <button
            type="button"
            className="btn-ledger btn-ledger-primary"
            onClick={() => void fetchOverview(false)}
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {activeTab === "OVERVIEW" && (
            <LedgerOverview
              overview={overview}
              currency={primaryCurrency}
              investmentCurrency={investmentCurrency}
              pinnedTickerIds={pinnedTickerIds}
              onNavigateTab={(tab) => {
                playSound.click();
                setActiveTab(tab);
              }}
              onAddSubscription={() => {
                setEditingSub(null);
                setIsAddSubOpen(true);
              }}
              onAddDebt={() => {
                setEditingDebt(null);
                setIsAddDebtOpen(true);
              }}
              onAddAsset={() => {
                setEditingAsset(null);
                setAssetPrefill(null);
                setIsAddAssetOpen(true);
              }}
              onAddIncome={() => {
                setEditingIncome(null);
                setIsAddIncomeOpen(true);
              }}
              onOpenAudit={() => setIsAuditModalOpen(true)}
              onOpenFireWarRoom={() => setIsFireWarRoomOpen(true)}
              onOpenSurplusSweeper={() => setIsSurplusSweeperOpen(true)}
              onOpenReceipt={() => setIsReceiptOpen(true)}
              onOpenMarketOracle={() => setIsMarketOracleOpen(true)}
            />
          )}

          {activeTab === "DAILY" && (
            <DailyExpenseTracker
              overview={overview}
              onExpenseCreated={handleDailyExpenseCreated}
              onExpenseUpdated={handleDailyExpenseUpdated}
              onExpenseDeleted={handleDailyExpenseDeleted}
              onRefresh={(silent) => fetchOverview(silent ?? true)}
              isAddExpenseOpen={isAddDailyExpenseOpen}
              onCloseAddExpense={() => setIsAddDailyExpenseOpen(false)}
              onOpenAddExpense={() => setIsAddDailyExpenseOpen(true)}
            />
          )}

          {activeTab === "SUBSCRIPTIONS" && (
            <SubscriptionTracker
              subscriptions={overview.subscriptions}
              currency={primaryCurrency}
              onAddSubscription={() => {
                setEditingSub(null);
                setIsAddSubOpen(true);
              }}
              onEditSubscription={(sub) => {
                setEditingSub(sub);
                setIsAddSubOpen(true);
              }}
              onUpdateSubscription={handleSubscriptionUpdated}
              onDeleteSubscription={handleSubscriptionDeleted}
            />
          )}

          {activeTab === "INVESTMENTS" && (
            <RecurringInvestmentsTracker
              investments={overview.investments || []}
              currency={investmentCurrency}
              onAddInvestment={() => {
                setEditingInvestment(null);
                setIsAddInvestmentOpen(true);
              }}
              onEditInvestment={(inv) => {
                setEditingInvestment(inv);
                setIsAddInvestmentOpen(true);
              }}
              onUpdateInvestment={handleInvestmentUpdated}
              onDeleteInvestment={handleInvestmentDeleted}
            />
          )}

          {activeTab === "DEBTS" && (
            <DebtPayoffTracker
              debts={overview.debts}
              payments={overview.debtPayments || []}
              currency={primaryCurrency}
              onAddDebt={() => {
                setEditingDebt(null);
                setIsAddDebtOpen(true);
              }}
              onEditDebt={(debt) => {
                setEditingDebt(debt);
                setIsAddDebtOpen(true);
              }}
              onUpdateDebt={handleDebtUpdated}
              onDeleteDebt={handleDebtDeleted}
              onPaymentCreated={handleDebtPaymentCreated}
              onDeletePayment={handleDebtPaymentDeleted}
            />
          )}

          {activeTab === "CASHFLOW" && (
            <CashFlowPlanner
              incomes={overview.incomes}
              cashFlow={overview.metrics.cashFlow}
              currency={primaryCurrency}
              investmentCurrency={investmentCurrency}
              onAddIncome={() => {
                setEditingIncome(null);
                setIsAddIncomeOpen(true);
              }}
              onEditIncome={(income) => {
                setEditingIncome(income);
                setIsAddIncomeOpen(true);
              }}
              onUpdateIncome={handleIncomeUpdated}
              onDeleteIncome={handleIncomeDeleted}
            />
          )}

          {activeTab === "NETWORTH" && (
            <AssetsNetWorth
              assets={overview.assets}
              netWorth={overview.metrics.netWorth}
              currency={primaryCurrency}
              onAddAsset={() => {
                setEditingAsset(null);
                setIsAddAssetOpen(true);
              }}
              onEditAsset={(asset) => {
                setEditingAsset(asset);
                setIsAddAssetOpen(true);
              }}
              onUpdateAsset={handleAssetUpdated}
              onDeleteAsset={handleAssetDeleted}
            />
          )}
        </>
      )}
        </div>
      </div>

      {/* ── MODALS ── */}
      <AddSubscriptionModal
        isOpen={isAddSubOpen}
        onClose={() => {
          setIsAddSubOpen(false);
          setEditingSub(null);
        }}
        onCreated={handleSubscriptionCreated}
        onUpdated={handleSubscriptionUpdated}
        subscriptionToEdit={editingSub}
      />

      <AddInvestmentModal
        isOpen={isAddInvestmentOpen}
        onClose={() => {
          setIsAddInvestmentOpen(false);
          setEditingInvestment(null);
          setInvestmentPrefill(null);
        }}
        onCreated={handleInvestmentCreated}
        onUpdated={handleInvestmentUpdated}
        investmentToEdit={editingInvestment}
        prefill={investmentPrefill}
      />

      <AddDebtModal
        isOpen={isAddDebtOpen}
        onClose={() => {
          setIsAddDebtOpen(false);
          setEditingDebt(null);
        }}
        onCreated={handleDebtCreated}
        onUpdated={handleDebtUpdated}
        debtToEdit={editingDebt}
      />

      <AddAssetModal
        isOpen={isAddAssetOpen}
        onClose={() => {
          setIsAddAssetOpen(false);
          setEditingAsset(null);
          setAssetPrefill(null);
        }}
        onCreated={handleAssetCreated}
        onUpdated={handleAssetUpdated}
        assetToEdit={editingAsset}
        prefill={assetPrefill}
      />

      <AddIncomeModal
        isOpen={isAddIncomeOpen}
        onClose={() => {
          setIsAddIncomeOpen(false);
          setEditingIncome(null);
        }}
        onCreated={handleIncomeCreated}
        onUpdated={handleIncomeUpdated}
        incomeToEdit={editingIncome}
      />

      <LedgerAuditModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
        latestAudit={overview?.latestAudit || null}
        onAuditGenerated={handleAuditGenerated}
      />

      <FireFreedomWarRoom
        isOpen={isFireWarRoomOpen}
        onClose={() => setIsFireWarRoomOpen(false)}
        currentNetWorth={overview?.metrics.netWorth.netWorth || 0}
        monthlyExpenses={(overview?.metrics.cashFlow.monthlySubscriptions || 0) + (overview?.metrics.cashFlow.monthlyDebtMinimums || 0)}
        loggedMonthlyLivingSpend={overview?.metrics.dailyMetrics?.totalSpentThisMonth || 0}
        monthlySurplus={overview?.metrics.cashFlow.monthlyNetSurplus || 0}
        currency={primaryCurrency}
        inrRate={overview?.fxSnapshot?.inrPerUsd || 86.85}
      />

      {overview && (
        <>
          <SurplusSweeperModal
            isOpen={isSurplusSweeperOpen}
            onClose={() => setIsSurplusSweeperOpen(false)}
            monthlySurplusUsd={overview.metrics.cashFlow.monthlyNetSurplus}
            debts={overview.debts}
            investments={overview.investments || []}
            inrRate={overview.fxSnapshot?.inrPerUsd || 86.85}
            currency={primaryCurrency}
            onNavigateTab={(tab) => {
              setIsSurplusSweeperOpen(false);
              setActiveTab(tab);
            }}
            onAddInvestment={() => {
              setIsSurplusSweeperOpen(false);
              setEditingInvestment(null);
              setInvestmentPrefill(null);
              setIsAddInvestmentOpen(true);
            }}
            onAddAsset={() => {
              setIsSurplusSweeperOpen(false);
              setEditingAsset(null);
              setAssetPrefill(null);
              setIsAddAssetOpen(true);
            }}
          />

          <ThermalReceiptModal
            isOpen={isReceiptOpen}
            onClose={() => setIsReceiptOpen(false)}
            overview={overview}
            currency={primaryCurrency}
            investmentCurrency={investmentCurrency}
          />

          <LiveMarketOracleModal
            isOpen={isMarketOracleOpen}
            onClose={() => setIsMarketOracleOpen(false)}
            investments={overview.investments || []}
            inrRate={overview.fxSnapshot?.inrPerUsd || 86.85}
            onPinnedChange={setPinnedTickerIds}
            onAddAsAsset={(name, price, curr, cat) => {
              setIsMarketOracleOpen(false);
              setEditingAsset(null);
              setAssetPrefill({
                name,
                value: price,
                currency: curr,
                category: (cat as AssetCategory) || "INVESTMENT",
              });
              setIsAddAssetOpen(true);
            }}
            onAddAsInvestment={(name, amount, curr, assetType) => {
              setIsMarketOracleOpen(false);
              setEditingInvestment(null);
              setInvestmentPrefill({
                name,
                amount,
                currency: curr,
                assetType: (assetType as InvestmentAssetType) || "STOCKS_ETF",
              });
              setIsAddInvestmentOpen(true);
            }}
          />
        </>
      )}
    </div>
  );
}

export default function LedgerPage() {
  return (
    <AppPage variant="flush">
      <Suspense fallback={<AppLoading label="OPENING FINANCIAL LEDGER..." />}>
        <div className="ledger-scroll-view page-scroll">
          <LedgerErrorBoundary fallbackTitle="FINANCIAL LEDGER ENCOUNTERED AN ISSUE">
            <LedgerContent />
          </LedgerErrorBoundary>
        </div>
      </Suspense>
    </AppPage>
  );
}

