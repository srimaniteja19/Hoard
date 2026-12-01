"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  ExternalLink,
  Play,
  ShieldCheck,
} from "lucide-react";
import { useStrong } from "@/components/strong/StrongProvider";
import {
  computeCurrentWeek,
  computeDaysIntoPlan,
  computePhaseIndex,
  formatShortDate,
} from "@/lib/strong/analytics";
import {
  ADAPTATION_ROAD,
  PROGRESSION_PHASES,
  RECOVERY_TARGETS,
  RESEARCH_SOURCES,
  SAFETY_CHECKS,
} from "@/lib/strong/data";

export default function StrongGuidePage() {
  const { store, todayIso } = useStrong();
  const [rirReserve, setRirReserve] = useState<number>(3);

  const weekNo = computeCurrentWeek(store.start, todayIso);
  const phaseIdx = computePhaseIndex(weekNo);
  const daysIn = computeDaysIntoPlan(store.start, todayIso);

  const currentRoadIdx = (() => {
    if (daysIn < 1) return -1;
    const found = ADAPTATION_ROAD.findIndex((r) => daysIn <= r.dayThreshold);
    if (found === -1 && daysIn > 365) return ADAPTATION_ROAD.length - 1;
    return found;
  })();

  const heightMeters = (store.profile.heightCm || 173) / 100;
  const bmi =
    Math.round(((store.profile.weightKg || 74) / (heightMeters * heightMeters)) * 10) /
    10;
  const proteinLow = Math.round((store.profile.weightKg || 74) * 1.2);
  const proteinHigh = Math.round((store.profile.weightKg || 74) * 1.6);

  const repsDone = 15 - rirReserve;

  return (
    <div className="strong-wrap">
      <div className="strong-page-head">
        <div>
          <h1>Progression, Roadmap & Recovery</h1>
          <p className="strong-lead">
            Improve how you move first, then slowly add volume. Never add reps,
            extra sets, and a slower tempo all in the same week.
          </p>
        </div>
        <div className="strong-actions">
          <span className="strong-chip">
            {daysIn < 1
              ? `Starts ${formatShortDate(store.start)}`
              : `Day ${daysIn} · Week ${weekNo} of 8`}
          </span>
          <Link href="/strong/session?mode=A" className="strong-btn primary sm">
            <Play size={14} strokeWidth={2.2} />
            <span>Train now</span>
          </Link>
        </div>
      </div>

      {/* 8-Week Progression Phases */}
      <section>
        <div className="strong-section-head">
          <h2>8-Week Progression Blocks</h2>
          <span className="strong-chip">
            Active: Weeks {PROGRESSION_PHASES[phaseIdx].weeks}
          </span>
        </div>

        <div className="strong-phase-grid">
          {PROGRESSION_PHASES.map((phase, idx) => {
            const active = idx === phaseIdx;
            return (
              <article
                key={phase.weeks}
                className={`strong-phase-card ${active ? "is-active" : ""}`}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <div className="strong-phase-wks">Wks {phase.weeks}</div>
                  {active ? (
                    <span className="strong-today-tag">You are here</span>
                  ) : null}
                </div>
                <h3 style={{ margin: "10px 0 6px", fontFamily: "var(--display)", fontSize: 20 }}>
                  {phase.title}
                </h3>
                <p className="strong-section-sub" style={{ marginTop: 0 }}>
                  {phase.summary}
                </p>
                <p
                  style={{
                    marginTop: 10,
                    fontSize: 12.5,
                    color: "var(--strong-ink-soft)",
                  }}
                >
                  {phase.prescriptionTip}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Interactive RIR + Equipment & Safety */}
      <section className="strong-section">
        <div className="strong-deck-grid">
          <div className="strong-panel">
            <div className="strong-section-head" style={{ marginBottom: 4 }}>
              <h2 className="strong-card-h2">How Hard Should a Set Feel?</h2>
              <span className="strong-chip">
                {repsDone} done · {rirReserve} in reserve
              </span>
            </div>
            <p className="strong-section-sub">
              Moderate effort: when a set ends, you should feel you could still
              complete about 2–3 clean reps. Drag the reserve slider to see how
              effort maps to progress.
            </p>

            <div
              className="strong-rir-strip"
              role="img"
              aria-label={`${repsDone} reps done, ${rirReserve} left in reserve`}
            >
              {Array.from({ length: 15 }, (_, i) => (
                <span
                  key={i}
                  className={`strong-rir-cell ${
                    i < repsDone ? "is-done" : "is-reserve"
                  }`}
                />
              ))}
            </div>

            <label className="strong-label" style={{ marginTop: 14 }}>
              <span>Adjust Reps in Reserve (RIR): {rirReserve} RIR</span>
              <input
                type="range"
                min="0"
                max="8"
                value={rirReserve}
                onChange={(e) => setRirReserve(Number(e.target.value))}
              />
            </label>

            <div className="strong-callout">
              {rirReserve >= 2 && rirReserve <= 3 ? (
                <span>
                  <b>Target Sweet Spot ({rirReserve} RIR):</b> Crisp form, strong
                  stimulus, and fast recovery between strength days.
                </span>
              ) : rirReserve < 2 ? (
                <span>
                  <b>Too Close to Failure ({rirReserve} RIR):</b> Form breaks
                  down more easily and recovery takes longer. Stop 1–2 reps
                  sooner.
                </span>
              ) : (
                <span>
                  <b>Warm-Up / Light Effort ({rirReserve} RIR):</b> If working
                  sets feel this easy, add reps, slow the lowering phase to 3
                  seconds, or choose a single-leg variation.
                </span>
              )}
            </div>

            <h3 style={{ margin: "20px 0 6px", fontFamily: "var(--display)", fontSize: 19 }}>
              What Your Equipment Can and Can&apos;t Do
            </h3>
            <p className="strong-section-sub">
              {store.profile.dumbbellKg} kg dumbbells and a{" "}
              {store.profile.kettlebellKg} kg kettlebell are ideal for mastering
              technique and upper-body muscular endurance. As lower-body lifts
              grow stronger, use single-leg variations, 3-second lowering, and
              bottom pauses rather than rushing—never use unstable furniture or
              improvised weights.
            </p>
          </div>

          <div className="strong-panel">
            <h2 className="strong-card-h2">Safety Checklist</h2>
            <p className="strong-section-sub">
              Non-negotiable rules before and during every 25-minute home
              workout.
            </p>
            <ul className="strong-check-list">
              {SAFETY_CHECKS.map((item) => (
                <li key={item.text}>
                  {item.kind === "do" ? (
                    <ShieldCheck
                      size={18}
                      strokeWidth={2}
                      style={{ color: "var(--strong-w)", flexShrink: 0, marginTop: 2 }}
                    />
                  ) : (
                    <AlertTriangle
                      size={18}
                      strokeWidth={2}
                      style={{ color: "var(--strong-a)", flexShrink: 0, marginTop: 2 }}
                    />
                  )}
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 1-Year Adaptation Roadmap */}
      <section className="strong-section">
        <div className="strong-section-head">
          <div>
            <h2>What to Expect, and When</h2>
            <p className="strong-section-sub">
              A realistic evidence-based road from your first two weeks to one
              full year of consistent home strength and walking.
            </p>
          </div>
        </div>

        <div className="strong-road-grid">
          {ADAPTATION_ROAD.map((stop, idx) => {
            const isPast = currentRoadIdx > idx;
            const isCurrent = currentRoadIdx === idx;
            return (
              <article
                key={stop.timeframe}
                className={`strong-road-card ${isCurrent ? "is-current" : ""} ${
                  isPast ? "is-past" : ""
                }`}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <span className="strong-chip">
                    {isPast ? <Check size={12} strokeWidth={2.5} /> : null}
                    <span>{stop.timeframe}</span>
                  </span>
                  {isCurrent ? (
                    <span className="strong-today-tag">Current stage</span>
                  ) : null}
                </div>

                <h3 style={{ margin: "4px 0", fontFamily: "var(--display)", fontSize: 22 }}>
                  {stop.headline}
                </h3>

                <div style={{ fontSize: 13.5 }}>
                  <b>Body:</b> {stop.body}
                </div>
                <div style={{ fontSize: 13.5 }}>
                  <b>Strength:</b> {stop.strength}
                </div>
                <div style={{ fontSize: 13.5 }}>
                  <b>Mind & habit:</b> {stop.mind}
                </div>

                <div className="strong-why" style={{ marginTop: "auto" }}>
                  <b>Your move:</b> {stop.nextMove}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Recovery, Nutrition & Research */}
      <section className="strong-section">
        <div className="strong-panel">
          <h2 className="strong-card-h2">Recovery, Food & Daily Movement</h2>
          <div className="strong-phase-grid" style={{ marginTop: 16 }}>
            {RECOVERY_TARGETS.map((kpi, idx) => (
              <div key={kpi.title} className="strong-stat-box" style={{ padding: 16 }}>
                <b style={{ fontSize: 28, color: "var(--strong-a)" }}>
                  {idx === 0 ? `${proteinLow}–${proteinHigh} g` : kpi.value}
                </b>
                <span style={{ fontSize: 14, color: "var(--ink)", fontWeight: 700, marginTop: 6 }}>
                  {kpi.title}
                </span>
                <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--strong-ink-soft)" }}>
                  {kpi.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="strong-callout" style={{ marginTop: 18 }}>
            At {store.profile.weightKg} kg and {store.profile.heightCm} cm, your
            BMI calculates to approximately <b>{bmi}</b>. BMI is only a rough
            population screen and cannot distinguish lean muscle from fat—track
            strength, energy, stamina, and consistency rather than the scale
            alone.
          </div>

          <h3 style={{ margin: "24px 0 8px", fontFamily: "var(--display)", fontSize: 19 }}>
            Research & Clinical References
          </h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))",
              gap: 10,
            }}
          >
            {RESEARCH_SOURCES.map((ref) => (
              <a
                key={ref.url}
                href={ref.url}
                target="_blank"
                rel="noopener noreferrer"
                className="strong-btn sm"
                style={{ justifyContent: "space-between", textAlign: "left" }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                  {ref.title}
                </span>
                <ExternalLink size={13} strokeWidth={2} style={{ flexShrink: 0 }} />
              </a>
            ))}
          </div>

          <p
            style={{
              marginTop: 18,
              fontSize: 12.5,
              color: "var(--strong-ink-soft)",
            }}
          >
            <b>Read before you train:</b> General fitness information only, not
            individual medical or physiotherapy advice. Stop immediately for
            sharp pain, dizziness, chest pain, or unusual shortness of breath.
            Exercise demonstration photos courtesy of Free Exercise DB (public
            domain).
          </p>
        </div>
      </section>
    </div>
  );
}
