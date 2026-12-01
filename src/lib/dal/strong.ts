import { db } from "@/db";
import { strongLogs, strongProfiles } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import type {
  StrongFeel,
  StrongLogEntry,
  StrongProfileSettings,
  StrongSessionType,
  StrongStore,
  StrongCustomRoutine,
} from "@/lib/strong/types";

const DEFAULT_PROFILE: StrongProfileSettings = {
  weightKg: 74,
  heightCm: 173,
  dumbbellKg: 5,
  kettlebellKg: "4–6",
  defaultRestSec: 60,
};

function currentMondayIso(): string {
  const now = new Date();
  const dow = (now.getDay() + 6) % 7;
  const monday = new Date(now);
  monday.setDate(now.getDate() - dow);
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, "0");
  const d = String(monday.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const VALID_TYPES = new Set<StrongSessionType>(["A", "B", "W", "X", "R"]);
const VALID_FEEL = new Set<StrongFeel>(["easy", "moderate", "hard"]);

export async function getUserStrongStore(userId: string): Promise<StrongStore> {
  const [profileRows, logRows] = await Promise.all([
    db.select().from(strongProfiles).where(eq(strongProfiles.userId, userId)).limit(1),
    db
      .select()
      .from(strongLogs)
      .where(eq(strongLogs.userId, userId))
      .orderBy(desc(strongLogs.date), desc(strongLogs.updatedAt)),
  ]);

  const prof = profileRows[0];
  let latestAt = prof?.updatedAt ? new Date(prof.updatedAt).getTime() : 0;

  const logs: StrongLogEntry[] = logRows.map((row) => {
    const updatedAt = row.updatedAt ? new Date(row.updatedAt).getTime() : 0;
    if (updatedAt > latestAt) latestAt = updatedAt;

    const rawType = row.type as StrongSessionType;
    const rawFeel = row.feel as StrongFeel;

    return {
      id: row.id,
      date: row.date,
      type: VALID_TYPES.has(rawType) ? rawType : "A",
      ex: row.exercises || {},
      plank: row.plankSec || 0,
      steps: row.steps || 0,
      feel: VALID_FEEL.has(rawFeel) ? rawFeel : "moderate",
      note: row.note || "",
      h: row.habits || {},
      bx: Array.isArray(row.bonusMoves) ? row.bonusMoves : [],
      durationSec: row.durationSec ?? undefined,
      updatedAt,
    };
  });

  return {
    start: prof?.startDate || currentMondayIso(),
    logs,
    saved: Array.isArray(prof?.savedMoves) ? prof.savedMoves : [],
    routines: Array.isArray(prof?.customRoutines) ? prof.customRoutines : [],
    profile: prof
      ? {
          weightKg: prof.weightKg ?? DEFAULT_PROFILE.weightKg,
          heightCm: prof.heightCm ?? DEFAULT_PROFILE.heightCm,
          dumbbellKg: prof.dumbbellKg ?? DEFAULT_PROFILE.dumbbellKg,
          kettlebellKg: prof.kettlebellKg || DEFAULT_PROFILE.kettlebellKg,
          defaultRestSec: prof.defaultRestSec ?? DEFAULT_PROFILE.defaultRestSec,
        }
      : { ...DEFAULT_PROFILE },
    at: latestAt,
  };
}

export async function upsertStrongProfile(
  userId: string,
  patch: {
    start?: string;
    saved?: string[];
    routines?: StrongCustomRoutine[];
    profile?: Partial<StrongProfileSettings>;
  }
): Promise<void> {
  const existing = await db
    .select()
    .from(strongProfiles)
    .where(eq(strongProfiles.userId, userId))
    .limit(1);

  const cur = existing[0];
  const now = new Date();

  const nextStart =
    patch.start && /^\d{4}-\d{2}-\d{2}$/.test(patch.start)
      ? patch.start
      : cur?.startDate || currentMondayIso();

  const nextSaved = Array.isArray(patch.saved)
    ? patch.saved.slice(0, 100)
    : cur?.savedMoves || [];

  const nextRoutines = Array.isArray(patch.routines)
    ? patch.routines.slice(0, 50)
    : cur?.customRoutines || [];

  const nextProfile: StrongProfileSettings = {
    weightKg: patch.profile?.weightKg ?? cur?.weightKg ?? DEFAULT_PROFILE.weightKg,
    heightCm: patch.profile?.heightCm ?? cur?.heightCm ?? DEFAULT_PROFILE.heightCm,
    dumbbellKg: patch.profile?.dumbbellKg ?? cur?.dumbbellKg ?? DEFAULT_PROFILE.dumbbellKg,
    kettlebellKg:
      patch.profile?.kettlebellKg ?? cur?.kettlebellKg ?? DEFAULT_PROFILE.kettlebellKg,
    defaultRestSec:
      patch.profile?.defaultRestSec ??
      cur?.defaultRestSec ??
      DEFAULT_PROFILE.defaultRestSec,
  };

  await db
    .insert(strongProfiles)
    .values({
      userId,
      startDate: nextStart,
      savedMoves: nextSaved,
      customRoutines: nextRoutines,
      weightKg: nextProfile.weightKg,
      heightCm: nextProfile.heightCm,
      dumbbellKg: nextProfile.dumbbellKg,
      kettlebellKg: nextProfile.kettlebellKg,
      defaultRestSec: nextProfile.defaultRestSec,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: strongProfiles.userId,
      set: {
        startDate: nextStart,
        savedMoves: nextSaved,
        customRoutines: nextRoutines,
        weightKg: nextProfile.weightKg,
        heightCm: nextProfile.heightCm,
        dumbbellKg: nextProfile.dumbbellKg,
        kettlebellKg: nextProfile.kettlebellKg,
        defaultRestSec: nextProfile.defaultRestSec,
        updatedAt: now,
      },
    });
}

export async function upsertStrongLog(
  userId: string,
  entry: StrongLogEntry
): Promise<void> {
  if (!entry.id || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) return;
  const type = VALID_TYPES.has(entry.type) ? entry.type : "A";
  const feel = VALID_FEEL.has(entry.feel) ? entry.feel : "moderate";
  const now = new Date(entry.updatedAt || Date.now());

  await db
    .insert(strongLogs)
    .values({
      id: String(entry.id),
      userId,
      date: entry.date,
      type,
      exercises: entry.ex || {},
      plankSec: Math.max(0, Math.round(Number(entry.plank) || 0)),
      steps: Math.max(0, Math.round(Number(entry.steps) || 0)),
      feel,
      note: String(entry.note || "").slice(0, 600),
      habits: entry.h || {},
      bonusMoves: Array.isArray(entry.bx) ? entry.bx.slice(0, 40) : [],
      durationSec:
        typeof entry.durationSec === "number" && entry.durationSec > 0
          ? Math.round(entry.durationSec)
          : null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: strongLogs.id,
      set: {
        date: entry.date,
        type,
        exercises: entry.ex || {},
        plankSec: Math.max(0, Math.round(Number(entry.plank) || 0)),
        steps: Math.max(0, Math.round(Number(entry.steps) || 0)),
        feel,
        note: String(entry.note || "").slice(0, 600),
        habits: entry.h || {},
        bonusMoves: Array.isArray(entry.bx) ? entry.bx.slice(0, 40) : [],
        durationSec:
          typeof entry.durationSec === "number" && entry.durationSec > 0
            ? Math.round(entry.durationSec)
            : null,
        updatedAt: now,
      },
    });
}

export async function deleteStrongLog(userId: string, logId: string): Promise<void> {
  await db
    .delete(strongLogs)
    .where(and(eq(strongLogs.userId, userId), eq(strongLogs.id, logId)));
}

export async function replaceOrSyncStrongStore(
  userId: string,
  incoming: Partial<StrongStore>,
  mode: "merge" | "replace" = "merge"
): Promise<StrongStore> {
  const dbStore = await getUserStrongStore(userId);

  if (mode === "replace") {
    await db.delete(strongLogs).where(eq(strongLogs.userId, userId));
    await upsertStrongProfile(userId, {
      start: incoming.start || dbStore.start,
      saved: incoming.saved || [],
      routines: incoming.routines || [],
      profile: incoming.profile || dbStore.profile,
    });
    if (Array.isArray(incoming.logs)) {
      for (const log of incoming.logs) {
        await upsertStrongLog(userId, log);
      }
    }
    return getUserStrongStore(userId);
  }

  // Merge client and DB stores by entry ID + updatedAt
  const clientAt = Number(incoming.at) || 0;
  const preferClientMeta = clientAt > dbStore.at;

  const mergedSaved = Array.from(
    new Set([...(dbStore.saved || []), ...(incoming.saved || [])])
  );

  const routineMap = new Map<string, StrongCustomRoutine>();
  for (const r of dbStore.routines || []) routineMap.set(r.id, r);
  for (const r of incoming.routines || []) routineMap.set(r.id, r);

  await upsertStrongProfile(userId, {
    start: preferClientMeta && incoming.start ? incoming.start : dbStore.start || incoming.start,
    saved: mergedSaved,
    routines: Array.from(routineMap.values()),
    profile: preferClientMeta && incoming.profile ? incoming.profile : dbStore.profile,
  });

  const dbLogMap = new Map<string, StrongLogEntry>();
  for (const l of dbStore.logs) dbLogMap.set(l.id, l);

  if (Array.isArray(incoming.logs)) {
    for (const clientLog of incoming.logs) {
      if (!clientLog?.id || !clientLog?.date) continue;
      const existing = dbLogMap.get(clientLog.id);
      if (!existing || (clientLog.updatedAt || clientAt) >= (existing.updatedAt || 0)) {
        await upsertStrongLog(userId, clientLog);
      }
    }
  }

  return getUserStrongStore(userId);
}
