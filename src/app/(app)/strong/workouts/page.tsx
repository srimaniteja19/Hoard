"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Dumbbell, Flame, Play, Wind } from "lucide-react";
import { useStrong } from "@/components/strong/StrongProvider";
import { ExerciseLoopMedia } from "@/components/strong/ExerciseMedia";
import {
  computeCurrentWeek,
  computePersonalBests,
} from "@/lib/strong/analytics";
import {
  COOLDOWN_CHECKLIST,
  MAIN_EXERCISES,
  SUPPORT_MOVES,
  WARMUP_CHECKLIST,
  WORKOUT_EXERCISES,
} from "@/lib/strong/data";

export default function StrongWorkoutsHubPage() {
  const { store, todayIso } = useStrong();
  const weekNo = computeCurrentWeek(store.start, todayIso);
  const pbs = computePersonalBests(store.logs);
  const pbMap = Object.fromEntries(pbs.map((p) => [p.exerciseId, p]));

  return (
    <div className="strong-wrap">
      <div className="strong-page-head">
        <div>
          <h1>Workouts & Session Sheets</h1>
          <p className="strong-lead">
            Two alternating full-body strength sessions bookended by a 3-minute
            warm-up and a 2-minute cool-down. Currently in Week {weekNo} of 8.
          </p>
        </div>
        <div className="strong-actions">
          <Link href="/strong/session?mode=A" className="strong-btn primary">
            <Play size={15} strokeWidth={2.2} />
            <span>Start Workout A</span>
          </Link>
          <Link href="/strong/session?mode=B" className="strong-btn cobalt">
            <Play size={15} strokeWidth={2.2} />
            <span>Start Workout B</span>
          </Link>
        </div>
      </div>

      <div className="strong-deck-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))" }}>
        {(["A", "B"] as const).map((w) => {
          const isA = w === "A";
          const ids = WORKOUT_EXERCISES[w];
          const heroMove = MAIN_EXERCISES[ids[0]];
          return (
            <article
              key={w}
              className="strong-panel"
              style={{
                borderColor: `color-mix(in srgb, ${isA ? "var(--strong-a)" : "var(--strong-b)"} 55%, var(--strong-line-strong))`,
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <div className="strong-section-head" style={{ marginBottom: 0 }}>
                <h2 className="strong-card-h2">
                  Workout {w}:{" "}
                  {isA ? "Full-Body Strength" : "Strength & Conditioning"}
                </h2>
                <span className="strong-chip">
                  {isA ? "Mon & Thu" : "Tue & Fri"}
                </span>
              </div>

              <div style={{ borderRadius: 8, overflow: "hidden", border: "1px solid var(--strong-line-strong)" }}>
                <ExerciseLoopMedia
                  photoPrefix={heroMove.photoPrefix}
                  name={heroMove.name}
                  aspectClass="aspect-wide"
                />
              </div>

              <p className="strong-section-sub" style={{ marginTop: 0 }}>
                {isA
                  ? "Core compound squat, floor press, bent-over row, Romanian deadlift, and forearm plank. Aim for 10–15 controlled reps stopping with 2–3 clean reps in reserve."
                  : "Unilateral balance, overhead press, arm control, kettlebell floor pull, dead bug, and optional zero-impact marching cardio finisher."}
              </p>

              <table className="strong-table">
                <thead>
                  <tr>
                    <th>Movement</th>
                    <th>Prescription</th>
                    <th className="num">Your Best</th>
                  </tr>
                </thead>
                <tbody>
                  {ids.map((id, idx) => {
                    const ex = MAIN_EXERCISES[id];
                    const pb = pbMap[id];
                    const thirdSetNote =
                      weekNo >= 3 && ((isA && idx < 3) || (!isA && idx === 0));
                    return (
                      <tr key={id}>
                        <td>
                          <Link href={`/strong/exercises/${ex.slug}`}>
                            {ex.name}
                          </Link>
                          {ex.optional ? (
                            <span className="strong-chip" style={{ marginLeft: 6 }}>
                              Optional
                            </span>
                          ) : null}
                        </td>
                        <td style={{ fontFamily: "var(--mono)", fontSize: 12.5 }}>
                          {ex.rx}
                          {thirdSetNote ? " (+1 set opt)" : ""}
                        </td>
                        <td className="num">
                          {pb && pb.bestRepsOrSec > 0
                            ? `${pb.bestRepsOrSec}${ex.isTimed ? " s" : " reps"}${
                                pb.heaviestKg ? ` · ${pb.heaviestKg}kg` : ""
                              }`
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="strong-card-foot">
                <Link
                  href={`/strong/workouts/${w.toLowerCase()}`}
                  className="strong-btn"
                >
                  <Dumbbell size={15} strokeWidth={2} />
                  <span>Full Workout {w} sheet</span>
                  <ArrowRight size={14} strokeWidth={2} />
                </Link>
                <Link
                  href={`/strong/session?mode=${w}`}
                  className={`strong-btn ${isA ? "primary" : "cobalt"}`}
                >
                  <Play size={15} strokeWidth={2.2} />
                  <span>Guided session</span>
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {/* Warm-up & Cool-down Cards */}
      <section className="strong-section">
        <div className="strong-deck-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))" }}>
          <article className="strong-panel" style={{ borderColor: "color-mix(in srgb, var(--strong-w) 55%, var(--strong-line-strong))" }}>
            <div className="strong-section-head" style={{ marginBottom: 8 }}>
              <h2 className="strong-card-h2">Warm-Up Protocol (3–4 min)</h2>
              <Flame size={18} strokeWidth={2} />
            </div>
            <p className="strong-section-sub">
              Raise joint temperature and rehearse squat and hinge patterns
              without tiring yourself out before working sets.
            </p>
            <ul className="strong-check-list">
              {WARMUP_CHECKLIST.map((item) => (
                <li key={item}>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="strong-actions" style={{ marginTop: 14 }}>
              <Link href="/strong/workouts/warmup" className="strong-btn sm">
                <span>View warm-up demos ({SUPPORT_MOVES.filter((m) => m.phase === "warmup").length} photo loops)</span>
                <ArrowRight size={14} strokeWidth={2} />
              </Link>
            </div>
          </article>

          <article className="strong-panel" style={{ borderColor: "color-mix(in srgb, var(--strong-b) 55%, var(--strong-line-strong))" }}>
            <div className="strong-section-head" style={{ marginBottom: 8 }}>
              <h2 className="strong-card-h2">Cool-Down Stretches (2–3 min)</h2>
              <Wind size={18} strokeWidth={2} />
            </div>
            <p className="strong-section-sub">
              Bring your heart rate down smoothly, then hold gentle 15–20 second
              stretches for calves, quads, chest, and hamstrings.
            </p>
            <ul className="strong-check-list">
              {COOLDOWN_CHECKLIST.map((item) => (
                <li key={item}>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="strong-actions" style={{ marginTop: 14 }}>
              <Link href="/strong/workouts/cooldown" className="strong-btn sm">
                <span>View cool-down demos ({SUPPORT_MOVES.filter((m) => m.phase === "cooldown").length} photo loops)</span>
                <ArrowRight size={14} strokeWidth={2} />
              </Link>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
