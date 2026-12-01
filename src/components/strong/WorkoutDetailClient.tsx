"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Play,
  Trophy,
} from "lucide-react";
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
  youtubeSearchUrl,
} from "@/lib/strong/data";

export function WorkoutDetailClient({ id }: { id: string }) {
  const { store, todayIso } = useStrong();
  const key = id.toLowerCase();
  const weekNo = computeCurrentWeek(store.start, todayIso);
  const pbs = computePersonalBests(store.logs);
  const pbMap = Object.fromEntries(pbs.map((p) => [p.exerciseId, p]));

  if (key === "warmup" || key === "cooldown") {
    const isWarm = key === "warmup";
    const moves = SUPPORT_MOVES.filter((m) => m.phase === key);
    const list = isWarm ? WARMUP_CHECKLIST : COOLDOWN_CHECKLIST;

    return (
      <div className="strong-wrap">
        <div className="strong-page-head">
          <div>
            <h1>{isWarm ? "Warm-Up Protocol (3–4 Minutes)" : "Cool-Down Routine (2–3 Minutes)"}</h1>
            <p className="strong-lead">
              {isWarm
                ? "Prepare joints and movement patterns smoothly without fatiguing yourself before strength sets."
                : "Walk slowly for 60 seconds, then hold mild, pain-free stretches for 15–20 seconds per side."}
            </p>
          </div>
          <div className="strong-actions">
            <Link href="/strong/workouts" className="strong-btn sm">
              <ArrowLeft size={14} strokeWidth={2} />
              <span>All workouts</span>
            </Link>
            <Link href="/strong/session?mode=A" className="strong-btn primary sm">
              <Play size={14} strokeWidth={2.2} />
              <span>Launch Guided Session</span>
            </Link>
          </div>
        </div>

        <section className="strong-panel" style={{ marginBottom: 24 }}>
          <h2 className="strong-card-h2">Step-by-Step Sequence</h2>
          <ul className="strong-check-list">
            {list.map((step, i) => (
              <li key={step}>
                <span className="strong-circuit-idx">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="strong-card-grid">
          {moves.map((m, idx) => (
            <article key={m.id} className="strong-ex-card">
              <span className="strong-ex-num">{idx + 1}</span>
              <ExerciseLoopMedia
                photoPrefix={m.photoPrefix}
                name={m.name}
                allowInspector
              />
              <div className="strong-ex-body">
                <h3>
                  <Link href={`/strong/exercises/${m.slug}`}>{m.name}</Link>
                </h3>
                <div className="strong-rx">{m.rx}</div>
                <p className="strong-cues">{m.cues}</p>
                <p className="strong-why">
                  <b>Why it helps:</b> {m.benefit}
                </p>
                <div className="strong-card-foot">
                  <Link
                    href={`/strong/exercises/${m.slug}`}
                    className="strong-btn sm"
                  >
                    <span>Deep dive</span>
                    <ArrowRight size={13} strokeWidth={2} />
                  </Link>
                  <a
                    href={youtubeSearchUrl(m.youtubeQuery)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="strong-btn sm"
                  >
                    <span>Video demos</span>
                    <ExternalLink size={13} strokeWidth={2} />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  const workoutCode: "A" | "B" = key === "b" ? "B" : "A";
  const isA = workoutCode === "A";
  const exerciseIds = WORKOUT_EXERCISES[workoutCode];

  return (
    <div className="strong-wrap">
      <div className="strong-page-head">
        <div>
          <h1>
            Workout {workoutCode}:{" "}
            {isA ? "Full-Body Strength" : "Strength & Conditioning"}
          </h1>
          <p className="strong-lead">
            {isA
              ? "Monday & Thursday. Start with 2 sets per exercise at 10–15 controlled reps, stopping with 2–3 good reps still in the tank. In Weeks 3–4+, add a third set to the first three exercises if recovering well."
              : "Tuesday & Friday. Smooth, controlled reps. Finish both sides on single-leg moves before resting. Start reverse lunges with bodyweight until balance is rock solid."}
          </p>
        </div>
        <div className="strong-actions">
          <Link href="/strong/workouts" className="strong-btn sm">
            <ArrowLeft size={14} strokeWidth={2} />
            <span>Workouts hub</span>
          </Link>
          <Link
            href={`/strong/workouts/${isA ? "b" : "a"}`}
            className="strong-btn sm"
          >
            <span>Switch to Workout {isA ? "B" : "A"}</span>
          </Link>
          <Link
            href={`/strong/session?mode=${workoutCode}`}
            className={`strong-btn ${isA ? "primary" : "cobalt"}`}
          >
            <Play size={15} strokeWidth={2.2} />
            <span>Start Workout {workoutCode}</span>
          </Link>
        </div>
      </div>

      {weekNo >= 3 ? (
        <div className="strong-callout" style={{ marginBottom: 24, marginTop: 0 }}>
          <b>Week {weekNo} Progression Active:</b> If your session stays within
          25–28 minutes and recovery feels strong, consider a 3rd working set on{" "}
          {isA
            ? "Goblet squat, Dumbbell floor press, and Bent-over row"
            : "Reverse lunge"}
          .
        </div>
      ) : null}

      <div className="strong-card-grid">
        {exerciseIds.map((exId, idx) => {
          const ex = MAIN_EXERCISES[exId];
          const pb = pbMap[exId];
          return (
            <article key={ex.id} className="strong-ex-card">
              <span className="strong-ex-num">
                {ex.optional ? "+" : idx + 1}
              </span>
              <ExerciseLoopMedia
                photoPrefix={ex.photoPrefix}
                name={ex.name}
                singleFrame={ex.singleFrame}
                isSvg={ex.isSvg}
                eager={idx < 2}
                allowInspector={!ex.isSvg && !ex.singleFrame}
              />
              <div className="strong-ex-body">
                <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                  <h3>
                    <Link href={`/strong/exercises/${ex.slug}`}>{ex.name}</Link>
                  </h3>
                  {ex.optional ? (
                    <span className="strong-chip">Optional</span>
                  ) : null}
                </div>

                <div className="strong-rx">{ex.rx}</div>

                <div className="strong-chip-row">
                  {ex.focus.map((f) => (
                    <span key={f} className="strong-chip">
                      {f}
                    </span>
                  ))}
                  {pb && pb.bestRepsOrSec > 0 ? (
                    <span className="strong-chip">
                      <Trophy size={11} strokeWidth={2.2} />
                      <span>
                        PR: {pb.bestRepsOrSec}
                        {ex.isTimed ? " s" : " reps"}
                        {pb.heaviestKg ? ` @ ${pb.heaviestKg} kg` : ""}
                      </span>
                    </span>
                  ) : null}
                </div>

                <p className="strong-why">
                  <b>Why it&apos;s worth it:</b> {ex.benefit}
                </p>

                <p className="strong-cues">
                  <b style={{ color: "var(--ink)" }}>Form cues:</b> {ex.cues}
                </p>

                <div className="strong-easy-box">
                  {ex.easierImg ? (
                    <img
                      src={`/strong/img/${ex.easierImg}.jpg`}
                      alt="Easier variation"
                      loading="lazy"
                    />
                  ) : null}
                  <span>
                    <b>Make it easier:</b> {ex.easier}
                  </span>
                </div>

                {ex.photoNote ? (
                  <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "var(--strong-ink-soft)" }}>
                    <b>Photo note:</b> {ex.photoNote}
                  </p>
                ) : null}

                <div className="strong-card-foot">
                  <Link
                    href={`/strong/exercises/${ex.slug}`}
                    className="strong-btn sm"
                  >
                    <span>Form & history</span>
                    <ArrowRight size={13} strokeWidth={2} />
                  </Link>
                  <a
                    href={youtubeSearchUrl(ex.youtubeQuery)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="strong-btn sm"
                  >
                    <span>Video demos</span>
                    <ExternalLink size={13} strokeWidth={2} />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
