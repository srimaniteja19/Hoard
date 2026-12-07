import type { FinancialSubscriptionRow } from "@/db/schema";

export type BentoTodoEnergy = "DEEP" | "SHALLOW" | "ERRAND";

export type HomeBentoTodo = {
  id: string;
  title: string;
  energy: BentoTodoEnergy;
  estimatedMinutes: number;
  state: "OPEN" | "DONE";
  dueDate: string | null;
  isOverdue: boolean;
  isRitual: boolean;
};

export type HomeBentoBook = {
  id: string;
  title: string;
  author: string;
  currentChapter: number;
  totalChapters: number;
  accentColor: string;
  fgColor: string;
  initial: string;
  coverUrl: string | null;
  customCoverUrl: string | null;
  format: string;
};

export type HomeBentoRenewal = {
  id: string;
  name: string;
  amount: number;
  currency: string;
  daysUntil: number;
  dateLabel: string;
};

export type HomeBentoExpense = {
  id: string;
  note: string;
  amount: number;
  currency: string;
  date: string;
  category: string;
};

export type HomeBentoMoney = {
  currency: string;
  spentToday: number;
  totalSpentThisMonth: number;
  discretionaryPool: number;
  safeToSpendToday: number;
  isOverBudgetToday: boolean;
  nextRenewal: HomeBentoRenewal | null;
  recentExpenses: HomeBentoExpense[];
};

export type HomeBentoScrap = {
  id: string;
  content: string;
  createdAt: string;
  status: string;
};

export type HomeBentoResume = {
  id: number;
  title: string;
  meta: string;
  href: string;
  isExternal?: boolean;
};

export type HomeBentoData = {
  dateLabel: string;
  todayIso: string;
  greeting: string;
  todos: HomeBentoTodo[];
  rituals: HomeBentoTodo[];
  books: HomeBentoBook[];
  recall: {
    id: string;
    hash: string;
    text: string;
    confidence: number;
  } | null;
  tilStreak: number;
  money: HomeBentoMoney;
  scraps: HomeBentoScrap[];
  resume: HomeBentoResume[];
};

export type OmnibarIntent =
  | { kind: "bookmark"; label: string; route: "LIBRARY" }
  | { kind: "todo"; label: string; route: "TODOS" }
  | { kind: "til"; label: string; route: "TIL" }
  | { kind: "scratch"; label: string; route: "SCRATCH" }
  | { kind: "expense"; label: string; route: "LEDGER" }
  | { kind: "search"; label: string; route: "SEARCH" };

export function detectOmnibarIntent(raw: string): OmnibarIntent {
  const v = raw.trim();
  if (!v) return { kind: "search", label: "Search or /todo · $14 · /til · /scratch · https://", route: "SEARCH" };
  if (/^https?:\/\//i.test(v)) return { kind: "bookmark", label: "Save link to Library", route: "LIBRARY" };
  if (/^\/(todo|task|do)\b/i.test(v)) return { kind: "todo", label: "Add task to Today", route: "TODOS" };
  if (/^\/(til|learn|fact|gotcha|snippet|pattern|quote|opinion|link|news)\b/i.test(v)) {
    return { kind: "til", label: "File TIL learning", route: "TIL" };
  }
  if (/^\/(scratch|scrap|note)\b/i.test(v)) return { kind: "scratch", label: "Pin note to Scratch", route: "SCRATCH" };
  if (/^\$\s*\d+(\.\d{1,2})?(\s+.*)?$/.test(v) || /^\d+(\.\d{1,2})?\s+[a-zA-Z]/.test(v)) {
    return { kind: "expense", label: "Log expense to Ledger", route: "LEDGER" };
  }
  return { kind: "search", label: "Search Library, Todos, Books & Scraps", route: "SEARCH" };
}

const FOOD_RE = /\b(coffee|cafe|tea|matcha|latte|lunch|dinner|breakfast|food|grocer|groceries|snack|drink|pizza|burger|boba|bakery)\b/i;
const TRANSPORT_RE = /\b(uber|lyft|taxi|cab|gas|fuel|metro|train|bus|flight|parking|toll)\b/i;

export function parseQuickExpense(
  raw: string,
): { amount: number; note: string; category: string } | null {
  const v = raw.trim().replace(/^\$\s*/, "");
  if (!v) return null;
  const match = v.match(/^(\d+(?:\.\d{1,2})?)(?:\s+(.*))?$/);
  if (!match) return null;
  const amount = Math.round(parseFloat(match[1]) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const note = (match[2] ?? "").trim() || "Quick spend";
  const category = FOOD_RE.test(note)
    ? "food"
    : TRANSPORT_RE.test(note)
      ? "transport"
      : "misc";
  return { amount, note, category };
}

export type EnergyBudgetStats = {
  deep: number;
  shallow: number;
  errand: number;
  ritual: number;
  total: number;
  cap: number;
  overBy: number;
  openCount: number;
  deepPct: number;
  shallowPct: number;
  errandPct: number;
  ritualPct: number;
};

export function computeEnergyBudget(
  todos: HomeBentoTodo[],
  rituals: HomeBentoTodo[],
  capMinutes = 240,
): EnergyBudgetStats {
  let deep = 0;
  let shallow = 0;
  let errand = 0;
  let openCount = 0;
  for (const todo of todos) {
    if (todo.state !== "OPEN") continue;
    openCount += 1;
    if (todo.energy === "DEEP") deep += todo.estimatedMinutes;
    else if (todo.energy === "ERRAND") errand += todo.estimatedMinutes;
    else shallow += todo.estimatedMinutes;
  }
  let ritual = 0;
  for (const item of rituals) {
    if (item.state === "OPEN") ritual += item.estimatedMinutes;
  }
  const total = deep + shallow + errand + ritual;
  const cap = Math.max(1, capMinutes);
  const denom = Math.max(cap, total);
  return {
    deep,
    shallow,
    errand,
    ritual,
    total,
    cap,
    overBy: Math.max(0, total - cap),
    openCount,
    deepPct: (deep / denom) * 100,
    shallowPct: (shallow / denom) * 100,
    errandPct: (errand / denom) * 100,
    ritualPct: (ritual / denom) * 100,
  };
}

function parseIsoDateUtc(iso: string): Date | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatShortRenewalDate(d: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function findNextSubscriptionRenewal(
  subscriptions: Pick<
    FinancialSubscriptionRow,
    "id" | "name" | "amount" | "currency" | "status" | "nextRenewalDate" | "billingDay"
  >[],
  todayIso: string,
): HomeBentoRenewal | null {
  const todayDate = parseIsoDateUtc(todayIso);
  if (!todayDate) return null;

  let best: HomeBentoRenewal | null = null;
  const msPerDay = 86_400_000;

  for (const sub of subscriptions) {
    if (sub.status !== "ACTIVE" && sub.status !== "TRIAL") continue;
    let target: Date | null = null;

    if (sub.nextRenewalDate) {
      const explicit = parseIsoDateUtc(sub.nextRenewalDate.slice(0, 10));
      if (explicit && explicit.getTime() >= todayDate.getTime()) {
        target = explicit;
      }
    }

    if (!target && sub.billingDay != null && sub.billingDay >= 1 && sub.billingDay <= 31) {
      const y = todayDate.getUTCFullYear();
      const m = todayDate.getUTCMonth();
      const todayDay = todayDate.getUTCDate();
      const candidateMonth = sub.billingDay >= todayDay ? m : m + 1;
      const daysInTargetMonth = new Date(Date.UTC(y, candidateMonth + 1, 0)).getUTCDate();
      const clampedDay = Math.min(sub.billingDay, daysInTargetMonth);
      target = new Date(Date.UTC(y, candidateMonth, clampedDay));
    }

    if (!target) continue;
    const daysUntil = Math.round((target.getTime() - todayDate.getTime()) / msPerDay);
    if (daysUntil < 0 || daysUntil > 31) continue;

    if (!best || daysUntil < best.daysUntil) {
      best = {
        id: sub.id,
        name: sub.name,
        amount: sub.amount,
        currency: sub.currency || "USD",
        daysUntil,
        dateLabel: formatShortRenewalDate(target),
      };
    }
  }

  return best;
}

export function formatCurrencyShort(amount: number, currency = "USD"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const decimals = Math.abs(safe % 1) > 0.009 ? 2 : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(safe);
  } catch {
    return `$${safe.toFixed(decimals)}`;
  }
}

export function parseScrapPreview(raw: string): {
  text: string;
  imageUrl: string | null;
} {
  const src = raw ?? "";
  const imgMatch = src.match(/!\[[^\]]*\]\(([^)\s]+)\)/);
  const imageUrl = imgMatch ? imgMatch[1] : null;
  const stripped = src
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/^[#>*\-\s]+/, "")
    .replace(/\s+/g, " ")
    .trim();
  const text = stripped || (imageUrl ? "Image note" : "Empty note");
  return { text, imageUrl };
}

export function timeOfDayGreeting(now: Date, timeZone: string): string {
  try {
    const hourStr = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone,
    }).format(now);
    const hour = Number(hourStr);
    if (hour < 12) return "Morning workspace";
    if (hour < 17) return "Afternoon workspace";
    return "Evening workspace";
  } catch {
    return "Daily workspace";
  }
}
