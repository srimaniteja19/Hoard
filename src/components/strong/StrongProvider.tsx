"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { playSound } from "@/lib/sound";
import {
  computeStrongStats,
  createDefaultStrongStore,
  DEFAULT_PROFILE_SETTINGS,
  parseStrongBackup,
  STRONG_BADGES,
  toIsoDate,
  type StrongComputedStats,
} from "@/lib/strong/analytics";
import type {
  StrongCustomRoutine,
  StrongExerciseLogValue,
  StrongLogEntry,
  StrongProfileSettings,
  StrongStore,
} from "@/lib/strong/types";

const STORAGE_KEY = "eightWeeksStrong.v1";

export type StrongSyncState = "loading" | "synced" | "local" | "syncing";

interface ToastState {
  message: string;
  canUndo: boolean;
}

interface StrongContextValue {
  store: StrongStore;
  stats: StrongComputedStats;
  todayIso: string;
  syncState: StrongSyncState;
  toast: ToastState | null;
  dismissToast: () => void;
  showToast: (message: string, canUndo?: boolean) => void;
  saveLog: (entry: Omit<StrongLogEntry, "id"> & { id?: string }) => StrongLogEntry;
  deleteLog: (id: string) => void;
  undoDelete: () => void;
  toggleSavedMove: (moveId: string) => void;
  setStartDate: (isoDate: string) => void;
  updateProfile: (patch: Partial<StrongProfileSettings>) => void;
  saveCustomRoutine: (routine: Omit<StrongCustomRoutine, "id" | "createdAt">) => StrongCustomRoutine;
  deleteCustomRoutine: (id: string) => void;
  importBackupJson: (rawJson: string) => boolean;
  exportBackupJson: () => string;
  getLastExerciseValues: (exerciseId: string) => StrongExerciseLogValue | undefined;
  pendingSessionDraft: Partial<StrongLogEntry> | null;
  setPendingSessionDraft: (draft: Partial<StrongLogEntry> | null) => void;
}

const StrongContext = createContext<StrongContextValue | null>(null);

function readLocalStore(): StrongStore {
  const fallback = createDefaultStrongStore();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.logs)) return fallback;
    return {
      start: typeof parsed.start === "string" ? parsed.start : fallback.start,
      logs: parsed.logs,
      saved: Array.isArray(parsed.saved) ? parsed.saved : [],
      routines: Array.isArray(parsed.routines) ? parsed.routines : [],
      profile: {
        ...DEFAULT_PROFILE_SETTINGS,
        ...(parsed.profile || {}),
      },
      at: Number(parsed.at) || 0,
    };
  } catch {
    return fallback;
  }
}

function writeLocalStore(store: StrongStore) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // quota or private mode
  }
}

export function StrongProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<StrongStore>(() => createDefaultStrongStore());
  const [todayIso, setTodayIso] = useState<string>(() => toIsoDate(new Date()));
  const [syncState, setSyncState] = useState<StrongSyncState>("loading");
  const [toast, setToast] = useState<ToastState | null>(null);
  const [pendingSessionDraft, setPendingSessionDraft] =
    useState<Partial<StrongLogEntry> | null>(null);

  const lastDeletedRef = useRef<StrongLogEntry | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isAuthedRef = useRef<boolean>(false);

  const showToast = useCallback((message: string, canUndo = false) => {
    setToast({ message, canUndo });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  // Hydrate from localStorage then two-way sync with /api/strong
  useEffect(() => {
    setTodayIso(toIsoDate(new Date()));
    const local = readLocalStore();
    setStore(local);

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/strong", { credentials: "include" });
        if (!res.ok) {
          if (!cancelled) setSyncState("local");
          return;
        }
        const data = await res.json();
        if (!data?.authenticated) {
          if (!cancelled) setSyncState("local");
          return;
        }
        isAuthedRef.current = true;

        // Two-way merge if local has data or server has data
        const syncRes = await fetch("/api/strong", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "sync",
            mode: "merge",
            store: local,
          }),
        });

        if (syncRes.ok) {
          const synced = await syncRes.json();
          if (!cancelled && synced?.store) {
            setStore(synced.store);
            writeLocalStore(synced.store);
            setSyncState("synced");
            return;
          }
        }

        if (!cancelled && data.store) {
          setStore(data.store);
          writeLocalStore(data.store);
          setSyncState("synced");
        }
      } catch {
        if (!cancelled) setSyncState("local");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const postRemote = useCallback(async (payload: Record<string, unknown>) => {
    if (!isAuthedRef.current) return;
    setSyncState("syncing");
    try {
      const res = await fetch("/api/strong", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setSyncState(res.ok ? "synced" : "local");
    } catch {
      setSyncState("local");
    }
  }, []);

  const stats = useMemo(() => computeStrongStats(store), [store]);

  const saveLog = useCallback(
    (input: Omit<StrongLogEntry, "id"> & { id?: string }): StrongLogEntry => {
      const now = Date.now();
      const entry: StrongLogEntry = {
        ...input,
        id: input.id || String(now),
        updatedAt: now,
      };

      const prevBadges = STRONG_BADGES.filter((b) =>
        b.check(computeStrongStats(store))
      ).map((b) => b.id);

      const nextLogs = [...store.logs.filter((l) => l.id !== entry.id), entry].sort(
        (a, b) => (a.date < b.date ? 1 : -1)
      );
      const nextStore: StrongStore = {
        ...store,
        logs: nextLogs,
        at: now,
      };

      setStore(nextStore);
      writeLocalStore(nextStore);
      void postRemote({ action: "upsertLog", entry });

      const nextStats = computeStrongStats(nextStore);
      const newlyUnlocked = STRONG_BADGES.filter(
        (b) => b.check(nextStats) && !prevBadges.includes(b.id)
      );

      if (newlyUnlocked.length > 0) {
        playSound.promote();
        showToast(`Badge unlocked: ${newlyUnlocked[0].name}`);
      } else {
        playSound.fileIt();
        showToast(input.id ? "Session entry updated" : "Session logged to logbook");
      }

      return entry;
    },
    [store, postRemote, showToast]
  );

  const deleteLog = useCallback(
    (id: string) => {
      const target = store.logs.find((l) => l.id === id);
      if (!target) return;
      lastDeletedRef.current = target;
      const now = Date.now();
      const nextStore: StrongStore = {
        ...store,
        logs: store.logs.filter((l) => l.id !== id),
        at: now,
      };
      setStore(nextStore);
      writeLocalStore(nextStore);
      void postRemote({ action: "deleteLog", id });
      playSound.bury();
      showToast("Session entry deleted", true);
    },
    [store, postRemote, showToast]
  );

  const undoDelete = useCallback(() => {
    const restored = lastDeletedRef.current;
    if (!restored) return;
    lastDeletedRef.current = null;
    const now = Date.now();
    const entry = { ...restored, updatedAt: now };
    const nextStore: StrongStore = {
      ...store,
      logs: [...store.logs.filter((l) => l.id !== entry.id), entry].sort((a, b) =>
        a.date < b.date ? 1 : -1
      ),
      at: now,
    };
    setStore(nextStore);
    writeLocalStore(nextStore);
    void postRemote({ action: "upsertLog", entry });
    playSound.pop();
    dismissToast();
  }, [store, postRemote, dismissToast]);

  const toggleSavedMove = useCallback(
    (moveId: string) => {
      const exists = store.saved.includes(moveId);
      const nextSaved = exists
        ? store.saved.filter((id) => id !== moveId)
        : [...store.saved, moveId];
      const now = Date.now();
      const nextStore: StrongStore = {
        ...store,
        saved: nextSaved,
        at: now,
      };
      setStore(nextStore);
      writeLocalStore(nextStore);
      void postRemote({ action: "updateProfile", saved: nextSaved });
      playSound.pin(!exists);
    },
    [store, postRemote]
  );

  const setStartDate = useCallback(
    (isoDate: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
      const now = Date.now();
      const nextStore: StrongStore = {
        ...store,
        start: isoDate,
        at: now,
      };
      setStore(nextStore);
      writeLocalStore(nextStore);
      void postRemote({ action: "updateProfile", start: isoDate });
      playSound.click();
      showToast("Plan start date updated");
    },
    [store, postRemote, showToast]
  );

  const updateProfile = useCallback(
    (patch: Partial<StrongProfileSettings>) => {
      const now = Date.now();
      const nextProfile = { ...store.profile, ...patch };
      const nextStore: StrongStore = {
        ...store,
        profile: nextProfile,
        at: now,
      };
      setStore(nextStore);
      writeLocalStore(nextStore);
      void postRemote({ action: "updateProfile", profile: nextProfile });
      playSound.fileIt();
      showToast("Training profile saved");
    },
    [store, postRemote, showToast]
  );

  const saveCustomRoutine = useCallback(
    (input: Omit<StrongCustomRoutine, "id" | "createdAt">): StrongCustomRoutine => {
      const now = Date.now();
      const routine: StrongCustomRoutine = {
        ...input,
        id: `rt_${now}`,
        createdAt: now,
      };
      const nextRoutines = [routine, ...store.routines].slice(0, 30);
      const nextStore: StrongStore = {
        ...store,
        routines: nextRoutines,
        at: now,
      };
      setStore(nextStore);
      writeLocalStore(nextStore);
      void postRemote({ action: "updateProfile", routines: nextRoutines });
      playSound.promote();
      showToast(`Saved routine: ${routine.name}`);
      return routine;
    },
    [store, postRemote, showToast]
  );

  const deleteCustomRoutine = useCallback(
    (id: string) => {
      const now = Date.now();
      const nextRoutines = store.routines.filter((r) => r.id !== id);
      const nextStore: StrongStore = {
        ...store,
        routines: nextRoutines,
        at: now,
      };
      setStore(nextStore);
      writeLocalStore(nextStore);
      void postRemote({ action: "updateProfile", routines: nextRoutines });
      playSound.bury();
      showToast("Routine removed");
    },
    [store, postRemote, showToast]
  );

  const importBackupJson = useCallback(
    (rawJson: string): boolean => {
      const parsed = parseStrongBackup(rawJson, store.start);
      if (!parsed) {
        showToast("Backup JSON could not be parsed. Check the format and try again.");
        return false;
      }
      setStore(parsed);
      writeLocalStore(parsed);
      void postRemote({ action: "sync", mode: "replace", store: parsed });
      playSound.promote();
      showToast(`Restored ${parsed.logs.length} log entries`);
      return true;
    },
    [store.start, postRemote, showToast]
  );

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(store, null, 2);
  }, [store]);

  const getLastExerciseValues = useCallback(
    (exerciseId: string): StrongExerciseLogValue | undefined => {
      const sorted = [...store.logs].sort((a, b) => (a.date < b.date ? 1 : -1));
      for (const l of sorted) {
        const val = l.ex?.[exerciseId];
        if (val && (val.s || val.r || val.kg)) {
          return val;
        }
      }
      return undefined;
    },
    [store.logs]
  );

  const value = useMemo<StrongContextValue>(
    () => ({
      store,
      stats,
      todayIso,
      syncState,
      toast,
      dismissToast,
      showToast,
      saveLog,
      deleteLog,
      undoDelete,
      toggleSavedMove,
      setStartDate,
      updateProfile,
      saveCustomRoutine,
      deleteCustomRoutine,
      importBackupJson,
      exportBackupJson,
      getLastExerciseValues,
      pendingSessionDraft,
      setPendingSessionDraft,
    }),
    [
      store,
      stats,
      todayIso,
      syncState,
      toast,
      dismissToast,
      showToast,
      saveLog,
      deleteLog,
      undoDelete,
      toggleSavedMove,
      setStartDate,
      updateProfile,
      saveCustomRoutine,
      deleteCustomRoutine,
      importBackupJson,
      exportBackupJson,
      getLastExerciseValues,
      pendingSessionDraft,
    ]
  );

  return (
    <StrongContext.Provider value={value}>{children}</StrongContext.Provider>
  );
}

export function useStrong(): StrongContextValue {
  const ctx = useContext(StrongContext);
  if (!ctx) {
    throw new Error("useStrong must be used inside StrongProvider");
  }
  return ctx;
}
