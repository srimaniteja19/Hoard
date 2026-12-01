"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Check,
  Dumbbell,
  Play,
  Settings2,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useStrong } from "@/components/strong/StrongProvider";
import {
  EquipmentIllustration,
  ExerciseLoopMedia,
} from "@/components/strong/ExerciseMedia";
import {
  addDays,
  computeCurrentWeek,
  computeDaysIntoPlan,
  computePhaseIndex,
  dayOfWeekMondayFirst,
  formatShortDate,
  mondayOf,
  parseIsoDate,
  toIsoDate,
} from "@/lib/strong/analytics";
import {
  DAY_NAMES,
  PROGRESSION_PHASES,
  SESSION_TYPES,
  WEEKLY_PLAN,
  WORKOUT_EXERCISES,
  MAIN_EXERCISES,
} from "@/lib/strong/data";

export default function StrongOverviewPage() {
  const { store, stats, todayIso, setStartDate, updateProfile } = useStrong();
  const [editingProfile, setEditingProfile] = useState(false);
  const [weightKg, setWeightKg] = useState(String(store.profile.weightKg));
  const [heightCm, setHeightCm] = useState(String(store.profile.heightCm));
  const [dumbbellKg, setDumbbellKg] = useState(String(store.profile.dumbbellKg));
  const [kettlebellKg, setKettlebellKg] = useState(store.profile.kettlebellKg);
  const [defaultRestSec, setDefaultRestSec] = useState(
    String(store.profile.defaultRestSec)
  );

  const todayDow = dayOfWeekMondayFirst(parseIsoDate(todayIso));
  const todayPlanCode = WEEKLY_PLAN[todayDow] || "A";
  const todaySession = SESSION_TYPES[todayPlanCode];
  const weekNo = computeCurrentWeek(store.start, todayIso);
  const phaseIdx = computePhaseIndex(weekNo);
  const activePhase = PROGRESSION_PHASES[phaseIdx];
  const dayNumber = computeDaysIntoPlan(store.start, todayIso);

  const m0 = mondayOf(parseIsoDate(store.start));
  const currentWeekMonday = addDays(m0, (weekNo - 1) * 7);

  const todayLogs = store.logs.filter((l) => l.date === todayIso);
  const isTodayLogged = todayLogs.length > 0;

  const openProfileEditor = () => {
    setWeightKg(String(store.profile.weightKg));
    setHeightCm(String(store.profile.heightCm));
    setDumbbellKg(String(store.profile.dumbbellKg));
    setKettlebellKg(store.profile.kettlebellKg);
    setDefaultRestSec(String(store.profile.defaultRestSec));
    setEditingProfile((v) => !v);
  };

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      weightKg: Math.max(30, Math.min(250, Number(weightKg) || 74)),
      heightCm: Math.max(100, Math.min(230, Number(heightCm) || 173)),
      dumbbellKg: Math.max(1, Math.min(60, Number(dumbbellKg) || 5)),
      kettlebellKg: kettlebellKg.trim() || "4–6",
      defaultRestSec: Math.max(20, Math.min(180, Number(defaultRestSec) || 60)),
    });
    setEditingProfile(false);
  };

  const previewExercise =
    todayPlanCode === "B" ? MAIN_EXERCISES.lunge : MAIN_EXERCISES.gs;

  return (
    <div className="strong-wrap">
      <div className="strong-page-head">
        <div>
          <h1>8-Week Home Strength Plan</h1>
          <p className="strong-lead">
            Built around two {store.profile.dumbbellKg} kg dumbbells and one{" "}
            {store.profile.kettlebellKg} kg kettlebell. Full-body strength,
            balance, core control, and steady cardio in 25 minutes a session.
          </p>
        </div>
        <div className="strong-actions">
          <button
            type="button"
            className="strong-btn sm"
            onClick={openProfileEditor}
          >
            <Settings2 size={15} strokeWidth={2} />
            <span>Equipment & Profile</span>
          </button>
          <Link href="/strong/log" className="strong-btn sm">
            <Calendar size={15} strokeWidth={2} />
            <span>
              {dayNumber < 1
                ? `Starts ${formatShortDate(store.start)}`
                : `Day ${dayNumber} · Week ${weekNo} of 8`}
            </span>
          </Link>
        </div>
      </div>

      {editingProfile ? (
        <form
          onSubmit={handleProfileSave}
          className="strong-panel"
          style={{ marginBottom: 24 }}
        >
          <div className="strong-section-head" style={{ marginBottom: 8 }}>
            <h2 className="strong-card-h2">Training Kit & Body Baseline</h2>
            <span className="strong-chip">Synced across Strong</span>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 12,
            }}
          >
            <label className="strong-label" style={{ marginTop: 4 }}>
              <span>Plan start date</span>
              <input
                type="date"
                className="strong-input"
                value={store.start}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </label>
            <label className="strong-label" style={{ marginTop: 4 }}>
              <span>Weight (kg)</span>
              <input
                type="number"
                step="0.5"
                className="strong-input"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
              />
            </label>
            <label className="strong-label" style={{ marginTop: 4 }}>
              <span>Height (cm)</span>
              <input
                type="number"
                className="strong-input"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
              />
            </label>
            <label className="strong-label" style={{ marginTop: 4 }}>
              <span>Dumbbell pair (kg each)</span>
              <input
                type="number"
                step="0.5"
                className="strong-input"
                value={dumbbellKg}
                onChange={(e) => setDumbbellKg(e.target.value)}
              />
            </label>
            <label className="strong-label" style={{ marginTop: 4 }}>
              <span>Kettlebell (kg range)</span>
              <input
                type="text"
                className="strong-input"
                value={kettlebellKg}
                onChange={(e) => setKettlebellKg(e.target.value)}
              />
            </label>
            <label className="strong-label" style={{ marginTop: 4 }}>
              <span>Default set rest (s)</span>
              <select
                className="strong-select"
                value={defaultRestSec}
                onChange={(e) => setDefaultRestSec(e.target.value)}
              >
                <option value="45">45 seconds</option>
                <option value="60">60 seconds</option>
                <option value="75">75 seconds</option>
                <option value="90">90 seconds</option>
              </select>
            </label>
          </div>
          <div className="strong-actions" style={{ marginTop: 16 }}>
            <button type="submit" className="strong-btn primary sm">
              Save settings
            </button>
            <button
              type="button"
              className="strong-btn sm"
              onClick={() => setEditingProfile(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {/* First Viewport: Two-Column Command Deck */}
      <div className="strong-deck-grid">
        <div style={{ display: "grid", gap: 22 }}>
          <section
            className="strong-panel strong-mission-card"
            style={
              {
                "--mission-accent": todaySession.tokenVar,
              } as React.CSSProperties
            }
          >
            <div className="strong-mission-top">
              <div className="strong-chip-row">
                <span className="strong-chip">
                  Today · {formatShortDate(todayIso)}
                </span>
                <span className="strong-chip">
                  Phase {phaseIdx + 1}: {activePhase.title}
                </span>
                {isTodayLogged ? (
                  <span className="strong-chip">
                    <Check size={12} strokeWidth={2.5} />
                    <span>Logged today</span>
                  </span>
                ) : null}
              </div>
              <span className="strong-chip">{todaySession.durationLabel}</span>
            </div>

            <div className="strong-mission-body">
              <div>
                <h2 className="strong-card-h2" style={{ fontSize: "clamp(24px, 3vw, 34px)" }}>
                  {todaySession.name}: {todaySession.subtitle}
                </h2>
                <p className="strong-section-sub" style={{ marginTop: 8 }}>
                  {todayPlanCode === "A" || todayPlanCode === "B"
                    ? `${WORKOUT_EXERCISES[todayPlanCode].length} movements (${WORKOUT_EXERCISES[
                        todayPlanCode
                      ]
                        .map((k) => MAIN_EXERCISES[k].name)
                        .join(", ")}). ${activePhase.prescriptionTip}`
                    : todayPlanCode === "W"
                      ? "Brisk or easy walk where you can still speak in full sentences, plus gentle spine and hip mobility."
                      : todayPlanCode === "X"
                        ? "Flexible movement day: a walk, easy cycling, or an optional 10-minute bonus circuit."
                        : "Full recovery day. Adaptation happens while you rest, eat, and sleep."}
                </p>

                <div className="strong-actions" style={{ marginTop: 16 }}>
                  {todayPlanCode === "A" || todayPlanCode === "B" ? (
                    <>
                      <Link
                        href={`/strong/session?mode=${todayPlanCode}`}
                        className="strong-btn primary"
                      >
                        <Play size={16} strokeWidth={2.2} />
                        <span>Start {todaySession.name}</span>
                      </Link>
                      <Link
                        href={`/strong/workouts/${todayPlanCode.toLowerCase()}`}
                        className="strong-btn"
                      >
                        <span>Inspect exercises</span>
                        <ArrowRight size={15} strokeWidth={2} />
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link href="/strong/bonus" className="strong-btn secondary">
                        <Sparkles size={16} strokeWidth={2} />
                        <span>Build a bonus circuit</span>
                      </Link>
                      <Link
                        href={`/strong/log?date=${todayIso}`}
                        className="strong-btn"
                      >
                        <span>Log {todaySession.name.toLowerCase()} day</span>
                        <ArrowRight size={15} strokeWidth={2} />
                      </Link>
                    </>
                  )}
                </div>
              </div>

              <div style={{ borderRadius: 8, overflow: "hidden", border: "1px solid var(--strong-line-strong)" }}>
                <ExerciseLoopMedia
                  photoPrefix={previewExercise.photoPrefix}
                  name={previewExercise.name}
                  eager
                />
              </div>
            </div>

            <div className="strong-stat-row">
              <div className="strong-stat-box">
                <b>{store.profile.weightKg} kg</b>
                <span>Start weight · {store.profile.heightCm} cm</span>
              </div>
              <div className="strong-stat-box">
                <b>4× / wk</b>
                <span>Strength days</span>
              </div>
              <div className="strong-stat-box">
                <b>25 min</b>
                <span>Per session</span>
              </div>
              <div className="strong-stat-box">
                <b>{store.profile.dumbbellKg} kg</b>
                <span>DBs + {store.profile.kettlebellKg} kg KB</span>
              </div>
            </div>
          </section>

          <section className="strong-panel">
            <div className="strong-section-head" style={{ marginBottom: 4 }}>
              <h2 className="strong-card-h2">The Week at a Glance</h2>
              <Link href="/strong/workouts" className="strong-btn sm">
                <span>All workout sheets</span>
                <ArrowRight size={14} strokeWidth={2} />
              </Link>
            </div>
            <p className="strong-section-sub">
              Two strength workouts alternate with walking and recovery, so the
              same muscles get at least a day off between hard sessions.
            </p>

            <div className="strong-week-strip">
              {WEEKLY_PLAN.map((code, idx) => {
                const info = SESSION_TYPES[code];
                const isToday = idx === todayDow;
                const cellDate = toIsoDate(addDays(currentWeekMonday, idx));
                const logged = store.logs.some((l) => l.date === cellDate);
                const targetHref =
                  code === "A" || code === "B"
                    ? `/strong/workouts/${code.toLowerCase()}`
                    : `/strong/log?date=${cellDate}`;

                return (
                  <Link
                    key={DAY_NAMES[idx]}
                    href={targetHref}
                    className={`strong-day-card ${isToday ? "is-today" : ""}`}
                    style={
                      {
                        "--day-color": info.tokenVar,
                      } as React.CSSProperties
                    }
                  >
                    <div className="strong-day-top">
                      <span>{DAY_NAMES[idx]}</span>
                      {isToday ? (
                        <span className="strong-today-tag">Today</span>
                      ) : logged ? (
                        <Check size={12} strokeWidth={2.5} />
                      ) : null}
                    </div>
                    <strong>{info.name}</strong>
                    <small>{info.shortName}</small>
                  </Link>
                );
              })}
            </div>

            <div className="strong-callout">
              This weekly split exceeds the CDC adult guideline of at least 2
              muscle-strengthening days plus 150 minutes of moderate activity
              such as brisk walking.
            </div>
          </section>
        </div>

        {/* Right Rail: Live 56-Day Matrix + Kit + Telemetry */}
        <div style={{ display: "grid", gap: 22 }}>
          <section className="strong-panel">
            <div className="strong-section-head" style={{ marginBottom: 8 }}>
              <h2 className="strong-card-h2">56-Day Logbook Pulse</h2>
              <Link href="/strong/log" className="strong-btn sm">
                <span>Open full logbook</span>
                <ArrowRight size={14} strokeWidth={2} />
              </Link>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 10,
                marginBottom: 14,
              }}
            >
              <div className="strong-stat-box">
                <b>{stats.strengthLogs.length}/32</b>
                <span>Strength sessions logged</span>
              </div>
              <div className="strong-stat-box">
                <b>
                  {stats.weeklyStrengthCounts[weekNo - 1] || 0}/4
                </b>
                <span>This week (Wk {weekNo})</span>
              </div>
              <div className="strong-stat-box">
                <b>{stats.bestPlankSec ? `${stats.bestPlankSec} s` : "—"}</b>
                <span>Best forearm plank</span>
              </div>
              <div className="strong-stat-box">
                <b>
                  {stats.totalVolumeKg > 0
                    ? `${stats.totalVolumeKg.toLocaleString()} kg`
                    : stats.totalRepsLogged.toLocaleString()}
                </b>
                <span>
                  {stats.totalVolumeKg > 0 ? "Volume lifted" : "Total reps"}
                </span>
              </div>
            </div>

            <div className="strong-cal-grid" aria-label="56-day program overview">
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
                    const logsOnDay = store.logs.filter((l) => l.date === ds);
                    const code = logsOnDay[0]?.type || WEEKLY_PLAN[d];
                    const info = SESSION_TYPES[code];
                    const done = logsOnDay.length > 0;
                    const hasBonus = logsOnDay.some((l) => l.bx?.length > 0);
                    return (
                      <Link
                        key={ds}
                        href={`/strong/log?date=${ds}`}
                        className={`strong-cal-cell ${done ? "is-done" : ""} ${
                          ds === todayIso ? "is-today" : ""
                        } ${ds < todayIso ? "is-past" : ""}`}
                        style={
                          {
                            "--cell-color": info.tokenVar,
                            textDecoration: "none",
                          } as React.CSSProperties
                        }
                        title={`${formatShortDate(ds)} · ${info.name}${
                          done ? " (logged)" : ""
                        }`}
                      >
                        <span>{info.letter}</span>
                        {hasBonus ? <span className="strong-cal-bx-dot" /> : null}
                      </Link>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </section>

          <section className="strong-panel">
            <div className="strong-section-head" style={{ marginBottom: 8 }}>
              <h2 className="strong-card-h2">Your Home Iron</h2>
              <Link href="/strong/guide" className="strong-btn sm">
                <TrendingUp size={14} strokeWidth={2} />
                <span>8-week progression</span>
              </Link>
            </div>
            <div style={{ maxWidth: 340, margin: "6px auto 0" }}>
              <EquipmentIllustration
                dumbbellKg={store.profile.dumbbellKg}
                kettlebellKg={store.profile.kettlebellKg}
              />
            </div>
            <p className="strong-section-sub" style={{ marginTop: 8 }}>
              Stop every working set with 2–3 clean reps still in the tank. As{" "}
              {store.profile.dumbbellKg} kg feels lighter on lower-body moves,
              slow the lowering phase to 3 seconds or progress to single-leg
              variations in the Bonus Lab.
            </p>
          </section>
        </div>
      </div>

      {/* Session Blueprint Strip + Route Directory */}
      <section className="strong-section">
        <div className="strong-panel">
          <div className="strong-section-head">
            <div>
              <h2>How Every 25-Minute Session Runs</h2>
              <p className="strong-section-sub">
                Need more rest to keep crisp form? Take it. Finish fewer
                exercises cleanly rather than rushing the clock.
              </p>
            </div>
            <div className="strong-actions">
              <Link href="/strong/workouts/warmup" className="strong-btn sm">
                Warm-up sheet
              </Link>
              <Link href="/strong/workouts/a" className="strong-btn sm">
                <Dumbbell size={14} strokeWidth={2} />
                <span>Workout A</span>
              </Link>
              <Link href="/strong/workouts/b" className="strong-btn sm">
                <Dumbbell size={14} strokeWidth={2} />
                <span>Workout B</span>
              </Link>
              <Link href="/strong/workouts/cooldown" className="strong-btn sm">
                Cool-down stretches
              </Link>
            </div>
          </div>

          <div
            className="strong-timeline-bar"
            role="img"
            aria-label="25 minutes: 3 to 4 minute warm-up, 17 to 19 minutes of strength work, 2 to 3 minute cool-down"
          >
            <div
              className="strong-timeline-seg"
              style={{ flex: 3.5, background: "var(--strong-w)" }}
            >
              <b>3–4 min</b>
              <span>Warm-up · joint prep</span>
            </div>
            <div
              className="strong-timeline-seg"
              style={{ flex: 18, background: "var(--strong-a)" }}
            >
              <b>17–19 min</b>
              <span>Strength sets · rest 45–75 s between sets</span>
            </div>
            <div
              className="strong-timeline-seg"
              style={{ flex: 2.8, background: "var(--strong-b)" }}
            >
              <b>2–3 min</b>
              <span>Cool-down · mild stretches</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
