"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronRight,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
} from "lucide-react";
import { useStrong } from "@/components/strong/StrongProvider";
import { ExerciseLoopMedia } from "@/components/strong/ExerciseMedia";
import {
  BONUS_BY_ID,
  BONUS_EXERCISES,
  COOLDOWN_CHECKLIST,
  DAILY_HABITS,
  MAIN_EXERCISES,
  SESSION_TYPES,
  WARMUP_CHECKLIST,
  WORKOUT_EXERCISES,
  youtubeSearchUrl,
} from "@/lib/strong/data";
import { generateBonusCircuit } from "@/lib/strong/analytics";
import { gymSound } from "@/lib/strong/timerSound";
import type {
  StrongBonusExercise,
  StrongExerciseLogValue,
  StrongFeel,
  StrongHabitsMap,
} from "@/lib/strong/types";

type StudioStep =
  | { kind: "info"; title: string; items: string[]; seconds: number }
  | { kind: "ex"; exerciseId: string }
  | { kind: "interval"; move: StrongBonusExercise };

function formatClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s >= 60) {
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  return `${s}s`;
}

function SessionStudioInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    store,
    todayIso,
    saveLog,
    getLastExerciseValues,
    setPendingSessionDraft,
  } = useStrong();

  const rawMode = (searchParams.get("mode") || "A").toUpperCase();
  const movesParam = searchParams.get("moves") || "";
  const routineParam = searchParams.get("routine") || "";

  const sessionMode: "A" | "B" | "CIRCUIT" =
    rawMode === "B" ? "B" : rawMode === "CIRCUIT" ? "CIRCUIT" : "A";

  const circuitMoves = useMemo<StrongBonusExercise[]>(() => {
    if (sessionMode !== "CIRCUIT") return [];
    if (routineParam) {
      const found = store.routines.find((r) => r.id === routineParam);
      if (found && found.moveIds.length > 0) {
        return found.moveIds
          .map((id) => BONUS_BY_ID[id])
          .filter((m): m is StrongBonusExercise => Boolean(m));
      }
    }
    if (movesParam) {
      const parsed = movesParam
        .split(",")
        .map((id) => BONUS_BY_ID[id.trim()])
        .filter((m): m is StrongBonusExercise => Boolean(m));
      if (parsed.length > 0) return parsed;
    }
    return generateBonusCircuit({
      minutes: 10,
      focus: "Mix",
      lowImpact: true,
      savedIds: store.saved,
    });
  }, [sessionMode, routineParam, movesParam, store.routines, store.saved]);

  const steps = useMemo<StudioStep[]>(() => {
    if (sessionMode === "CIRCUIT") {
      return circuitMoves.map((move) => ({ kind: "interval", move }));
    }
    return [
      { kind: "info", title: "Warm-up", items: WARMUP_CHECKLIST, seconds: 210 },
      ...WORKOUT_EXERCISES[sessionMode].map((exerciseId) => ({
        kind: "ex" as const,
        exerciseId,
      })),
      { kind: "info", title: "Cool-down", items: COOLDOWN_CHECKLIST, seconds: 150 },
    ];
  }, [sessionMode, circuitMoves]);

  const [stepIdx, setStepIdx] = useState(0);
  const [currentSet, setCurrentSet] = useState(0);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restLength, setRestLength] = useState(store.profile.defaultRestSec || 60);
  const [infoClock, setInfoClock] = useState(0);
  const [infoRunning, setInfoRunning] = useState(false);

  // Interval state for Bonus Circuit
  const [intervalPhase, setIntervalPhase] = useState<"work" | "rest">("work");
  const [intervalClock, setIntervalClock] = useState(40);
  const [intervalPaused, setIntervalPaused] = useState(true);
  const [completedBonusIds, setCompletedBonusIds] = useState<string[]>([]);

  // Live logged sets/reps/kg
  const [loggedExercises, setLoggedExercises] = useState<
    Record<string, StrongExerciseLogValue>
  >({});
  const [liveRepsInput, setLiveRepsInput] = useState<string>("");
  const [liveKgInput, setLiveKgInput] = useState<string>("");

  // Completion receipt inputs
  const [feel, setFeel] = useState<StrongFeel>("moderate");
  const [habits, setHabits] = useState<StrongHabitsMap>({});
  const [sessionNote, setSessionNote] = useState("");
  const startedAtRef = useRef<number>(Date.now());
  const [elapsedSec, setElapsedSec] = useState(0);

  // Reset state when mode changes
  useEffect(() => {
    startedAtRef.current = Date.now();
    setStepIdx(0);
    setCurrentSet(0);
    setRestRemaining(0);
    setInfoRunning(false);
    setInfoClock(sessionMode === "CIRCUIT" ? 0 : 210);
    setIntervalPhase("work");
    setIntervalClock(40);
    setIntervalPaused(true);
    setCompletedBonusIds([]);
    setLoggedExercises({});
  }, [sessionMode, movesParam, routineParam]);

  // Elapsed session clock
  useEffect(() => {
    const id = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Screen Wake Lock so display stays awake during planks/intervals
  useEffect(() => {
    let sentinel: WakeLockSentinel | null = null;
    if (typeof navigator !== "undefined" && "wakeLock" in navigator) {
      navigator.wakeLock
        .request("screen")
        .then((s) => {
          sentinel = s;
        })
        .catch(() => {});
    }
    return () => {
      sentinel?.release().catch(() => {});
    };
  }, []);

  const activeStep = steps[stepIdx];

  // Pre-fill live reps & kg when arriving at an exercise step
  useEffect(() => {
    if (!activeStep || activeStep.kind !== "ex") return;
    const ex = MAIN_EXERCISES[activeStep.exerciseId];
    const last = getLastExerciseValues(ex.id);
    const existing = loggedExercises[ex.id];
    const defaultReps = existing?.r ?? last?.r ?? (ex.isTimed ? 25 : 12);
    const defaultKg =
      existing?.kg ??
      last?.kg ??
      (ex.defaultKg ? store.profile.dumbbellKg : undefined);
    setLiveRepsInput(String(defaultReps));
    setLiveKgInput(defaultKg !== undefined ? String(defaultKg) : "");
  }, [activeStep, getLastExerciseValues, loggedExercises, store.profile.dumbbellKg]);

  // Rest countdown timer
  useEffect(() => {
    if (restRemaining <= 0) return;
    const id = setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          gymSound.bellGo();
          return 0;
        }
        if (prev <= 4) {
          gymSound.countdownTick();
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restRemaining]);

  // Info (Warm-up / Cool-down) countdown timer
  useEffect(() => {
    if (!infoRunning || infoClock <= 0) return;
    const id = setInterval(() => {
      setInfoClock((prev) => {
        if (prev <= 1) {
          setInfoRunning(false);
          gymSound.bellGo();
          return 0;
        }
        if (prev <= 4) {
          gymSound.countdownTick();
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [infoRunning, infoClock]);

  // Bonus Circuit interval countdown (40s work / 20s rest)
  useEffect(() => {
    if (sessionMode !== "CIRCUIT" || intervalPaused || stepIdx >= steps.length) {
      return;
    }
    const id = setInterval(() => {
      setIntervalClock((prev) => {
        if (prev > 1) {
          if (prev <= 4) gymSound.countdownTick();
          return prev - 1;
        }
        // Transition phase
        const currentMove =
          steps[stepIdx]?.kind === "interval" ? steps[stepIdx].move : null;
        if (intervalPhase === "work") {
          if (currentMove) {
            setCompletedBonusIds((ids) =>
              ids.includes(currentMove.id) ? ids : [...ids, currentMove.id]
            );
          }
          if (stepIdx >= steps.length - 1) {
            gymSound.bellGo();
            setStepIdx(steps.length);
            return 0;
          }
          gymSound.restBell();
          setIntervalPhase("rest");
          return 20;
        } else {
          gymSound.bellGo();
          setIntervalPhase("work");
          setStepIdx((i) => i + 1);
          return 40;
        }
      });
    }, 1000);
    return () => clearInterval(id);
  }, [sessionMode, intervalPaused, intervalPhase, stepIdx, steps]);

  const handleCompleteSet = useCallback(() => {
    if (!activeStep || activeStep.kind !== "ex") return;
    const ex = MAIN_EXERCISES[activeStep.exerciseId];
    const nextSetCount = currentSet + 1;
    const repsVal = Math.max(0, Number(liveRepsInput) || 0);
    const kgVal = liveKgInput !== "" ? Math.max(0, Number(liveKgInput) || 0) : undefined;

    setLoggedExercises((prev) => ({
      ...prev,
      [ex.id]: {
        s: nextSetCount,
        r: repsVal || prev[ex.id]?.r,
        ...(kgVal !== undefined ? { kg: kgVal } : {}),
      },
    }));

    if (nextSetCount >= ex.sets) {
      const nextStep = steps[stepIdx + 1];
      setStepIdx((i) => i + 1);
      setCurrentSet(0);
      if (nextStep && nextStep.kind === "info") {
        setRestRemaining(0);
        setInfoClock(nextStep.seconds);
        setInfoRunning(false);
        gymSound.bellGo();
        return;
      }
    } else {
      setCurrentSet(nextSetCount);
    }

    gymSound.restBell();
    setRestRemaining(restLength);
  }, [activeStep, currentSet, liveRepsInput, liveKgInput, restLength, stepIdx, steps]);

  const jumpToStep = (idx: number) => {
    setRestRemaining(0);
    setInfoRunning(false);
    setCurrentSet(0);
    setStepIdx(idx);
    const target = steps[idx];
    if (target?.kind === "info") {
      setInfoClock(target.seconds);
    } else if (target?.kind === "interval") {
      setIntervalPhase("work");
      setIntervalClock(40);
    }
  };

  const handleSaveFinishedSession = () => {
    const durationSec = Math.max(60, elapsedSec);
    if (sessionMode === "CIRCUIT") {
      const existingToday = store.logs.find((l) => l.date === todayIso);
      const uniqueMoves = Array.from(new Set(completedBonusIds));
      saveLog({
        id: existingToday?.id,
        date: todayIso,
        type: existingToday?.type || "X",
        ex: existingToday?.ex || {},
        plank: existingToday?.plank || 0,
        steps: existingToday?.steps || 0,
        feel,
        note: sessionNote.trim() || existingToday?.note || "",
        h: { ...(existingToday?.h || {}), ...habits },
        bx: Array.from(new Set([...(existingToday?.bx || []), ...uniqueMoves])),
        durationSec,
      });
    } else {
      const plankSec = loggedExercises.plank?.r || 0;
      saveLog({
        date: todayIso,
        type: sessionMode,
        ex: loggedExercises,
        plank: plankSec,
        steps: 0,
        feel,
        note: sessionNote.trim(),
        h: habits,
        bx: [],
        durationSec,
      });
    }
    router.push("/strong/log");
  };

  const handleOpenInLogbookEditor = () => {
    setPendingSessionDraft({
      date: todayIso,
      type: sessionMode === "CIRCUIT" ? "X" : sessionMode,
      ex: loggedExercises,
      plank: loggedExercises.plank?.r || 0,
      feel,
      note: sessionNote.trim(),
      h: habits,
      bx: Array.from(new Set(completedBonusIds)),
      durationSec: elapsedSec,
    });
    router.push("/strong/log");
  };

  const isFinished = stepIdx >= steps.length;
  const pct = steps.length > 0 ? Math.min(100, Math.round((stepIdx / steps.length) * 100)) : 100;

  return (
    <div className="strong-wrap">
      <div className="strong-page-head">
        <div>
          <h1>
            {sessionMode === "CIRCUIT"
              ? "Bonus Interval Studio"
              : `Live Studio · ${SESSION_TYPES[sessionMode].name}`}
          </h1>
          <p className="strong-lead">
            {sessionMode === "CIRCUIT"
              ? `${circuitMoves.length} moves · 40 seconds work / 20 seconds rest. Audio cues mark every transition.`
              : `${SESSION_TYPES[sessionMode].subtitle} — guided warm-up, set-by-set tracking, automatic rest timer, and cool-down.`}
          </p>
        </div>

        <div className="strong-actions">
          <button
            type="button"
            className="strong-pill-btn"
            aria-pressed={sessionMode === "A"}
            onClick={() => router.replace("/strong/session?mode=A")}
          >
            Workout A
          </button>
          <button
            type="button"
            className="strong-pill-btn"
            aria-pressed={sessionMode === "B"}
            onClick={() => router.replace("/strong/session?mode=B")}
          >
            Workout B
          </button>
          <button
            type="button"
            className="strong-pill-btn"
            aria-pressed={sessionMode === "CIRCUIT"}
            onClick={() => router.replace("/strong/session?mode=circuit")}
          >
            10m Circuit
          </button>
          <span className="strong-chip">
            <Timer size={13} strokeWidth={2} />
            <span>Elapsed {formatClock(elapsedSec)}</span>
          </span>
        </div>
      </div>

      <div className="strong-studio-grid">
        {/* Main Guided Stage */}
        <section className="strong-stage-card">
          <div className="strong-progress-rail">
            <div className="strong-progress-fill" style={{ width: `${pct}%` }} />
          </div>

          {isFinished ? (
            <div className="strong-stage-body">
              <h2 className="strong-card-h2" style={{ fontSize: 30 }}>
                {sessionMode === "CIRCUIT" ? "Circuit Complete" : "Session Complete"}
              </h2>
              <p className="strong-section-sub">
                Finished in {Math.max(1, Math.round(elapsedSec / 60))} minutes.
                Save your numbers straight into the Logbook while the session is
                fresh.
              </p>

              <div className="strong-stat-row" style={{ marginBottom: 18 }}>
                <div className="strong-stat-box">
                  <b>
                    {sessionMode === "CIRCUIT"
                      ? completedBonusIds.length
                      : Object.values(loggedExercises).reduce(
                          (acc, v) => acc + (v.s || 0),
                          0
                        )}
                  </b>
                  <span>{sessionMode === "CIRCUIT" ? "Intervals done" : "Sets completed"}</span>
                </div>
                <div className="strong-stat-box">
                  <b>{formatClock(elapsedSec)}</b>
                  <span>Total time</span>
                </div>
                <div className="strong-stat-box">
                  <b>
                    {Object.entries(loggedExercises).reduce(
                      (acc, [k, v]) =>
                        k === "plank" || k === "march"
                          ? acc
                          : acc + (v.s || 0) * (v.r || 0),
                      0
                    )}
                  </b>
                  <span>Total reps</span>
                </div>
                <div className="strong-stat-box">
                  <b>{loggedExercises.plank?.r ? `${loggedExercises.plank.r}s` : "—"}</b>
                  <span>Plank hold</span>
                </div>
              </div>

              <div className="strong-label">
                <span>How hard did it feel?</span>
                <div className="strong-seg-group">
                  {(["easy", "moderate", "hard"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={feel === f}
                      onClick={() => setFeel(f)}
                    >
                      {f.charAt(0).toUpperCase() + f.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="strong-label">
                <span>Daily habits hit today</span>
                <div className="strong-habit-grid">
                  {DAILY_HABITS.map((h) => (
                    <button
                      key={h.key}
                      type="button"
                      className="strong-toggle-btn"
                      aria-pressed={Boolean(habits[h.key])}
                      onClick={() =>
                        setHabits((prev) => ({
                          ...prev,
                          [h.key]: prev[h.key] ? undefined : 1,
                        }))
                      }
                    >
                      {habits[h.key] ? <Check size={14} strokeWidth={2.5} /> : null}
                      <span>{h.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <label className="strong-label">
                <span>Session notes or joint feedback (optional)</span>
                <textarea
                  className="strong-textarea"
                  placeholder="e.g. Goblet squats felt steady; added 2 reps per set"
                  value={sessionNote}
                  onChange={(e) => setSessionNote(e.target.value)}
                />
              </label>

              <div className="strong-actions" style={{ marginTop: 18 }}>
                <button
                  type="button"
                  className="strong-btn primary"
                  onClick={handleSaveFinishedSession}
                >
                  <Check size={16} strokeWidth={2.4} />
                  <span>Commit to Logbook</span>
                </button>
                <button
                  type="button"
                  className="strong-btn"
                  onClick={handleOpenInLogbookEditor}
                >
                  <span>Fine-tune in Logbook form</span>
                </button>
              </div>
            </div>
          ) : activeStep?.kind === "info" ? (
            <div className="strong-stage-body">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <h2 className="strong-card-h2" style={{ fontSize: 28 }}>
                  {activeStep.title}
                </h2>
                <span className="strong-chip">
                  Step {stepIdx + 1} of {steps.length}
                </span>
              </div>

              <ul className="strong-check-list">
                {activeStep.items.map((item) => (
                  <li key={item}>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className={`strong-big-clock ${infoRunning ? "" : "is-rest"}`}>
                {formatClock(infoClock || activeStep.seconds)}
              </div>

              <div className="strong-actions">
                <button
                  type="button"
                  className="strong-btn"
                  onClick={() => {
                    if (!infoRunning && infoClock <= 0) {
                      setInfoClock(activeStep.seconds);
                    }
                    setInfoRunning((r) => !r);
                  }}
                >
                  {infoRunning ? (
                    <>
                      <Pause size={15} strokeWidth={2.2} />
                      <span>Pause timer</span>
                    </>
                  ) : (
                    <>
                      <Play size={15} strokeWidth={2.2} />
                      <span>Start {activeStep.title.toLowerCase()} timer</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="strong-btn primary"
                  onClick={() => jumpToStep(stepIdx + 1)}
                >
                  <span>
                    {stepIdx === 0 ? "Begin Strength Sets" : "Finish Session"}
                  </span>
                  <ChevronRight size={16} strokeWidth={2.2} />
                </button>
              </div>
            </div>
          ) : activeStep?.kind === "interval" ? (
            <>
              <ExerciseLoopMedia
                photoPrefix={
                  intervalPhase === "rest" && steps[stepIdx + 1]?.kind === "interval"
                    ? (steps[stepIdx + 1] as { kind: "interval"; move: StrongBonusExercise }).move
                        .photoPrefix
                    : activeStep.move.photoPrefix
                }
                name={activeStep.move.name}
                eager
                aspectClass="aspect-wide"
              />
              <div className="strong-stage-body">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <h2 className="strong-card-h2" style={{ fontSize: 28 }}>
                    {intervalPhase === "rest"
                      ? `Rest · Next up: ${
                          steps[stepIdx + 1]?.kind === "interval"
                            ? (
                                steps[stepIdx + 1] as {
                                  kind: "interval";
                                  move: StrongBonusExercise;
                                }
                              ).move.name
                            : "Done"
                        }`
                      : activeStep.move.name}
                  </h2>
                  <span className="strong-chip">
                    Move {stepIdx + 1} of {steps.length}
                  </span>
                </div>

                {intervalPhase === "work" ? (
                  <p className="strong-section-sub">{activeStep.move.howTo}</p>
                ) : null}

                <div
                  className={`strong-big-clock ${
                    intervalPhase === "rest" ? "is-rest" : ""
                  }`}
                >
                  {intervalClock}s
                </div>

                <div className="strong-actions">
                  <button
                    type="button"
                    className="strong-btn primary"
                    onClick={() => {
                      if (intervalPaused) gymSound.bellGo();
                      setIntervalPaused((p) => !p);
                    }}
                  >
                    {intervalPaused ? (
                      <>
                        <Play size={15} strokeWidth={2.2} />
                        <span>{stepIdx === 0 && intervalClock === 40 ? "Start Circuit" : "Resume"}</span>
                      </>
                    ) : (
                      <>
                        <Pause size={15} strokeWidth={2.2} />
                        <span>Pause</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="strong-btn"
                    onClick={() => {
                      if (intervalPhase === "work") {
                        setCompletedBonusIds((ids) =>
                          ids.includes(activeStep.move.id)
                            ? ids
                            : [...ids, activeStep.move.id]
                        );
                      }
                      setIntervalPhase("work");
                      setIntervalClock(40);
                      setStepIdx((i) => i + 1);
                    }}
                  >
                    <SkipForward size={15} strokeWidth={2} />
                    <span>Skip interval</span>
                  </button>
                </div>
              </div>
            </>
          ) : activeStep?.kind === "ex" ? (
            (() => {
              const ex = MAIN_EXERCISES[activeStep.exerciseId];
              const isResting = restRemaining > 0;
              return (
                <>
                  <ExerciseLoopMedia
                    photoPrefix={ex.photoPrefix}
                    name={ex.name}
                    singleFrame={ex.singleFrame}
                    isSvg={ex.isSvg}
                    eager
                    allowInspector={!ex.isSvg && !ex.singleFrame}
                  />
                  <div className="strong-stage-body">
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                      <h2 className="strong-card-h2" style={{ fontSize: 28 }}>
                        {ex.name}
                      </h2>
                      <div className="strong-rx">{ex.rx}</div>
                    </div>

                    <div className="strong-set-pills">
                      {Array.from({ length: ex.sets }, (_, j) => {
                        const done = j < currentSet;
                        const current = j === currentSet && !isResting;
                        return (
                          <span
                            key={j}
                            className={`strong-set-pill ${done ? "is-done" : ""} ${
                              current ? "is-current" : ""
                            }`}
                          >
                            {done ? <Check size={12} strokeWidth={2.5} /> : null}
                            <span>Set {j + 1}</span>
                          </span>
                        );
                      })}
                    </div>

                    {isResting ? (
                      <div style={{ padding: "8px 0" }}>
                        <div className="strong-big-clock is-rest">
                          {formatClock(restRemaining)}
                        </div>
                        <p className="strong-section-sub" style={{ marginBottom: 14 }}>
                          Breathe steadily. Up next: Set {currentSet + 1} of{" "}
                          {ex.sets} ({ex.name}).
                        </p>
                        <div className="strong-actions">
                          {[45, 60, 75].map((sec) => (
                            <button
                              key={sec}
                              type="button"
                              className="strong-pill-btn"
                              aria-pressed={restLength === sec}
                              onClick={() => {
                                setRestLength(sec);
                                setRestRemaining(sec);
                              }}
                            >
                              {sec} s
                            </button>
                          ))}
                          <button
                            type="button"
                            className="strong-btn sm"
                            onClick={() => setRestRemaining((r) => r + 15)}
                          >
                            +15 s
                          </button>
                          <button
                            type="button"
                            className="strong-btn primary sm"
                            onClick={() => setRestRemaining(0)}
                          >
                            <SkipForward size={14} strokeWidth={2} />
                            <span>Skip rest</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="strong-cues" style={{ fontSize: 15, color: "var(--ink)" }}>
                          {ex.cues}
                        </p>

                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: ex.isTimed
                              ? "minmax(0, 1fr)"
                              : "repeat(2, minmax(0, 180px))",
                            gap: 12,
                            marginTop: 14,
                            marginBottom: 16,
                          }}
                        >
                          <label className="strong-label" style={{ marginTop: 0 }}>
                            <span>{ex.isTimed ? "Seconds held" : "Reps per set"}</span>
                            <input
                              type="number"
                              min="0"
                              max="300"
                              inputMode="numeric"
                              className="strong-input"
                              value={liveRepsInput}
                              onChange={(e) => setLiveRepsInput(e.target.value)}
                            />
                          </label>
                          {!ex.isTimed ? (
                            <label className="strong-label" style={{ marginTop: 0 }}>
                              <span>Load (kg)</span>
                              <input
                                type="number"
                                min="0"
                                max="120"
                                step="0.5"
                                inputMode="decimal"
                                className="strong-input"
                                placeholder="Bodyweight"
                                value={liveKgInput}
                                onChange={(e) => setLiveKgInput(e.target.value)}
                              />
                            </label>
                          ) : null}
                        </div>

                        <div className="strong-actions">
                          <button
                            type="button"
                            className="strong-btn primary"
                            onClick={handleCompleteSet}
                          >
                            <Check size={16} strokeWidth={2.4} />
                            <span>Complete Set {currentSet + 1}</span>
                          </button>
                          <button
                            type="button"
                            className="strong-btn"
                            onClick={() => jumpToStep(stepIdx + 1)}
                          >
                            <span>Next exercise</span>
                            <ChevronRight size={15} strokeWidth={2} />
                          </button>
                          <a
                            href={youtubeSearchUrl(ex.youtubeQuery)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="strong-btn sm"
                          >
                            <span>Form video</span>
                            <ExternalLink size={13} strokeWidth={2} />
                          </a>
                        </div>
                      </>
                    )}
                  </div>
                </>
              );
            })()
          ) : null}
        </section>

        {/* Right Rail: Interactive Session Queue */}
        <aside className="strong-panel">
          <div className="strong-section-head" style={{ marginBottom: 6 }}>
            <h2 className="strong-card-h2">Session Queue</h2>
            <button
              type="button"
              className="strong-btn sm"
              onClick={() => jumpToStep(0)}
              title="Restart from step 1"
            >
              <RotateCcw size={13} strokeWidth={2} />
              <span>Restart</span>
            </button>
          </div>
          <p className="strong-section-sub">
            Click any movement in the sequence to jump straight to it.
          </p>

          <ul className="strong-queue-list">
            {steps.map((s, idx) => {
              const isCurrent = idx === stepIdx;
              const isDone = idx < stepIdx;
              const label =
                s.kind === "info"
                  ? s.title
                  : s.kind === "ex"
                    ? MAIN_EXERCISES[s.exerciseId].name
                    : s.move.name;
              const sub =
                s.kind === "info"
                  ? `${Math.round(s.seconds / 60)} min`
                  : s.kind === "ex"
                    ? loggedExercises[s.exerciseId]?.s
                      ? `${loggedExercises[s.exerciseId]?.s}/${
                          MAIN_EXERCISES[s.exerciseId].sets
                        } sets`
                      : MAIN_EXERCISES[s.exerciseId].rx
                    : "40s / 20s";

              return (
                <li key={idx}>
                  <button
                    type="button"
                    className={`strong-queue-item ${
                      isCurrent ? "is-current" : ""
                    } ${isDone ? "is-done" : ""}`}
                    onClick={() => jumpToStep(idx)}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      {isDone ? (
                        <Check size={14} strokeWidth={2.5} />
                      ) : (
                        <span className="strong-circuit-idx">{idx + 1}</span>
                      )}
                      <span>{label}</span>
                    </span>
                    <span
                      style={{
                        fontFamily: "var(--mono)",
                        fontSize: 11.5,
                        opacity: 0.78,
                      }}
                    >
                      {sub}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {sessionMode === "CIRCUIT" ? (
            <div style={{ marginTop: 16 }}>
              <Link href="/strong/bonus" className="strong-btn sm" style={{ width: "100%" }}>
                Customize circuit in Bonus Lab
              </Link>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

export default function StrongSessionPage() {
  return (
    <Suspense
      fallback={
        <div className="strong-wrap">
          <div className="strong-skeleton-card" />
        </div>
      }
    >
      <SessionStudioInner />
    </Suspense>
  );
}
