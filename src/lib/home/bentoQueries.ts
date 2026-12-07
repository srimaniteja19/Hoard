import { and, asc, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { bookmarks, todos } from "@/db/schema";
import {
  getUserDailyExpenses,
  getUserDebts,
  getUserIncomes,
  getUserSubscriptions,
} from "@/lib/dal/ledger";
import { getUserBooks } from "@/lib/dal/marginalia";
import { getScraps } from "@/lib/dal/scratch";
import { getLoggedForDate, getUserTimezone } from "@/lib/dal/shared";
import { getTilStreak } from "@/lib/dal/til";
import { calculateDailyMetrics } from "@/lib/ledger/dailyExpenses";
import { getFxSnapshotSync } from "@/lib/ledger/fx";
import { isRitual, ritualsForDay } from "@/lib/todos/rituals";
import { formatFolioDate } from "./deskModel";
import { getMostReached, getPickedUp } from "./deskQueries";
import { getRecallCard } from "./queries";
import {
  findNextSubscriptionRenewal,
  timeOfDayGreeting,
  type BentoTodoEnergy,
  type HomeBentoBook,
  type HomeBentoData,
  type HomeBentoMoney,
  type HomeBentoResume,
  type HomeBentoScrap,
  type HomeBentoTodo,
} from "./bentoModel";

function normalizeEnergy(energy: string | null | undefined): BentoTodoEnergy {
  if (energy === "DEEP" || energy === "ERRAND") return energy;
  return "SHALLOW";
}

async function loadTodayTodos(
  userId: string,
  todayIso: string,
): Promise<{ todos: HomeBentoTodo[]; rituals: HomeBentoTodo[] }> {
  const rows = await db
    .select()
    .from(todos)
    .where(and(eq(todos.userId, userId), ne(todos.state, "GRAVEYARD")))
    .orderBy(sql`${todos.dueDate} IS NULL, ${todos.dueDate} ASC`, asc(todos.sortOrder));

  const serialized = rows.map((row) => ({
    ...row,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  }));

  const dayRituals = ritualsForDay(serialized, todayIso, todayIso).map<HomeBentoTodo>((r) => ({
    id: r.id,
    title: r.title,
    energy: normalizeEnergy(r.energy),
    estimatedMinutes: r.estimatedMinutes,
    state: r.state === "DONE" ? "DONE" : "OPEN",
    dueDate: r.dueDate,
    isOverdue: Boolean(r.state === "OPEN" && r.dueDate && r.dueDate < todayIso),
    isRitual: true,
  }));

  const regular = serialized.filter((t) => !isRitual(t));
  const primary: HomeBentoTodo[] = [];
  const undatedOpen: HomeBentoTodo[] = [];

  for (const t of regular) {
    const isDueTodayOrOverdue = t.state === "OPEN" && t.dueDate !== null && t.dueDate <= todayIso;
    const isCompletedToday = t.state === "DONE" && t.completedOn === todayIso;
    if (isDueTodayOrOverdue || isCompletedToday) {
      primary.push({
        id: t.id,
        title: t.title,
        energy: normalizeEnergy(t.energy),
        estimatedMinutes: t.estimatedMinutes,
        state: t.state === "DONE" ? "DONE" : "OPEN",
        dueDate: t.dueDate,
        isOverdue: Boolean(t.state === "OPEN" && t.dueDate && t.dueDate < todayIso),
        isRitual: false,
      });
    } else if (t.state === "OPEN" && t.dueDate === null) {
      undatedOpen.push({
        id: t.id,
        title: t.title,
        energy: normalizeEnergy(t.energy),
        estimatedMinutes: t.estimatedMinutes,
        state: "OPEN",
        dueDate: null,
        isOverdue: false,
        isRitual: false,
      });
    }
  }

  // Sort open tasks (overdue first) above completed-today tasks
  primary.sort((a, b) => {
    if (a.state !== b.state) return a.state === "OPEN" ? -1 : 1;
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    return 0;
  });

  if (primary.length < 4 && undatedOpen.length > 0) {
    primary.push(...undatedOpen.slice(0, 4 - primary.length));
  }

  return {
    todos: primary.slice(0, 8),
    rituals: dayRituals.slice(0, 6),
  };
}

async function loadActiveBooks(userId: string): Promise<HomeBentoBook[]> {
  const all = await getUserBooks(userId);
  const reading = all.filter((b) => b.status === "READING");
  const pool = reading.length > 0 ? reading : all.filter((b) => b.status !== "COMPLETED");
  const picked = (pool.length > 0 ? pool : all).slice(0, 3);
  return picked.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    currentChapter: b.currentChapter,
    totalChapters: Math.max(1, b.totalChapters),
    accentColor: b.accentColor || "#43A089",
    fgColor: b.fgColor || "#FFFFFF",
    initial: b.initial || b.title.slice(0, 1).toUpperCase() || "B",
    coverUrl: b.coverUrl ?? null,
    customCoverUrl: b.customCoverUrl ?? null,
    format: b.format || "BOOK",
  }));
}

async function loadMoneyPulse(userId: string, todayIso: string): Promise<HomeBentoMoney> {
  const [incomes, subscriptions, debts, dailyExpenses] = await Promise.all([
    getUserIncomes(userId).catch(() => []),
    getUserSubscriptions(userId).catch(() => []),
    getUserDebts(userId).catch(() => []),
    getUserDailyExpenses(userId).catch(() => []),
  ]);

  const fx = getFxSnapshotSync();
  const dailyMetrics = calculateDailyMetrics({
    incomes,
    subscriptions,
    debts,
    dailyExpenses,
    asOfDate: todayIso,
    customFxInrRate: fx.inrPerUsd,
  });

  const sortedExpenses = [...dailyExpenses].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  return {
    currency: dailyMetrics.currency || "USD",
    spentToday: dailyMetrics.spentToday,
    totalSpentThisMonth: dailyMetrics.totalSpentThisMonth,
    discretionaryPool: dailyMetrics.discretionaryPool,
    safeToSpendToday: dailyMetrics.safeToSpendToday,
    isOverBudgetToday: dailyMetrics.isOverBudgetToday,
    nextRenewal: findNextSubscriptionRenewal(subscriptions, todayIso),
    recentExpenses: sortedExpenses.slice(0, 3).map((e) => ({
      id: e.id,
      note: e.note,
      amount: e.amount,
      currency: e.currency || "USD",
      date: e.date,
      category: e.category || "misc",
    })),
  };
}

async function loadScraps(userId: string): Promise<HomeBentoScrap[]> {
  const rows = await getScraps(userId, { includeBuried: false, limit: 4 });
  return rows.map((r) => ({
    id: r.id,
    content: r.content,
    createdAt: r.createdAt.toISOString(),
    status: r.status,
  }));
}

async function loadResumeItems(userId: string, now: Date): Promise<HomeBentoResume[]> {
  const picked = await getPickedUp(userId).catch(() => []);
  const items: HomeBentoResume[] = picked.map((p) => ({
    id: p.id,
    title: p.title,
    meta: p.crumb,
    href: p.href,
    isExternal: false,
  }));

  const seen = new Set(items.map((i) => i.id));
  if (items.length < 3) {
    const reached = await getMostReached(userId, now).catch(() => []);
    for (const r of reached) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      items.push({
        id: r.id,
        title: r.title,
        meta: `${r.collection} · ×${r.reachCount}`,
        href: r.url,
        isExternal: true,
      });
      if (items.length >= 3) break;
    }
  }

  if (items.length < 3) {
    const recent = await db
      .select({ id: bookmarks.id, title: bookmarks.title, url: bookmarks.url })
      .from(bookmarks)
      .where(
        and(
          eq(bookmarks.userId, userId),
          isNull(bookmarks.deletedAt),
          isNull(bookmarks.parentId),
        ),
      )
      .orderBy(desc(bookmarks.updatedAt))
      .limit(5);
    for (const row of recent) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      items.push({
        id: row.id,
        title: row.title,
        meta: "LIBRARY · RECENT",
        href: `/session?id=${row.id}`,
        isExternal: false,
      });
      if (items.length >= 3) break;
    }
  }

  return items;
}

export async function getHomeBento(
  userId: string,
  now = new Date(),
): Promise<HomeBentoData> {
  const timezone = await getUserTimezone(userId);
  const todayIso = getLoggedForDate(timezone, now);

  const [todoData, books, recall, streak, money, scraps, resume] = await Promise.all([
    loadTodayTodos(userId, todayIso).catch(() => ({ todos: [], rituals: [] })),
    loadActiveBooks(userId).catch(() => []),
    getRecallCard(userId).catch(() => null),
    getTilStreak(userId, timezone).catch(() => ({ currentStreak: 0 })),
    loadMoneyPulse(userId, todayIso).catch(() => ({
      currency: "USD",
      spentToday: 0,
      totalSpentThisMonth: 0,
      discretionaryPool: 0,
      safeToSpendToday: 0,
      isOverBudgetToday: false,
      nextRenewal: null,
      recentExpenses: [],
    })),
    loadScraps(userId).catch(() => []),
    loadResumeItems(userId, now).catch(() => []),
  ]);

  return {
    dateLabel: formatFolioDate(now, timezone),
    todayIso,
    greeting: timeOfDayGreeting(now, timezone),
    todos: todoData.todos,
    rituals: todoData.rituals,
    books,
    recall: recall
      ? {
          id: recall.id,
          hash: recall.hash,
          text: recall.text,
          confidence: recall.confidence,
        }
      : null,
    tilStreak: streak.currentStreak,
    money,
    scraps,
    resume,
  };
}
