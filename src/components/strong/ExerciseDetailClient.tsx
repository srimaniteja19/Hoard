"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { useStrong } from "@/components/strong/StrongProvider";
import { ExerciseLoopMedia } from "@/components/strong/ExerciseMedia";
import {
  ALL_UNIFIED_EXERCISES,
  getExerciseBySlugOrId,
  LEVEL_LABELS,
  youtubeSearchUrl,
} from "@/lib/strong/data";
import { computeLiftSeries, formatShortDate } from "@/lib/strong/analytics";
import { gymSound } from "@/lib/strong/timerSound";

export function ExerciseDetailClient({ slug }: { slug: string }) {
  const { store, toggleSavedMove } = useStrong();
  const item = getExerciseBySlugOrId(slug);

  const [practiceSec, setPracticeSec] = useState(30);
  const [clock, setClock] = useState(30);
  const [running, setRunning] = useState(false);
  const [practiceSets, setPracticeSets] = useState(0);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setClock((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setPracticeSets((s) => s + 1);
          gymSound.bellGo();
          return practiceSec;
        }
        if (prev <= 4) {
          gymSound.countdownTick();
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running, practiceSec]);

  const idx = ALL_UNIFIED_EXERCISES.findIndex((x) => x.slug === item?.slug);
  const prevItem = idx > 0 ? ALL_UNIFIED_EXERCISES[idx - 1] : null;
  const nextItem =
    idx >= 0 && idx < ALL_UNIFIED_EXERCISES.length - 1
      ? ALL_UNIFIED_EXERCISES[idx + 1]
      : null;

  const liftHistory = useMemo(() => {
    if (!item) return [];
    if (item.kind === "main") {
      return computeLiftSeries(store.logs, item.id);
    }
    if (item.kind === "bonus") {
      return store.logs
        .filter((l) => l.bx?.includes(item.id))
        .sort((a, b) => (a.date < b.date ? -1 : 1))
        .map((l) => ({
          date: l.date,
          sets: 1,
          reps: 1,
          kg: 0,
          volume: 1,
        }));
    }
    return [];
  }, [item, store.logs]);

  if (!item) {
    return null;
  }

  const isSaved = item.kind === "bonus" && store.saved.includes(item.id);
  const maxChartVal = Math.max(
    10,
    ...liftHistory.map((p) => (item.kind === "main" && item.isTimed ? p.reps : p.volume))
  );

  return (
    <div className="strong-wrap">
      <div className="strong-page-head">
        <div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <h1>{item.name}</h1>
            <span className="strong-chip">
              {item.kind === "main"
                ? `Workout ${item.workout}`
                : item.kind === "bonus"
                  ? `Bonus · ${item.category}`
                  : item.phase === "warmup"
                    ? "Warm-Up"
                    : "Cool-Down"}
            </span>
            {item.kind === "bonus" ? (
              <span className={`strong-ex-level lv-${item.level}`} style={{ position: "static" }}>
                {LEVEL_LABELS[item.level]}
              </span>
            ) : null}
          </div>
          <p className="strong-lead">{item.benefit}</p>
        </div>

        <div className="strong-actions">
          <Link href="/strong/exercises" className="strong-btn sm">
            <ArrowLeft size={14} strokeWidth={2} />
            <span>Encyclopedia</span>
          </Link>
          {item.kind === "main" ? (
            <Link
              href={`/strong/session?mode=${item.workout}`}
              className="strong-btn primary sm"
            >
              <Play size={14} strokeWidth={2.2} />
              <span>Start Workout {item.workout}</span>
            </Link>
          ) : null}
          {item.kind === "bonus" ? (
            <button
              type="button"
              className={`strong-btn sm ${isSaved ? "secondary" : ""}`}
              aria-pressed={isSaved}
              onClick={() => toggleSavedMove(item.id)}
            >
              <Bookmark size={14} strokeWidth={2} />
              <span>{isSaved ? "Saved in shortlist" : "Save to shortlist"}</span>
            </button>
          ) : null}
          <a
            href={youtubeSearchUrl(item.youtubeQuery)}
            target="_blank"
            rel="noopener noreferrer"
            className="strong-btn sm"
          >
            <span>YouTube form demos</span>
            <ExternalLink size={14} strokeWidth={2} />
          </a>
        </div>
      </div>

      <div className="strong-deck-grid">
        <div style={{ display: "grid", gap: 22 }}>
          <section className="strong-panel" style={{ padding: 0, overflow: "hidden" }}>
            <ExerciseLoopMedia
              photoPrefix={item.photoPrefix}
              name={item.name}
              singleFrame={item.kind === "main" ? item.singleFrame : false}
              isSvg={item.kind === "main" ? item.isSvg : false}
              eager
              allowInspector={
                !(item.kind === "main" && (item.isSvg || item.singleFrame))
              }
            />
            <div style={{ padding: "18px 22px 22px" }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div className="strong-rx">{item.rx}</div>
                </div>
                <div className="strong-chip-row">
                  {item.kind === "main"
                    ? item.focus.map((f) => (
                        <span key={f} className="strong-chip">
                          {f}
                        </span>
                      ))
                    : item.kind === "bonus"
                      ? (
                          <span className="strong-chip">{item.equipment}</span>
                        )
                      : null}
                </div>
              </div>

              <h2 className="strong-card-h2" style={{ marginTop: 18 }}>
                Coaching Cues
              </h2>
              <p className="strong-section-sub" style={{ fontSize: 15.5, color: "var(--ink)" }}>
                {item.kind === "bonus" ? item.howTo : item.cues}
              </p>

              {item.kind === "main" ? (
                <div className="strong-easy-box" style={{ marginTop: 16 }}>
                  {item.easierImg ? (
                    <img
                      src={`/strong/img/${item.easierImg}.jpg`}
                      alt="Easier variation"
                    />
                  ) : null}
                  <span>
                    <b>Make it easier:</b> {item.easier}
                  </span>
                </div>
              ) : null}

              {item.kind === "main" && item.photoNote ? (
                <div className="strong-callout">
                  <b>About the demonstration photo:</b> {item.photoNote}
                </div>
              ) : null}
            </div>
          </section>
        </div>

        {/* Right Rail: Practice Timer + Lift History */}
        <div style={{ display: "grid", gap: 22 }}>
          <section className="strong-panel">
            <div className="strong-section-head" style={{ marginBottom: 6 }}>
              <h2 className="strong-card-h2">Quick Practice Timer</h2>
              <span className="strong-chip">
                {practiceSets} {practiceSets === 1 ? "set" : "sets"} done
              </span>
            </div>
            <p className="strong-section-sub">
              Time a hold, a 40-second bonus interval, or a 60-second rest
              between practice sets right here.
            </p>

            <div className="strong-big-clock" style={{ fontSize: "clamp(42px, 6vw, 64px)" }}>
              {Math.floor(clock / 60)}:{String(clock % 60).padStart(2, "0")}
            </div>

            <div className="strong-actions">
              <button
                type="button"
                className="strong-btn primary sm"
                onClick={() => setRunning((r) => !r)}
              >
                {running ? (
                  <>
                    <Pause size={14} strokeWidth={2.2} />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play size={14} strokeWidth={2.2} />
                    <span>Start timer</span>
                  </>
                )}
              </button>
              <button
                type="button"
                className="strong-btn sm"
                onClick={() => {
                  setRunning(false);
                  setClock(practiceSec);
                }}
              >
                <RotateCcw size={14} strokeWidth={2} />
                <span>Reset</span>
              </button>
              <button
                type="button"
                className="strong-btn sm"
                onClick={() => setPracticeSets((s) => s + 1)}
              >
                <span>+1 Set</span>
              </button>
            </div>

            <div className="strong-actions" style={{ marginTop: 10 }}>
              {[20, 30, 40, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className="strong-pill-btn"
                  aria-pressed={practiceSec === sec}
                  onClick={() => {
                    setRunning(false);
                    setPracticeSec(sec);
                    setClock(sec);
                  }}
                >
                  {sec} s
                </button>
              ))}
            </div>
          </section>

          <section className="strong-panel">
            <div className="strong-section-head" style={{ marginBottom: 6 }}>
              <h2 className="strong-card-h2">Your Logged History</h2>
              <Link href="/strong/log" className="strong-btn sm">
                <span>Logbook</span>
                <ArrowRight size={13} strokeWidth={2} />
              </Link>
            </div>

            {liftHistory.length === 0 ? (
              <p className="strong-section-sub">
                No logged entries for {item.name} yet. Finish a guided workout
                or record a session in your Logbook to see progression here.
              </p>
            ) : (
              <>
                {item.kind === "main" ? (
                  <svg
                    viewBox="0 0 420 160"
                    className="strong-svg-chart"
                    style={{ height: 165 }}
                    role="img"
                    aria-label={`Progression chart for ${item.name}`}
                  >
                    {[0.25, 0.5, 0.75, 1].map((frac) => {
                      const y = 135 - frac * 110;
                      return (
                        <line
                          key={frac}
                          x1={28}
                          x2={404}
                          y1={y}
                          y2={y}
                          stroke="currentColor"
                          opacity="0.12"
                        />
                      );
                    })}
                    <polyline
                      fill="none"
                      stroke="var(--strong-a)"
                      strokeWidth="3"
                      strokeLinejoin="round"
                      points={liftHistory
                        .map((pt, i) => {
                          const x =
                            liftHistory.length < 2
                              ? 216
                              : 34 + (i * 364) / (liftHistory.length - 1);
                          const val = item.isTimed ? pt.reps : pt.volume;
                          const y = 135 - (val / (maxChartVal * 1.12)) * 110;
                          return `${x},${y}`;
                        })
                        .join(" ")}
                    />
                    {liftHistory.map((pt, i) => {
                      const x =
                        liftHistory.length < 2
                          ? 216
                          : 34 + (i * 364) / (liftHistory.length - 1);
                      const val = item.isTimed ? pt.reps : pt.volume;
                      const y = 135 - (val / (maxChartVal * 1.12)) * 110;
                      return (
                        <circle
                          key={pt.date + i}
                          cx={x}
                          cy={y}
                          r="4.5"
                          fill="var(--strong-gold)"
                          stroke="#181512"
                          strokeWidth="1.5"
                        >
                          <title>
                            {pt.date}: {pt.sets}×{pt.reps}
                            {pt.kg ? ` @ ${pt.kg}kg` : ""}
                          </title>
                        </circle>
                      );
                    })}
                  </svg>
                ) : null}

                <table className="strong-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th className="num">Logged</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...liftHistory]
                      .reverse()
                      .slice(0, 8)
                      .map((pt, i) => (
                        <tr key={pt.date + i}>
                          <td>{formatShortDate(pt.date)}</td>
                          <td className="num">
                            {item.kind === "bonus"
                              ? "Completed"
                              : item.kind === "main" && item.isTimed
                                ? `${pt.sets} × ${pt.reps} s`
                                : `${pt.sets} × ${pt.reps}${
                                    pt.kg ? ` @ ${pt.kg} kg` : ""
                                  }`}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </>
            )}
          </section>
        </div>
      </div>

      {/* Prev / Next Navigation Footer */}
      <div
        className="strong-section"
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          paddingTop: 18,
          borderTop: "1px solid var(--strong-line-strong)",
        }}
      >
        {prevItem ? (
          <Link href={`/strong/exercises/${prevItem.slug}`} className="strong-btn sm">
            <ArrowLeft size={14} strokeWidth={2} />
            <span>{prevItem.name}</span>
          </Link>
        ) : (
          <span />
        )}
        {nextItem ? (
          <Link href={`/strong/exercises/${nextItem.slug}`} className="strong-btn sm">
            <span>{nextItem.name}</span>
            <ArrowRight size={14} strokeWidth={2} />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
