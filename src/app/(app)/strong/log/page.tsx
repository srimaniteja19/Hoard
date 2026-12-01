"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  Edit3,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { useStrong } from "@/components/strong/StrongProvider";
import { BadgeMedalIcon } from "@/components/strong/ExerciseMedia";
import {
  addDays,
  computeCurrentWeek,
  computeLiftSeries,
  computePersonalBests,
  computePlankSeries,
  dayOfWeekMondayFirst,
  formatShortDate,
  mondayOf,
  parseIsoDate,
  STRONG_BADGES,
  toIsoDate,
} from "@/lib/strong/analytics";
import {
  BONUS_BY_ID,
  BONUS_EXERCISES,
  DAILY_HABITS,
  DAY_NAMES,
  MAIN_EXERCISES,
  SESSION_TYPES,
  WEEKLY_PLAN,
  WORKOUT_EXERCISES,
} from "@/lib/strong/data";
import type {
  StrongExerciseLogValue,
  StrongFeel,
  StrongHabitsMap,
  StrongLogEntry,
  StrongSessionType,
} from "@/lib/strong/types";

function PlankAndLiftChart({
  logs,
}: {
  logs: StrongLogEntry[];
}) {
  const [chartTarget, setChartTarget] = useState<string>("plank");
  const plankPoints = useMemo(() => computePlankSeries(logs), [logs]);
  const liftPoints = useMemo(
    () => (chartTarget === "plank" ? [] : computeLiftSeries(logs, chartTarget)),
    [logs, chartTarget]
  );

  const W = 520;
  const H = 200;
  const L = 38;
  const R = 16;
  const T = 16;
  const B = 28;

  if (chartTarget === "plank") {
    const maxVal = Math.max(35, ...plankPoints.map((p) => p.seconds)) * 1.15;
    const xOf = (i: number) =>
      L +
      (plankPoints.length < 2
        ? (W - L - R) / 2
        : (i * (W - L - R)) / (plankPoints.length - 1));
    const yOf = (v: number) => T + (H - T - B) * (1 - v / maxVal);

    return (
      <div>
        <div className="strong-section-head" style={{ marginTop: 20, marginBottom: 6 }}>
          <h3 style={{ margin: 0, fontFamily: "var(--display)", fontSize: 19 }}>
            Progression Curve
          </h3>
          <select
            className="strong-select"
            style={{ width: "auto", minWidth: 190, minHeight: 34, fontSize: 13 }}
            aria-label="Select exercise trend"
            value={chartTarget}
            onChange={(e) => setChartTarget(e.target.value)}
          >
            <option value="plank">Forearm plank hold (seconds)</option>
            {[...WORKOUT_EXERCISES.A, ...WORKOUT_EXERCISES.B]
              .filter((k) => k !== "plank" && k !== "march")
              .map((k) => (
                <option key={k} value={k}>
                  {MAIN_EXERCISES[k].name} (volume / reps)
                </option>
              ))}
          </select>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="strong-svg-chart"
          role="img"
          aria-label="Plank hold over time chart"
        >
          {[0, 15, 30, 45, 60, 90, 120]
            .filter((v) => v < maxVal)
            .map((v) => (
              <g key={v}>
                <line
                  x1={L}
                  x2={W - R}
                  y1={yOf(v)}
                  y2={yOf(v)}
                  stroke="currentColor"
                  opacity="0.14"
                />
                <text
                  x={L - 6}
                  y={yOf(v) + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  opacity="0.72"
                  fontFamily="var(--mono)"
                >
                  {v}s
                </text>
              </g>
            ))}

          <rect
            x={L}
            y={yOf(30)}
            width={W - L - R}
            height={Math.max(4, yOf(15) - yOf(30))}
            fill="var(--strong-gold)"
            opacity="0.22"
          />
          <text
            x={W - R - 4}
            y={yOf(30) + 13}
            textAnchor="end"
            fontSize="10.5"
            fontWeight="700"
            fill="currentColor"
            fontFamily="var(--mono)"
          >
            plan target: 15–30 s
          </text>

          {plankPoints.length === 0 ? (
            <text
              x={W / 2}
              y={H / 2}
              textAnchor="middle"
              fontSize="13"
              fill="currentColor"
              opacity="0.65"
            >
              Log a plank hold to plot your endurance trend
            </text>
          ) : (
            <>
              <polyline
                fill="none"
                stroke="var(--strong-a)"
                strokeWidth="3.5"
                strokeLinejoin="round"
                points={plankPoints
                  .map((p, i) => `${xOf(i)},${yOf(p.seconds)}`)
                  .join(" ")}
              />
              {plankPoints.map((p, i) => (
                <circle
                  key={p.date}
                  cx={xOf(i)}
                  cy={yOf(p.seconds)}
                  r="5"
                  fill="var(--strong-gold)"
                  stroke="#181512"
                  strokeWidth="1.8"
                >
                  <title>
                    {p.date}: {p.seconds} s
                  </title>
                </circle>
              ))}
              <text
                x={L}
                y={H - 6}
                fontSize="11"
                fill="currentColor"
                opacity="0.7"
                fontFamily="var(--mono)"
              >
                {formatShortDate(plankPoints[0].date)}
              </text>
              {plankPoints.length > 1 ? (
                <text
                  x={W - R}
                  y={H - 6}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  opacity="0.7"
                  fontFamily="var(--mono)"
                >
                  {formatShortDate(plankPoints[plankPoints.length - 1].date)}
                </text>
              ) : null}
            </>
          )}
        </svg>
      </div>
    );
  }

  const maxLiftVal = Math.max(10, ...liftPoints.map((p) => p.volume)) * 1.15;
  const xOf = (i: number) =>
    L +
    (liftPoints.length < 2
      ? (W - L - R) / 2
      : (i * (W - L - R)) / (liftPoints.length - 1));
  const yOf = (v: number) => T + (H - T - B) * (1 - v / maxLiftVal);

  return (
    <div>
      <div className="strong-section-head" style={{ marginTop: 20, marginBottom: 6 }}>
        <h3 style={{ margin: 0, fontFamily: "var(--display)", fontSize: 19 }}>
          Progression Curve
        </h3>
        <select
          className="strong-select"
          style={{ width: "auto", minWidth: 190, minHeight: 34, fontSize: 13 }}
          aria-label="Select exercise trend"
          value={chartTarget}
          onChange={(e) => setChartTarget(e.target.value)}
        >
          <option value="plank">Forearm plank hold (seconds)</option>
          {[...WORKOUT_EXERCISES.A, ...WORKOUT_EXERCISES.B]
            .filter((k) => k !== "plank" && k !== "march")
            .map((k) => (
              <option key={k} value={k}>
                {MAIN_EXERCISES[k].name} (volume / reps)
              </option>
            ))}
        </select>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="strong-svg-chart"
        role="img"
        aria-label={`${MAIN_EXERCISES[chartTarget]?.name || chartTarget} trend chart`}
      >
        {[0.25, 0.5, 0.75, 1].map((frac) => {
          const val = Math.round(maxLiftVal * frac);
          return (
            <g key={frac}>
              <line
                x1={L}
                x2={W - R}
                y1={yOf(val)}
                y2={yOf(val)}
                stroke="currentColor"
                opacity="0.14"
              />
              <text
                x={L - 6}
                y={yOf(val) + 4}
                textAnchor="end"
                fontSize="11"
                fill="currentColor"
                opacity="0.72"
                fontFamily="var(--mono)"
              >
                {val}
              </text>
            </g>
          );
        })}

        {liftPoints.length === 0 ? (
          <text
            x={W / 2}
            y={H / 2}
            textAnchor="middle"
            fontSize="13"
            fill="currentColor"
            opacity="0.65"
          >
            No sets logged for {MAIN_EXERCISES[chartTarget]?.name} yet
          </text>
        ) : (
          <>
            <polyline
              fill="none"
              stroke="var(--strong-b)"
              strokeWidth="3.5"
              strokeLinejoin="round"
              points={liftPoints
                .map((p, i) => `${xOf(i)},${yOf(p.volume)}`)
                .join(" ")}
            />
            {liftPoints.map((p, i) => (
              <circle
                key={p.date + i}
                cx={xOf(i)}
                cy={yOf(p.volume)}
                r="5"
                fill="var(--strong-gold)"
                stroke="#181512"
                strokeWidth="1.8"
              >
                <title>
                  {p.date}: {p.sets}×{p.reps}
                  {p.kg ? ` @ ${p.kg}kg` : ""}
                </title>
              </circle>
            ))}
            <text
              x={L}
              y={H - 6}
              fontSize="11"
              fill="currentColor"
              opacity="0.7"
              fontFamily="var(--mono)"
            >
              {formatShortDate(liftPoints[0].date)}
            </text>
            {liftPoints.length > 1 ? (
              <text
                x={W - R}
                y={H - 6}
                textAnchor="end"
                fontSize="11"
                fill="currentColor"
                opacity="0.7"
                fontFamily="var(--mono)"
              >
                {formatShortDate(liftPoints[liftPoints.length - 1].date)}
              </text>
            ) : null}
          </>
        )}
      </svg>
    </div>
  );
}

function LogbookInner() {
  const searchParams = useSearchParams();
  const {
    store,
    stats,
    todayIso,
    saveLog,
    deleteLog,
    setStartDate,
    importBackupJson,
    exportBackupJson,
    showToast,
    pendingSessionDraft,
    setPendingSessionDraft,
  } = useStrong();

  const formRef = useRef<HTMLDivElement | null>(null);
  const weekNo = computeCurrentWeek(store.start, todayIso);
  const m0 = mondayOf(parseIsoDate(store.start));

  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [fDate, setFDate] = useState<string>(todayIso);
  const [fType, setFType] = useState<StrongSessionType>(() => {
    const dow = dayOfWeekMondayFirst(parseIsoDate(todayIso));
    return WEEKLY_PLAN[dow] || "A";
  });
  const [fEx, setFEx] = useState<Record<string, StrongExerciseLogValue>>({});
  const [fPlank, setFPlank] = useState<string>("");
  const [fSteps, setFSteps] = useState<string>("");
  const [fHabits, setFHabits] = useState<StrongHabitsMap>({});
  const [fBonus, setFBonus] = useState<string[]>([]);
  const [fFeel, setFFeel] = useState<StrongFeel>("moderate");
  const [fNote, setFNote] = useState<string>("");
  const [historyFilter, setHistoryFilter] = useState<string>("all");
  const [backupBox, setBackupBox] = useState<string>("");

  const populateForm = useCallback(
    (
      dateIso: string,
      sessionType: StrongSessionType,
      existing?: Partial<StrongLogEntry>
    ) => {
      setEditId(existing?.id);
      setFDate(dateIso);
      setFType(sessionType);
      setFEx(existing?.ex ? { ...existing.ex } : {});
      setFPlank(existing?.plank ? String(existing.plank) : "");
      setFSteps(existing?.steps ? String(existing.steps) : "");
      setFHabits(existing?.h ? { ...existing.h } : {});
      setFBonus(existing?.bx ? [...existing.bx] : []);
      setFFeel(existing?.feel || "moderate");
      setFNote(existing?.note || "");
    },
    []
  );

  // Hydrate from URL ?date= or pendingSessionDraft
  useEffect(() => {
    if (pendingSessionDraft) {
      const d = pendingSessionDraft.date || todayIso;
      const t = pendingSessionDraft.type || "A";
      populateForm(d, t, pendingSessionDraft);
      setPendingSessionDraft(null);
      return;
    }
    const qDate = searchParams.get("date");
    if (qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate)) {
      const existing = store.logs.find((l) => l.date === qDate);
      const dow = dayOfWeekMondayFirst(parseIsoDate(qDate));
      populateForm(qDate, existing?.type || WEEKLY_PLAN[dow] || "A", existing);
    }
  }, [searchParams, pendingSessionDraft, setPendingSessionDraft, populateForm, store.logs, todayIso]);

  const handleSelectCell = (dateIso: string, defaultPlan: StrongSessionType) => {
    const existing = store.logs.find((l) => l.date === dateIso);
    populateForm(dateIso, existing?.type || defaultPlan, existing);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleStepsChange = (val: string) => {
    setFSteps(val);
    if (Number(val) >= 7000 && !fHabits.st) {
      setFHabits((prev) => ({ ...prev, st: 1 }));
    }
  };

  const updateExerciseField = (
    exKey: string,
    field: "s" | "r" | "kg",
    raw: string
  ) => {
    setFEx((prev) => {
      const cur = { ...(prev[exKey] || {}) };
      if (raw === "") {
        delete cur[field];
      } else {
        cur[field] = Number(raw);
      }
      return { ...prev, [exKey]: cur };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEx: Record<string, StrongExerciseLogValue> = {};
    for (const [k, v] of Object.entries(fEx)) {
      if (v && (v.s || v.r || v.kg)) {
        cleanedEx[k] = v;
      }
    }
    const plankSec =
      Number(fPlank) || (cleanedEx.plank?.r ? Number(cleanedEx.plank.r) : 0);

    saveLog({
      id: editId,
      date: fDate || todayIso,
      type: fType,
      ex: cleanedEx,
      plank: plankSec,
      steps: Math.max(0, Number(fSteps) || 0),
      feel: fFeel,
      note: fNote.trim().slice(0, 600),
      h: fHabits,
      bx: fBonus,
    });

    const todayDow = dayOfWeekMondayFirst(parseIsoDate(todayIso));
    populateForm(todayIso, WEEKLY_PLAN[todayDow] || "A");
  };

  const handleCopyBackup = async () => {
    const json = exportBackupJson();
    try {
      await navigator.clipboard.writeText(json);
      showToast("Training log JSON copied to clipboard");
    } catch {
      setBackupBox(json);
      showToast("Clipboard blocked — JSON placed in box below");
    }
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hoard-strong-backup-${todayIso}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded Strong JSON backup");
  };

  const pbs = useMemo(() => computePersonalBests(store.logs), [store.logs]);
  const sortedHistory = useMemo(() => {
    return [...store.logs]
      .filter((l) => {
        if (historyFilter === "all") return true;
        if (historyFilter === "strength") return l.type === "A" || l.type === "B";
        return l.type === historyFilter;
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [store.logs, historyFilter]);

  const activeWorkoutExercises =
    fType === "A" || fType === "B" ? WORKOUT_EXERCISES[fType] : [];

  return (
    <div className="strong-wrap">
      <div className="strong-page-head">
        <div>
          <h1>Training Log & Analytics</h1>
          <p className="strong-lead">
            Tap any day in your 56-day matrix to record sets, reps, load, plank
            holds, steps, and recovery habits. Small rep gains or steadier form
            count as real progress.
          </p>
        </div>

        <label className="strong-label" style={{ marginTop: 0, minWidth: 175 }}>
          <span>Plan start date</span>
          <input
            type="date"
            className="strong-input"
            value={store.start}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </label>
      </div>

      <div className="strong-deck-grid">
        {/* Left Column: Calendar Matrix, Charts, Badges, PRs */}
        <div style={{ display: "grid", gap: 24 }}>
          <section className="strong-panel">
            <div className="strong-stat-row" style={{ marginTop: 0, marginBottom: 16 }}>
              <div className="strong-stat-box">
                <b>{stats.strengthLogs.length}</b>
                <span>Strength sessions</span>
              </div>
              <div className="strong-stat-box">
                <b>
                  {stats.weeklyStrengthCounts[weekNo - 1] || 0}/4
                </b>
                <span>This week (Wk {weekNo})</span>
              </div>
              <div className="strong-stat-box">
                <b>{stats.bestPlankSec ? `${stats.bestPlankSec} s` : "—"}</b>
                <span>Best plank</span>
              </div>
              <div className="strong-stat-box">
                <b>{stats.totalRepsLogged.toLocaleString()}</b>
                <span>Total reps logged</span>
              </div>
            </div>

            <div className="strong-cal-grid" role="group" aria-label="8-week training calendar">
              <span />
              {DAY_NAMES.map((d) => (
                <span key={d} className="strong-cal-head">
                  {d}
                </span>
              ))}
              {Array.from({ length: 8 }, (_, w) => (
                <React.Fragment key={w}>
                  <span className="strong-cal-wk">Wk {w + 1}</span>
                  {Array.from({ length: 7 }, (__, d) => {
                    const ds = toIsoDate(addDays(m0, w * 7 + d));
                    const dayLogs = store.logs.filter((l) => l.date === ds);
                    const pCode = dayLogs[0]?.type || WEEKLY_PLAN[d];
                    const info = SESSION_TYPES[pCode];
                    const done = dayLogs.length > 0;
                    const hasBonus = dayLogs.some((l) => l.bx?.length > 0);
                    const isSelected = fDate === ds;

                    return (
                      <button
                        key={ds}
                        type="button"
                        className={`strong-cal-cell ${done ? "is-done" : ""} ${
                          ds === todayIso ? "is-today" : ""
                        } ${ds < todayIso ? "is-past" : ""} ${
                          isSelected ? "is-selected" : ""
                        }`}
                        style={
                          {
                            "--cell-color": info.tokenVar,
                          } as React.CSSProperties
                        }
                        aria-label={`${formatShortDate(ds)}, ${info.name}${
                          done ? ", logged" : ""
                        }`}
                        onClick={() => handleSelectCell(ds, WEEKLY_PLAN[d])}
                      >
                        <span>{info.letter}</span>
                        {hasBonus ? <span className="strong-cal-bx-dot" /> : null}
                        {done ? (
                          <span className="strong-cal-check" aria-hidden="true">
                            <Check size={10} strokeWidth={3} />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>

            <div className="strong-legend">
              <span>
                <i style={{ background: "var(--strong-a)" }} />A Full-body
              </span>
              <span>
                <i style={{ background: "var(--strong-b)" }} />B Conditioning
              </span>
              <span>
                <i style={{ background: "var(--strong-w)" }} />W Walk + mobility
              </span>
              <span>
                <i style={{ background: "var(--strong-x)" }} />+ Active day
              </span>
              <span>
                <i style={{ background: "var(--strong-r)" }} />R Rest
              </span>
              <span>
                <i style={{ background: "var(--strong-gold)" }} />Bonus moves done
              </span>
            </div>

            <h3 style={{ margin: "22px 0 8px", fontFamily: "var(--display)", fontSize: 19 }}>
              Strength Sessions per Week
            </h3>
            <div className="strong-bars">
              {stats.weeklyStrengthCounts.map((count, w) => (
                <div key={w} className="strong-bar-row">
                  <span>Wk {w + 1}</span>
                  <span className="strong-bar-track">
                    <div
                      className={`strong-bar-fill ${count >= 4 ? "is-full" : ""}`}
                      style={{ width: `${Math.min(100, (count / 4) * 100)}%` }}
                    />
                  </span>
                  <span style={{ textAlign: "right" }}>{count}/4</span>
                </div>
              ))}
            </div>

            <PlankAndLiftChart logs={store.logs} />
          </section>

          <section className="strong-panel">
            <div className="strong-section-head" style={{ marginBottom: 4 }}>
              <h2 className="strong-card-h2">Achievements & Personal Bests</h2>
              <span className="strong-chip">
                {STRONG_BADGES.filter((b) => b.check(stats)).length}/
                {STRONG_BADGES.length} unlocked
              </span>
            </div>

            <div className="strong-badge-grid">
              {STRONG_BADGES.map((badge) => {
                const unlocked = badge.check(stats);
                return (
                  <div
                    key={badge.id}
                    className={`strong-badge-card ${
                      unlocked ? "is-unlocked" : ""
                    }`}
                  >
                    <BadgeMedalIcon unlocked={unlocked} />
                    <div>
                      <b style={{ display: "block", fontSize: 13.5 }}>
                        {badge.name}
                      </b>
                      <span>{badge.description}</span>
                      <div
                        style={{
                          fontFamily: "var(--mono)",
                          fontSize: 11,
                          marginTop: 2,
                          opacity: 0.78,
                        }}
                      >
                        {badge.progress(stats)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <h3 style={{ margin: "24px 0 6px", fontFamily: "var(--display)", fontSize: 19 }}>
              Personal Bests by Movement
            </h3>
            <div style={{ overflowX: "auto" }}>
              <table className="strong-table">
                <thead>
                  <tr>
                    <th>Exercise</th>
                    <th className="num">Best reps/s</th>
                    <th className="num">Heaviest</th>
                    <th className="num">Peak Volume</th>
                    <th className="num">Logged</th>
                  </tr>
                </thead>
                <tbody>
                  {pbs.map((row) => (
                    <tr key={row.exerciseId}>
                      <td>
                        <Link
                          href={`/strong/exercises/${
                            MAIN_EXERCISES[row.exerciseId].slug
                          }`}
                        >
                          {row.name}
                        </Link>
                      </td>
                      <td className="num">
                        {row.bestRepsOrSec
                          ? `${row.bestRepsOrSec}${row.isTimed ? " s" : ""}`
                          : "—"}
                      </td>
                      <td className="num">
                        {row.heaviestKg ? `${row.heaviestKg} kg` : "—"}
                      </td>
                      <td className="num">
                        {row.bestVolumeKg ? `${row.bestVolumeKg} kg` : "—"}
                      </td>
                      <td className="num">{row.sessionsLogged}×</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right Column: Log Form + History + Backup */}
        <div ref={formRef} style={{ display: "grid", gap: 24 }}>
          <section className="strong-panel">
            <div className="strong-section-head" style={{ marginBottom: 4 }}>
              <h2 className="strong-card-h2">
                {editId ? `Edit ${formatShortDate(fDate)}` : `Log ${formatShortDate(fDate)}`}
              </h2>
              {editId ? (
                <span className="strong-chip">Editing entry</span>
              ) : null}
            </div>

            <form onSubmit={handleSubmit}>
              <div className="strong-field-grid">
                <label className="strong-label">
                  <span>Date</span>
                  <input
                    type="date"
                    className="strong-input"
                    required
                    value={fDate}
                    onChange={(e) => setFDate(e.target.value)}
                  />
                </label>

                <label className="strong-label">
                  <span>Session type</span>
                  <select
                    className="strong-select"
                    value={fType}
                    onChange={(e) => setFType(e.target.value as StrongSessionType)}
                  >
                    <option value="A">Workout A: Full-body strength</option>
                    <option value="B">Workout B: Strength & conditioning</option>
                    <option value="W">Walk + mobility</option>
                    <option value="X">Active day: walk, cycling, other</option>
                    <option value="R">Rest day</option>
                  </select>
                </label>
              </div>

              {activeWorkoutExercises.length > 0 ? (
                <div className="strong-ex-log-table">
                  <div className="strong-ex-log-row is-head">
                    <span>Exercise</span>
                    <span>Sets</span>
                    <span>Reps/s</span>
                    <span>kg</span>
                  </div>
                  {activeWorkoutExercises.map((k) => {
                    const ex = MAIN_EXERCISES[k];
                    const v = fEx[k] || {};
                    return (
                      <div key={k} className="strong-ex-log-row">
                        <span style={{ fontWeight: 600 }}>{ex.name}</span>
                        <input
                          type="number"
                          min="0"
                          max="10"
                          inputMode="numeric"
                          className="strong-input"
                          style={{ padding: "6px 8px", minHeight: 36 }}
                          placeholder={String(ex.sets)}
                          aria-label={`${ex.name} sets`}
                          value={v.s ?? ""}
                          onChange={(e) => updateExerciseField(k, "s", e.target.value)}
                        />
                        <input
                          type="number"
                          min="0"
                          max="300"
                          inputMode="numeric"
                          className="strong-input"
                          style={{ padding: "6px 8px", minHeight: 36 }}
                          placeholder={ex.isTimed ? "25" : "12"}
                          aria-label={`${ex.name} reps or seconds`}
                          value={v.r ?? ""}
                          onChange={(e) => updateExerciseField(k, "r", e.target.value)}
                        />
                        <input
                          type="number"
                          min="0"
                          max="120"
                          step="0.5"
                          inputMode="decimal"
                          className="strong-input"
                          style={{ padding: "6px 8px", minHeight: 36 }}
                          placeholder={
                            ex.defaultKg
                              ? String(store.profile.dumbbellKg)
                              : "—"
                          }
                          aria-label={`${ex.name} load in kg`}
                          value={v.kg ?? ""}
                          onChange={(e) => updateExerciseField(k, "kg", e.target.value)}
                        />
                      </div>
                    );
                  })}
                </div>
              ) : null}

              <div className="strong-field-grid">
                <label className="strong-label">
                  <span>Plank hold (seconds)</span>
                  <input
                    type="number"
                    min="0"
                    max="600"
                    inputMode="numeric"
                    className="strong-input"
                    placeholder="e.g. 30"
                    value={fPlank}
                    onChange={(e) => setFPlank(e.target.value)}
                  />
                </label>

                <label className="strong-label">
                  <span>Steps today (optional)</span>
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    inputMode="numeric"
                    className="strong-input"
                    placeholder="e.g. 7500"
                    value={fSteps}
                    onChange={(e) => handleStepsChange(e.target.value)}
                  />
                </label>
              </div>

              <div className="strong-label">
                <span>Daily recovery habits</span>
                <div className="strong-habit-grid">
                  {DAILY_HABITS.map((h) => {
                    const active = Boolean(fHabits[h.key]);
                    return (
                      <button
                        key={h.key}
                        type="button"
                        className="strong-toggle-btn"
                        aria-pressed={active}
                        onClick={() =>
                          setFHabits((prev) => ({
                            ...prev,
                            [h.key]: prev[h.key] ? undefined : 1,
                          }))
                        }
                      >
                        {active ? <Check size={14} strokeWidth={2.5} /> : null}
                        <span>{h.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="strong-label">
                <span>Bonus moves completed ({fBonus.length})</span>
                <div className="strong-bonus-picker">
                  {BONUS_EXERCISES.map((bx) => {
                    const selected = fBonus.includes(bx.id);
                    return (
                      <button
                        key={bx.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setFBonus((prev) =>
                            prev.includes(bx.id)
                              ? prev.filter((id) => id !== bx.id)
                              : [...prev, bx.id]
                          )
                        }
                      >
                        {bx.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="strong-label">
                <span>How hard did it feel?</span>
                <div className="strong-seg-group">
                  {(["easy", "moderate", "hard"] as const).map((feelOpt) => (
                    <button
                      key={feelOpt}
                      type="button"
                      aria-pressed={fFeel === feelOpt}
                      onClick={() => setFFeel(feelOpt)}
                    >
                      {feelOpt.charAt(0).toUpperCase() + feelOpt.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <label className="strong-label">
                <span>Any discomfort or coaching notes?</span>
                <textarea
                  className="strong-textarea"
                  maxLength={600}
                  placeholder="e.g. Left knee felt tight on reverse lunges; shortened stride"
                  value={fNote}
                  onChange={(e) => setFNote(e.target.value)}
                />
              </label>

              <div className="strong-actions" style={{ marginTop: 16 }}>
                <button type="submit" className="strong-btn primary">
                  <Check size={15} strokeWidth={2.4} />
                  <span>{editId ? "Update entry" : "Save entry"}</span>
                </button>
                <button
                  type="button"
                  className="strong-btn"
                  onClick={() => {
                    const dow = dayOfWeekMondayFirst(parseIsoDate(todayIso));
                    populateForm(todayIso, WEEKLY_PLAN[dow] || "A");
                  }}
                >
                  <RotateCcw size={14} strokeWidth={2} />
                  <span>Reset</span>
                </button>
              </div>
            </form>
          </section>

          <section className="strong-panel">
            <div className="strong-section-head" style={{ marginBottom: 8 }}>
              <h2 className="strong-card-h2">Session History ({sortedHistory.length})</h2>
              <select
                className="strong-select"
                style={{ width: "auto", minWidth: 140, minHeight: 34, fontSize: 13 }}
                aria-label="Filter history"
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value)}
              >
                <option value="all">All entries</option>
                <option value="strength">Strength only</option>
                <option value="A">Workout A</option>
                <option value="B">Workout B</option>
                <option value="W">Walks</option>
                <option value="X">Active days</option>
              </select>
            </div>

            {sortedHistory.length === 0 ? (
              <p className="strong-section-sub">
                No entries yet. Tap today in the 56-day calendar or complete a
                guided workout in the Studio to record your first session.
              </p>
            ) : (
              <ul className="strong-history-list">
                {sortedHistory.map((log) => {
                  const info = SESSION_TYPES[log.type];
                  const exSummary = Object.entries(log.ex || {})
                    .filter(([, e]) => e.s || e.r || e.kg)
                    .map(
                      ([k, e]) =>
                        `${MAIN_EXERCISES[k]?.name || k} ${e.s || "?"}×${
                          e.r || "?"
                        }${e.kg ? ` @ ${e.kg}kg` : ""}`
                    )
                    .join(" · ");
                  const bxNames = (log.bx || [])
                    .map((id) => BONUS_BY_ID[id]?.name)
                    .filter(Boolean)
                    .join(", ");
                  const habitCount = DAILY_HABITS.filter(
                    ({ key }) => log.h && log.h[key]
                  ).length;

                  return (
                    <li key={log.id} className="strong-history-item">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                          <span
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: 3,
                              background: info.tokenVar,
                              display: "inline-block",
                            }}
                          />
                          <b>
                            {formatShortDate(log.date)} · {info.name}
                          </b>
                          <span className="strong-chip">{log.feel}</span>
                          {habitCount > 0 ? (
                            <span className="strong-chip">
                              {habitCount}/4 habits
                            </span>
                          ) : null}
                        </div>
                        <div
                          style={{
                            fontSize: 13,
                            color: "var(--strong-ink-soft)",
                            marginTop: 4,
                          }}
                        >
                          {[
                            exSummary,
                            log.plank ? `plank ${log.plank}s` : "",
                            log.steps
                              ? `${Number(log.steps).toLocaleString()} steps`
                              : "",
                            bxNames ? `bonus: ${bxNames}` : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                        {log.note ? (
                          <div style={{ marginTop: 4, fontSize: 13.5 }}>
                            {log.note}
                          </div>
                        ) : null}
                      </div>

                      <div className="strong-actions" style={{ flexShrink: 0 }}>
                        <button
                          type="button"
                          className="strong-btn sm"
                          aria-label={`Edit entry on ${log.date}`}
                          onClick={() => {
                            populateForm(log.date, log.type, log);
                            formRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "start",
                            });
                          }}
                        >
                          <Edit3 size={13} strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          className="strong-btn sm"
                          aria-label={`Delete entry on ${log.date}`}
                          onClick={() => deleteLog(log.id)}
                        >
                          <Trash2 size={13} strokeWidth={2} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <details style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--strong-line)" }}>
              <summary style={{ fontWeight: 700, cursor: "pointer", padding: "6px 0" }}>
                Back up or restore JSON log (compatible with 8 Weeks Strong)
              </summary>
              <p className="strong-section-sub" style={{ marginTop: 6 }}>
                Export your training log as JSON or paste an existing{" "}
                <code>eightWeeksStrong.v1</code> backup to import it into Hoard.
              </p>
              <div className="strong-actions" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="strong-btn sm"
                  onClick={handleCopyBackup}
                >
                  <Copy size={13} strokeWidth={2} />
                  <span>Copy JSON</span>
                </button>
                <button
                  type="button"
                  className="strong-btn sm"
                  onClick={handleDownloadBackup}
                >
                  <Download size={13} strokeWidth={2} />
                  <span>Download file</span>
                </button>
                <button
                  type="button"
                  className="strong-btn primary sm"
                  onClick={() => {
                    if (importBackupJson(backupBox)) {
                      setBackupBox("");
                    }
                  }}
                >
                  <Upload size={13} strokeWidth={2} />
                  <span>Restore from box</span>
                </button>
              </div>
              <textarea
                className="strong-textarea"
                style={{ marginTop: 10 }}
                placeholder="Paste backup JSON here to restore..."
                value={backupBox}
                onChange={(e) => setBackupBox(e.target.value)}
              />
            </details>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function StrongLogPage() {
  return (
    <Suspense
      fallback={
        <div className="strong-wrap">
          <div className="strong-skeleton-grid">
            <div className="strong-skeleton-card" />
            <div className="strong-skeleton-card" />
          </div>
        </div>
      }
    >
      <LogbookInner />
    </Suspense>
  );
}
