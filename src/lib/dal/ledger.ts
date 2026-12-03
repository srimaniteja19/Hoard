import { db } from "@/db";
import {
  financialSubscriptions,
  financialDebts,
  financialAssets,
  financialIncomes,
  financialAudits,
  financialInvestments,
  financialDailyExpenses,
  financialDebtPayments,
  FinancialSubscriptionRow,
  NewFinancialSubscriptionRow,
  FinancialDebtRow,
  NewFinancialDebtRow,
  FinancialDebtPaymentRow,
  NewFinancialDebtPaymentRow,
  FinancialAssetRow,
  NewFinancialAssetRow,
  FinancialIncomeRow,
  NewFinancialIncomeRow,
  FinancialAuditRow,
  NewFinancialAuditRow,
  FinancialInvestmentRow,
  NewFinancialInvestmentRow,
  FinancialDailyExpenseRow,
  NewFinancialDailyExpenseRow,
} from "@/db/schema";
import { eq, and, desc, asc, isNull, like } from "drizzle-orm";
import { calculateSubscriptionMetrics } from "@/lib/ledger/subscriptionMetrics";
import { calculateInvestmentMetrics } from "@/lib/ledger/investmentMetrics";
import { calculateCashFlow } from "@/lib/ledger/cashFlow";
import { calculateDebtPayoff } from "@/lib/ledger/debtPayoff";
import { calculateDailyMetrics } from "@/lib/ledger/dailyExpenses";
import { FinancialOverviewPayload } from "@/lib/ledger/types";

// ─── SUBSCRIPTIONS ────────────────────────────────────────────────────────────

export async function getUserSubscriptions(userId: string): Promise<FinancialSubscriptionRow[]> {
  return db
    .select()
    .from(financialSubscriptions)
    .where(eq(financialSubscriptions.userId, userId))
    .orderBy(desc(financialSubscriptions.updatedAt));
}

export async function getSubscriptionById(
  userId: string,
  id: string
): Promise<FinancialSubscriptionRow | null> {
  const [row] = await db
    .select()
    .from(financialSubscriptions)
    .where(and(eq(financialSubscriptions.id, id), eq(financialSubscriptions.userId, userId)))
    .limit(1);
  return row || null;
}

export async function createSubscription(
  data: NewFinancialSubscriptionRow
): Promise<FinancialSubscriptionRow> {
  const [created] = await db.insert(financialSubscriptions).values(data).returning();
  return created;
}

export async function updateSubscription(
  userId: string,
  id: string,
  data: Partial<NewFinancialSubscriptionRow>
): Promise<FinancialSubscriptionRow | null> {
  const [updated] = await db
    .update(financialSubscriptions)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(financialSubscriptions.id, id), eq(financialSubscriptions.userId, userId)))
    .returning();
  return updated || null;
}

export async function deleteSubscription(userId: string, id: string): Promise<boolean> {
  const res = await db
    .delete(financialSubscriptions)
    .where(and(eq(financialSubscriptions.id, id), eq(financialSubscriptions.userId, userId)))
    .returning({ id: financialSubscriptions.id });
  return res.length > 0;
}

// ─── DEBTS ───────────────────────────────────────────────────────────────────

export async function getUserDebts(userId: string): Promise<FinancialDebtRow[]> {
  return db
    .select()
    .from(financialDebts)
    .where(eq(financialDebts.userId, userId))
    .orderBy(asc(financialDebts.isPaidOff), desc(financialDebts.interestRate));
}

export async function getDebtById(userId: string, id: string): Promise<FinancialDebtRow | null> {
  const [row] = await db
    .select()
    .from(financialDebts)
    .where(and(eq(financialDebts.id, id), eq(financialDebts.userId, userId)))
    .limit(1);
  return row || null;
}

export async function createDebt(data: NewFinancialDebtRow): Promise<FinancialDebtRow> {
  const [created] = await db.insert(financialDebts).values(data).returning();
  return created;
}

export async function updateDebt(
  userId: string,
  id: string,
  data: Partial<NewFinancialDebtRow>
): Promise<FinancialDebtRow | null> {
  const [updated] = await db
    .update(financialDebts)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(financialDebts.id, id), eq(financialDebts.userId, userId)))
    .returning();
  return updated || null;
}

export async function deleteDebt(userId: string, id: string): Promise<boolean> {
  const res = await db
    .delete(financialDebts)
    .where(and(eq(financialDebts.id, id), eq(financialDebts.userId, userId)))
    .returning({ id: financialDebts.id });
  return res.length > 0;
}

// ─── DEBT PAYMENTS ───────────────────────────────────────────────────────────

export async function getUserDebtPayments(
  userId: string,
  debtId?: string
): Promise<FinancialDebtPaymentRow[]> {
  if (debtId) {
    return db
      .select()
      .from(financialDebtPayments)
      .where(
        and(
          eq(financialDebtPayments.userId, userId),
          eq(financialDebtPayments.debtId, debtId)
        )
      )
      .orderBy(desc(financialDebtPayments.paymentDate), desc(financialDebtPayments.createdAt));
  }
  return db
    .select()
    .from(financialDebtPayments)
    .where(eq(financialDebtPayments.userId, userId))
    .orderBy(desc(financialDebtPayments.paymentDate), desc(financialDebtPayments.createdAt));
}

export async function createDebtPayment(
  data: NewFinancialDebtPaymentRow
): Promise<FinancialDebtPaymentRow> {
  const [created] = await db.insert(financialDebtPayments).values(data).returning();
  return created;
}

export async function deleteDebtPayment(userId: string, id: string): Promise<boolean> {
  const res = await db
    .delete(financialDebtPayments)
    .where(
      and(
        eq(financialDebtPayments.id, id),
        eq(financialDebtPayments.userId, userId)
      )
    )
    .returning({ id: financialDebtPayments.id });
  return res.length > 0;
}

export async function deleteDebtPaymentAndRestoreBalance(
  userId: string,
  id: string
): Promise<{
  deleted: boolean;
  payment: FinancialDebtPaymentRow | null;
  updatedDebt: FinancialDebtRow | null;
}> {
  const [deletedRow] = await db
    .delete(financialDebtPayments)
    .where(
      and(
        eq(financialDebtPayments.id, id),
        eq(financialDebtPayments.userId, userId)
      )
    )
    .returning();

  if (!deletedRow) {
    return { deleted: false, payment: null, updatedDebt: null };
  }

  const debt = await getDebtById(userId, deletedRow.debtId);
  if (!debt) {
    return { deleted: true, payment: deletedRow, updatedDebt: null };
  }

  const restoredDelta =
    deletedRow.principalPortion > 0 || deletedRow.interestPortion > 0
      ? deletedRow.principalPortion
      : deletedRow.amount;
  const restoredBalance = Math.round((debt.balance + restoredDelta) * 100) / 100;
  const updatedDebt = await updateDebt(userId, debt.id, {
    balance: restoredBalance,
    isPaidOff: restoredBalance <= 0,
  });

  return { deleted: true, payment: deletedRow, updatedDebt };
}

// ─── ASSETS ──────────────────────────────────────────────────────────────────

export async function getUserAssets(userId: string): Promise<FinancialAssetRow[]> {
  return db
    .select()
    .from(financialAssets)
    .where(eq(financialAssets.userId, userId))
    .orderBy(desc(financialAssets.value));
}

export async function getAssetById(userId: string, id: string): Promise<FinancialAssetRow | null> {
  const [row] = await db
    .select()
    .from(financialAssets)
    .where(and(eq(financialAssets.id, id), eq(financialAssets.userId, userId)))
    .limit(1);
  return row || null;
}

export async function createAsset(data: NewFinancialAssetRow): Promise<FinancialAssetRow> {
  const [created] = await db.insert(financialAssets).values(data).returning();
  return created;
}

export async function updateAsset(
  userId: string,
  id: string,
  data: Partial<NewFinancialAssetRow>
): Promise<FinancialAssetRow | null> {
  const [updated] = await db
    .update(financialAssets)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(financialAssets.id, id), eq(financialAssets.userId, userId)))
    .returning();
  return updated || null;
}

export async function deleteAsset(userId: string, id: string): Promise<boolean> {
  const res = await db
    .delete(financialAssets)
    .where(and(eq(financialAssets.id, id), eq(financialAssets.userId, userId)))
    .returning({ id: financialAssets.id });
  return res.length > 0;
}

// ─── INCOMES ─────────────────────────────────────────────────────────────────

export async function getUserIncomes(userId: string): Promise<FinancialIncomeRow[]> {
  return db
    .select()
    .from(financialIncomes)
    .where(eq(financialIncomes.userId, userId))
    .orderBy(desc(financialIncomes.amount));
}

export async function getIncomeById(userId: string, id: string): Promise<FinancialIncomeRow | null> {
  const [row] = await db
    .select()
    .from(financialIncomes)
    .where(and(eq(financialIncomes.id, id), eq(financialIncomes.userId, userId)))
    .limit(1);
  return row || null;
}

export async function createIncome(data: NewFinancialIncomeRow): Promise<FinancialIncomeRow> {
  const [created] = await db.insert(financialIncomes).values(data).returning();
  return created;
}

export async function updateIncome(
  userId: string,
  id: string,
  data: Partial<NewFinancialIncomeRow>
): Promise<FinancialIncomeRow | null> {
  const [updated] = await db
    .update(financialIncomes)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(financialIncomes.id, id), eq(financialIncomes.userId, userId)))
    .returning();
  return updated || null;
}

export async function deleteIncome(userId: string, id: string): Promise<boolean> {
  const res = await db
    .delete(financialIncomes)
    .where(and(eq(financialIncomes.id, id), eq(financialIncomes.userId, userId)))
    .returning({ id: financialIncomes.id });
  return res.length > 0;
}

// ─── RECURRING INVESTMENTS ───────────────────────────────────────────────────

export async function getUserInvestments(userId: string): Promise<FinancialInvestmentRow[]> {
  try {
    return await db
      .select()
      .from(financialInvestments)
      .where(eq(financialInvestments.userId, userId))
      .orderBy(desc(financialInvestments.amount));
  } catch (err: unknown) {
    // Graceful degradation: migration may not have run in production yet.
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('relation') && msg.includes('does not exist')) {
      console.warn('[ledger] financial_investments table missing — run migrations. Returning [].');
      return [];
    }
    throw err;
  }
}

export async function getInvestmentById(
  userId: string,
  id: string
): Promise<FinancialInvestmentRow | null> {
  const [row] = await db
    .select()
    .from(financialInvestments)
    .where(and(eq(financialInvestments.id, id), eq(financialInvestments.userId, userId)))
    .limit(1);
  return row || null;
}

export async function createInvestment(
  data: NewFinancialInvestmentRow
): Promise<FinancialInvestmentRow> {
  const row = { ...data, id: data.id ?? crypto.randomUUID() };
  const [created] = await db.insert(financialInvestments).values(row).returning();
  return created;
}

export async function updateInvestment(
  userId: string,
  id: string,
  data: Partial<NewFinancialInvestmentRow>
): Promise<FinancialInvestmentRow | null> {
  const [updated] = await db
    .update(financialInvestments)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(financialInvestments.id, id), eq(financialInvestments.userId, userId)))
    .returning();
  return updated || null;
}

/**
 * Same as updateInvestment, but only applies the write if the row's `notes`
 * column still matches `expectedNotes` — an optimistic-concurrency guard so
 * two concurrent auto-accrual runs (e.g. two tabs loading the overview at
 * once) can't both apply a month's accrual on top of the same stale read.
 * Returns null (no-op) if another writer already changed the row first.
 */
export async function updateInvestmentIfNotesMatch(
  userId: string,
  id: string,
  expectedNotes: string | null,
  data: Partial<NewFinancialInvestmentRow>
): Promise<FinancialInvestmentRow | null> {
  const notesCondition =
    expectedNotes === null ? isNull(financialInvestments.notes) : eq(financialInvestments.notes, expectedNotes);
  const [updated] = await db
    .update(financialInvestments)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(financialInvestments.id, id), eq(financialInvestments.userId, userId), notesCondition))
    .returning();
  return updated || null;
}

export async function deleteInvestment(userId: string, id: string): Promise<boolean> {
  const res = await db
    .delete(financialInvestments)
    .where(and(eq(financialInvestments.id, id), eq(financialInvestments.userId, userId)))
    .returning({ id: financialInvestments.id });
  return res.length > 0;
}

// ─── AUDITS ──────────────────────────────────────────────────────────────────

export async function getLatestFinancialAudit(userId: string): Promise<FinancialAuditRow | null> {
  const [row] = await db
    .select()
    .from(financialAudits)
    .where(eq(financialAudits.userId, userId))
    .orderBy(desc(financialAudits.createdAt))
    .limit(1);
  return row || null;
}

export async function createFinancialAudit(data: NewFinancialAuditRow): Promise<FinancialAuditRow> {
  const [created] = await db.insert(financialAudits).values(data).returning();
  return created;
}

// ─── DAILY EXPENSES ──────────────────────────────────────────────────────────

export async function getUserDailyExpenses(
  userId: string,
  monthPrefix?: string
): Promise<FinancialDailyExpenseRow[]> {
  try {
    const conditions = [eq(financialDailyExpenses.userId, userId)];
    if (monthPrefix) {
      conditions.push(like(financialDailyExpenses.date, `${monthPrefix}%`));
    }
    return await db
      .select()
      .from(financialDailyExpenses)
      .where(and(...conditions))
      .orderBy(desc(financialDailyExpenses.date), desc(financialDailyExpenses.createdAt));
  } catch (err) {
    console.error("[ledger] getUserDailyExpenses failed:", err);
    return [];
  }
}

export async function createDailyExpense(
  data: NewFinancialDailyExpenseRow
): Promise<FinancialDailyExpenseRow> {
  const [created] = await db.insert(financialDailyExpenses).values(data).returning();
  return created;
}

export async function updateDailyExpense(
  userId: string,
  id: string,
  data: Partial<Omit<NewFinancialDailyExpenseRow, "id" | "userId">>
): Promise<FinancialDailyExpenseRow | null> {
  const [updated] = await db
    .update(financialDailyExpenses)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(financialDailyExpenses.id, id), eq(financialDailyExpenses.userId, userId)))
    .returning();
  return updated || null;
}

export async function deleteDailyExpense(userId: string, id: string): Promise<boolean> {
  const res = await db
    .delete(financialDailyExpenses)
    .where(and(eq(financialDailyExpenses.id, id), eq(financialDailyExpenses.userId, userId)))
    .returning({ id: financialDailyExpenses.id });
  return res.length > 0;
}

import { getLiveFxSnapshot } from "@/lib/ledger/fx";

export async function getFinancialOverview(
  userId: string,
  extraMonthlyPayment: number = 0
): Promise<FinancialOverviewPayload> {
  const [subscriptions, debts, initialAssets, incomes, investmentsResult, dailyExpensesResult, debtPaymentsResult, latestAudit, fxSnapshot] =
    await Promise.all([
      getUserSubscriptions(userId),
      getUserDebts(userId),
      getUserAssets(userId),
      getUserIncomes(userId),
      // Wrap separately so a missing table never kills the full overview fetch.
      getUserInvestments(userId).catch((err: unknown) => {
        console.error('[ledger] getUserInvestments failed:', err);
        return [] as FinancialInvestmentRow[];
      }),
      getUserDailyExpenses(userId).catch((err: unknown) => {
        console.error('[ledger] getUserDailyExpenses failed:', err);
        return [] as FinancialDailyExpenseRow[];
      }),
      getUserDebtPayments(userId).catch((err: unknown) => {
        console.error('[ledger] getUserDebtPayments failed:', err);
        return [] as FinancialDebtPaymentRow[];
      }),
      getLatestFinancialAudit(userId),
      getLiveFxSnapshot(),
    ]);
  let investments = investmentsResult;
  let assets = initialAssets;
  try {
    const { processAutomaticInvestmentAccruals } = await import("@/lib/ledger/investmentAccrual");
    investments = await processAutomaticInvestmentAccruals(userId, investmentsResult);
    const anyAccrued = investments.some((inv, idx) => inv !== investmentsResult[idx]);
    if (anyAccrued) {
      assets = await getUserAssets(userId);
    }
  } catch (e) {
    console.error("[ledger] Auto accrual error:", e);
  }

  const subscriptionMetrics = calculateSubscriptionMetrics(subscriptions, fxSnapshot.inrPerUsd);
  const investmentMetrics = calculateInvestmentMetrics(investments, fxSnapshot.inrPerUsd);
  const { cashFlow, netWorth } = calculateCashFlow(
    incomes,
    subscriptions,
    debts,
    assets,
    investments,
    fxSnapshot.inrPerUsd
  );

  const avalanchePayoff = calculateDebtPayoff(debts, "AVALANCHE", extraMonthlyPayment);
  const snowballPayoff = calculateDebtPayoff(debts, "SNOWBALL", extraMonthlyPayment);

  const dailyMetrics = calculateDailyMetrics({
    incomes,
    subscriptions,
    debts,
    investments,
    assets,
    dailyExpenses: dailyExpensesResult,
    customFxInrRate: fxSnapshot.inrPerUsd,
  });

  return {
    subscriptions,
    debts,
    assets,
    incomes,
    investments,
    dailyExpenses: dailyExpensesResult,
    debtPayments: debtPaymentsResult,
    fxSnapshot: {
      date: fxSnapshot.date,
      formattedDate: fxSnapshot.formattedDate,
      inrPerUsd: fxSnapshot.inrPerUsd,
      usdPerInr: fxSnapshot.usdPerInr,
      isLive: fxSnapshot.isLive,
    },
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
}

