import {
  BONUS_BY_ID,
  BONUS_EXERCISES,
  DAILY_HABITS,
  MAIN_EXERCISES,
  SESSION_TYPES,
  WORKOUT_EXERCISES,
} from "./data";
import type {
  StrongBonusExercise,
  StrongLogEntry,
  StrongProfileSettings,
  StrongSessionType,
  StrongStore,
} from "./types";

export const DEFAULT_PROFILE_SETTINGS: StrongProfileSettings = {
  weightKg: 74,
  heightCm: 173,
  dumbbellKg: 5,
  kettlebellKg: "4–6",
  defaultRestSec: 60,
};

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Monday = 0, Sunday = 6 */
export function dayOfWeekMondayFirst(d: Date): number {
  return (d.getDay() + 6) % 7;
}

export function addDays(d: Date, delta: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + delta);
  return copy;
}

export function mondayOf(d: Date): Date {
  return addDays(d, -dayOfWeekMondayFirst(d));
}

export function formatShortDate(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function isValidIsoDate(val: unknown): val is string {
  return typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export function createDefaultStrongStore(now = new Date()): StrongStore {
  return {
    start: toIsoDate(mondayOf(now)),
    logs: [],
    saved: [],
    routines: [],
    profile: { ...DEFAULT_PROFILE_SETTINGS },
    at: 0,
  };
}

export function computeDaysIntoPlan(startIso: string, todayIso: string): number {
  const diffMs = parseIsoDate(todayIso).getTime() - parseIsoDate(startIso).getTime();
  return Math.floor(diffMs / 86_400_000) + 1;
}

export function computeCurrentWeek(startIso: string, todayIso: string): number {
  const m0 = mondayOf(parseIsoDate(startIso));
  const diffDays =
    (parseIsoDate(todayIso).getTime() - m0.getTime()) / 86_400_000;
  const wk = Math.floor(diffDays / 7) + 1;
  return Math.min(8, Math.max(1, wk));
}

export function computePhaseIndex(weekNo: number): number {
  if (weekNo <= 2) return 0;
  if (weekNo <= 4) return 1;
  if (weekNo <= 6) return 2;
  return 3;
}

export interface StrongComputedStats {
  strengthLogs: StrongLogEntry[];
  weeklyStrengthCounts: number[];
  bestThreePlusStreak: number;
  currentWeekStreak: number;
  bestPlankSec: number;
  uniqueBonusIds: Set<string>;
  allHabitDaysCount: number;
  bestSteps: number;
  totalRepsLogged: number;
  totalVolumeKg: number;
  activeDaysCount: number;
}

export function computeStrongStats(
  store: Pick<StrongStore, "start" | "logs">
): StrongComputedStats {
  const strengthLogs = store.logs.filter(
    (l) => l.type === "A" || l.type === "B"
  );
  const m0 = mondayOf(parseIsoDate(store.start));
  const weeklyStrengthCounts: number[] = [];

  for (let w = 0; w < 8; w++) {
    const startW = toIsoDate(addDays(m0, w * 7));
    const endW = toIsoDate(addDays(m0, w * 7 + 7));
    const count = strengthLogs.filter(
      (l) => l.date >= startW && l.date < endW
    ).length;
    weeklyStrengthCounts.push(count);
  }

  let streak = 0;
  let bestThreePlusStreak = 0;
  for (const n of weeklyStrengthCounts) {
    streak = n >= 3 ? streak + 1 : 0;
    bestThreePlusStreak = Math.max(bestThreePlusStreak, streak);
  }

  const bestPlankSec = store.logs.reduce((max, l) => {
    const fromEx = l.ex?.plank?.r ? Number(l.ex.plank.r) : 0;
    return Math.max(max, Number(l.plank) || 0, fromEx || 0);
  }, 0);

  const uniqueBonusIds = new Set(store.logs.flatMap((l) => l.bx || []));

  const allHabitDates = new Set(
    store.logs
      .filter(
        (l) =>
          l.h &&
          DAILY_HABITS.every(({ key }) => Boolean(l.h[key]))
      )
      .map((l) => l.date)
  );

  const bestSteps = store.logs.reduce(
    (max, l) => Math.max(max, Number(l.steps) || 0),
    0
  );

  let totalRepsLogged = 0;
  let totalVolumeKg = 0;
  for (const l of strengthLogs) {
    for (const [exKey, val] of Object.entries(l.ex || {})) {
      if (exKey === "plank" || exKey === "march") continue;
      const sets = Number(val?.s) || 0;
      const reps = Number(val?.r) || 0;
      const kg = Number(val?.kg) || 0;
      const repSum = sets * reps;
      totalRepsLogged += repSum;
      if (kg > 0) {
        totalVolumeKg += repSum * kg;
      }
    }
  }

  const activeDates = new Set(
    store.logs.filter((l) => l.type !== "R").map((l) => l.date)
  );

  return {
    strengthLogs,
    weeklyStrengthCounts,
    bestThreePlusStreak,
    currentWeekStreak: streak,
    bestPlankSec,
    uniqueBonusIds,
    allHabitDaysCount: allHabitDates.size,
    bestSteps,
    totalRepsLogged,
    totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
    activeDaysCount: activeDates.size,
  };
}

export interface StrongBadgeDefinition {
  id: string;
  name: string;
  description: string;
  check: (s: StrongComputedStats) => boolean;
  progress: (s: StrongComputedStats) => string;
}

export const STRONG_BADGES: StrongBadgeDefinition[] = [
  {
    id: "first-rep",
    name: "First rep",
    description: "Log your first strength session",
    check: (s) => s.strengthLogs.length >= 1,
    progress: (s) => `${Math.min(1, s.strengthLogs.length)}/1`,
  },
  {
    id: "full-week",
    name: "Full week",
    description: "4 strength sessions in one plan week",
    check: (s) => s.weeklyStrengthCounts.some((n) => n >= 4),
    progress: (s) => `${Math.min(4, Math.max(0, ...s.weeklyStrengthCounts))}/4`,
  },
  {
    id: "ten-down",
    name: "Ten down",
    description: "10 strength sessions",
    check: (s) => s.strengthLogs.length >= 10,
    progress: (s) => `${Math.min(10, s.strengthLogs.length)}/10`,
  },
  {
    id: "halfway",
    name: "Halfway",
    description: "16 strength sessions",
    check: (s) => s.strengthLogs.length >= 16,
    progress: (s) => `${Math.min(16, s.strengthLogs.length)}/16`,
  },
  {
    id: "plan-complete",
    name: "Plan complete",
    description: "All 32 strength sessions",
    check: (s) => s.strengthLogs.length >= 32,
    progress: (s) => `${Math.min(32, s.strengthLogs.length)}/32`,
  },
  {
    id: "three-week-run",
    name: "Three-week run",
    description: "3 weeks in a row with 3+ sessions",
    check: (s) => s.bestThreePlusStreak >= 3,
    progress: (s) => `${Math.min(3, s.bestThreePlusStreak)}/3 wks`,
  },
  {
    id: "rock-solid",
    name: "Rock solid",
    description: "30-second plank",
    check: (s) => s.bestPlankSec >= 30,
    progress: (s) => `${Math.min(30, s.bestPlankSec)}/30 s`,
  },
  {
    id: "iron-core",
    name: "Iron core",
    description: "60-second plank",
    check: (s) => s.bestPlankSec >= 60,
    progress: (s) => `${Math.min(60, s.bestPlankSec)}/60 s`,
  },
  {
    id: "explorer",
    name: "Explorer",
    description: "Try 5 different bonus moves",
    check: (s) => s.uniqueBonusIds.size >= 5,
    progress: (s) => `${Math.min(5, s.uniqueBonusIds.size)}/5`,
  },
  {
    id: "collector",
    name: "Collector",
    description: "Try 15 different bonus moves",
    check: (s) => s.uniqueBonusIds.size >= 15,
    progress: (s) => `${Math.min(15, s.uniqueBonusIds.size)}/15`,
  },
  {
    id: "habit-stack",
    name: "Habit stack",
    description: "7 days hitting all 4 daily habits",
    check: (s) => s.allHabitDaysCount >= 7,
    progress: (s) => `${Math.min(7, s.allHabitDaysCount)}/7 days`,
  },
  {
    id: "10k-day",
    name: "10k day",
    description: "Log a 10,000-step day",
    check: (s) => s.bestSteps >= 10000,
    progress: (s) => `${Math.min(10000, s.bestSteps).toLocaleString()}/10k`,
  },
];

export interface PersonalBestRow {
  exerciseId: string;
  name: string;
  workout: "A" | "B";
  isTimed: boolean;
  bestRepsOrSec: number;
  heaviestKg: number;
  bestVolumeKg: number;
  sessionsLogged: number;
}

export function computePersonalBests(logs: StrongLogEntry[]): PersonalBestRow[] {
  const keys = [...WORKOUT_EXERCISES.A, ...WORKOUT_EXERCISES.B].filter(
    (k) => k !== "march"
  );
  const strengthLogs = logs.filter((l) => l.type === "A" || l.type === "B");

  return keys.map((key) => {
    const meta = MAIN_EXERCISES[key];
    let bestRepsOrSec = 0;
    let heaviestKg = 0;
    let bestVolumeKg = 0;
    let sessionsLogged = 0;

    for (const log of strengthLogs) {
      const e = log.ex?.[key];
      const plankVal = key === "plank" ? Number(log.plank) || 0 : 0;
      if (e && (e.s || e.r || e.kg)) {
        sessionsLogged++;
        const reps = Number(e.r) || 0;
        const sets = Number(e.s) || 0;
        const kg = Number(e.kg) || 0;
        bestRepsOrSec = Math.max(bestRepsOrSec, reps, plankVal);
        heaviestKg = Math.max(heaviestKg, kg);
        if (!meta.isTimed && sets > 0 && reps > 0 && kg > 0) {
          bestVolumeKg = Math.max(bestVolumeKg, Math.round(sets * reps * kg * 10) / 10);
        }
      } else if (key === "plank" && plankVal > 0) {
        sessionsLogged++;
        bestRepsOrSec = Math.max(bestRepsOrSec, plankVal);
      }
    }

    return {
      exerciseId: key,
      name: meta.name,
      workout: meta.workout,
      isTimed: Boolean(meta.isTimed),
      bestRepsOrSec,
      heaviestKg,
      bestVolumeKg,
      sessionsLogged,
    };
  });
}

export interface PlankPoint {
  date: string;
  seconds: number;
}

export function computePlankSeries(logs: StrongLogEntry[]): PlankPoint[] {
  const byDate = new Map<string, number>();
  for (const l of logs) {
    const sec = Math.max(Number(l.plank) || 0, Number(l.ex?.plank?.r) || 0);
    if (sec > 0) {
      byDate.set(l.date, Math.max(byDate.get(l.date) || 0, sec));
    }
  }
  return Array.from(byDate.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, seconds]) => ({ date, seconds }));
}

export interface LiftSeriesPoint {
  date: string;
  sets: number;
  reps: number;
  kg: number;
  volume: number;
}

export function computeLiftSeries(
  logs: StrongLogEntry[],
  exerciseId: string
): LiftSeriesPoint[] {
  const points: LiftSeriesPoint[] = [];
  const sorted = [...logs].sort((a, b) => (a.date < b.date ? -1 : 1));
  for (const log of sorted) {
    const e = log.ex?.[exerciseId];
    if (!e || (!e.r && !e.s && !(exerciseId === "plank" && log.plank))) continue;
    const sets = Number(e?.s) || 1;
    const reps =
      exerciseId === "plank"
        ? Math.max(Number(e?.r) || 0, Number(log.plank) || 0)
        : Number(e?.r) || 0;
    const kg = Number(e?.kg) || 0;
    if (reps <= 0) continue;
    points.push({
      date: log.date,
      sets,
      reps,
      kg,
      volume: kg > 0 ? Math.round(sets * reps * kg * 10) / 10 : sets * reps,
    });
  }
  return points;
}

export function generateBonusCircuit(options: {
  minutes: number;
  focus: string;
  lowImpact: boolean;
  savedIds: string[];
}): StrongBonusExercise[] {
  const { minutes, focus, lowImpact, savedIds } = options;
  const count = Math.max(1, Math.min(20, Math.round(minutes)));

  let pool = BONUS_EXERCISES.filter((x) => {
    const focusMatch =
      focus === "Mix"
        ? x.category !== "Mobility"
        : focus === "Saved"
          ? savedIds.includes(x.id)
          : x.category === focus;
    const impactOk = !(lowImpact && x.level === 3);
    return focusMatch && impactOk;
  });

  if (pool.length === 0) {
    pool = BONUS_EXERCISES.filter(
      (x) => x.category !== "Mobility" && !(lowImpact && x.level === 3)
    );
  }

  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const circuit = Array.from(
    { length: count },
    (_, i) => shuffled[i % shuffled.length]
  );

  if (focus === "Mix" && count >= 10) {
    const mobility = BONUS_EXERCISES.filter((x) => x.category === "Mobility");
    if (mobility.length > 0) {
      circuit[count - 1] = mobility[Math.floor(Math.random() * mobility.length)];
    }
  }

  return circuit;
}

export function parseStrongBackup(
  rawJson: string,
  fallbackStart: string
): StrongStore | null {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || !Array.isArray(parsed.logs)) return null;

    const start = isValidIsoDate(parsed.start) ? parsed.start : fallbackStart;
    const saved = Array.isArray(parsed.saved)
      ? parsed.saved.filter((id: unknown): id is string => typeof id === "string" && Boolean(BONUS_BY_ID[id]))
      : [];

    const logs: StrongLogEntry[] = parsed.logs
      .filter(
        (l: Record<string, unknown>) =>
          l &&
          typeof l.type === "string" &&
          l.type in SESSION_TYPES &&
          isValidIsoDate(l.date)
      )
      .map((l: Record<string, unknown>, idx: number) => ({
        id: String(l.id || `${l.date}-${idx}`),
        date: String(l.date),
        type: l.type as StrongSessionType,
        ex: typeof l.ex === "object" && l.ex ? (l.ex as StrongLogEntry["ex"]) : {},
        plank: Math.max(0, Number(l.plank) || 0),
        steps: Math.max(0, Number(l.steps) || 0),
        feel:
          l.feel === "easy" || l.feel === "moderate" || l.feel === "hard"
            ? l.feel
            : "moderate",
        note: String(l.note || "").slice(0, 600),
        h: typeof l.h === "object" && l.h ? (l.h as StrongLogEntry["h"]) : {},
        bx: Array.isArray(l.bx)
          ? l.bx.filter(
              (id: unknown): id is string =>
                typeof id === "string" && Boolean(BONUS_BY_ID[id])
            )
          : [],
        durationSec:
          typeof l.durationSec === "number" && l.durationSec > 0
            ? Math.round(l.durationSec)
            : undefined,
        updatedAt: Number(l.updatedAt) || Date.now(),
      }));

    const routines = Array.isArray(parsed.routines) ? parsed.routines : [];
    const profile: StrongProfileSettings = {
      weightKg: Number(parsed.profile?.weightKg) || DEFAULT_PROFILE_SETTINGS.weightKg,
      heightCm: Number(parsed.profile?.heightCm) || DEFAULT_PROFILE_SETTINGS.heightCm,
      dumbbellKg:
        Number(parsed.profile?.dumbbellKg) || DEFAULT_PROFILE_SETTINGS.dumbbellKg,
      kettlebellKg:
        typeof parsed.profile?.kettlebellKg === "string"
          ? parsed.profile.kettlebellKg
          : DEFAULT_PROFILE_SETTINGS.kettlebellKg,
      defaultRestSec:
        Number(parsed.profile?.defaultRestSec) ||
        DEFAULT_PROFILE_SETTINGS.defaultRestSec,
    };

    return {
      start,
      logs,
      saved,
      routines,
      profile,
      at: Date.now(),
    };
  } catch {
    return null;
  }
}
