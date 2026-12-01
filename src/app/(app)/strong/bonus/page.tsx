"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  ExternalLink,
  Play,
  Plus,
  Save,
  Search,
  Shuffle,
  Trash2,
} from "lucide-react";
import { useStrong } from "@/components/strong/StrongProvider";
import { ExerciseLoopMedia } from "@/components/strong/ExerciseMedia";
import { generateBonusCircuit } from "@/lib/strong/analytics";
import {
  BONUS_EXERCISES,
  LEVEL_LABELS,
  youtubeSearchUrl,
} from "@/lib/strong/data";
import type { StrongBonusExercise } from "@/lib/strong/types";

const BONUS_CATS = [
  "All",
  "Lower",
  "Upper",
  "Core",
  "Cardio",
  "Mobility",
  "Saved",
] as const;

export default function StrongBonusPage() {
  const router = useRouter();
  const {
    store,
    toggleSavedMove,
    saveCustomRoutine,
    deleteCustomRoutine,
  } = useStrong();

  const [minutes, setMinutes] = useState<number>(10);
  const [focus, setFocus] = useState<string>("Mix");
  const [lowImpact, setLowImpact] = useState<boolean>(true);
  const [circuit, setCircuit] = useState<StrongBonusExercise[]>([]);
  const [routineName, setRoutineName] = useState<string>("");

  const [catFilter, setCatFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  useEffect(() => {
    setCircuit(
      generateBonusCircuit({
        minutes,
        focus,
        lowImpact,
        savedIds: store.saved,
      })
    );
  }, [minutes, focus, lowImpact, store.saved]);

  const handleShuffle = () => {
    setCircuit(
      generateBonusCircuit({
        minutes,
        focus,
        lowImpact,
        savedIds: store.saved,
      })
    );
  };

  const handleLaunchCircuit = () => {
    const ids = circuit.map((m) => m.id).join(",");
    router.push(`/strong/session?mode=circuit&moves=${encodeURIComponent(ids)}`);
  };

  const handleSaveRoutine = () => {
    if (circuit.length === 0) return;
    const label =
      routineName.trim() ||
      `${minutes}m ${focus === "Mix" ? "Full Mix" : focus} Circuit`;
    saveCustomRoutine({
      name: label,
      minutes: circuit.length,
      focus,
      lowImpact,
      moveIds: circuit.map((m) => m.id),
      workSec: 40,
      restSec: 20,
    });
    setRoutineName("");
  };

  const appendMoveToCircuit = (move: StrongBonusExercise) => {
    setCircuit((prev) => [...prev.slice(0, 19), move]);
  };

  const removeCircuitIndex = (idx: number) => {
    setCircuit((prev) => prev.filter((_, i) => i !== idx));
  };

  const uniqueCount = new Set(circuit.map((m) => m.id)).size;

  const filteredMoves = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BONUS_EXERCISES.filter((x) => {
      const catOk =
        catFilter === "All"
          ? true
          : catFilter === "Saved"
            ? store.saved.includes(x.id)
            : x.category === catFilter;
      if (!catOk) return false;
      if (!q) return true;
      return `${x.name} ${x.category} ${x.benefit} ${x.equipment}`
        .toLowerCase()
        .includes(q);
    });
  }, [catFilter, searchQuery, store.saved]);

  return (
    <div className="strong-wrap">
      <div className="strong-page-head">
        <div>
          <h1>Bonus Lab & Circuit Builder</h1>
          <p className="strong-lead">
            30 optional exercises for days you feel fresh: add 1–3 finishers
            after a main workout or run a 5–15 minute interval circuit on a walk
            day.
          </p>
        </div>
        <div className="strong-actions">
          <button
            type="button"
            className="strong-btn primary"
            onClick={handleLaunchCircuit}
          >
            <Play size={15} strokeWidth={2.2} />
            <span>Start {circuit.length}-min Circuit</span>
          </button>
        </div>
      </div>

      <div className="strong-callout" style={{ marginTop: 0, marginBottom: 24 }}>
        Keep stopping with 2–3 clean reps in reserve. Skip hard leg work the day
        before Workout A or B, and only include moves tagged <b>Spicy</b> when
        your joints feel 100%.
      </div>

      {/* Circuit Generator */}
      <section className="strong-panel">
        <div className="strong-builder-grid">
          <div>
            <h2 className="strong-card-h2">Bonus Circuit Builder</h2>
            <p className="strong-section-sub">
              Generates a timed interval flow of 40 seconds work and 20 seconds
              rest per movement. You can also add or remove individual moves.
            </p>

            <div className="strong-field-grid" style={{ marginTop: 8 }}>
              <label className="strong-label" style={{ marginTop: 4 }}>
                <span>Duration</span>
                <select
                  className="strong-select"
                  value={String(minutes)}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                >
                  <option value="5">5 minutes</option>
                  <option value="10">10 minutes</option>
                  <option value="15">15 minutes</option>
                </select>
              </label>

              <label className="strong-label" style={{ marginTop: 4 }}>
                <span>Focus</span>
                <select
                  className="strong-select"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                >
                  <option value="Mix">Mix it up</option>
                  <option value="Lower">Lower body</option>
                  <option value="Upper">Upper body</option>
                  <option value="Core">Core</option>
                  <option value="Cardio">Cardio</option>
                  <option value="Mobility">Mobility</option>
                  <option value="Saved">My saved moves ({store.saved.length})</option>
                </select>
              </label>
            </div>

            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="strong-toggle-btn"
                style={{ width: "100%" }}
                aria-pressed={lowImpact}
                onClick={() => setLowImpact((v) => !v)}
              >
                <span>
                  {lowImpact
                    ? "Low-impact only enabled (no jumping / Spicy moves)"
                    : "All impact levels enabled (includes Spicy moves)"}
                </span>
              </button>
            </div>

            <div className="strong-actions" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="strong-btn secondary"
                onClick={handleShuffle}
              >
                <Shuffle size={15} strokeWidth={2} />
                <span>Shuffle circuit</span>
              </button>
              <button
                type="button"
                className="strong-btn primary"
                onClick={handleLaunchCircuit}
              >
                <Play size={15} strokeWidth={2.2} />
                <span>Launch in Studio</span>
              </button>
            </div>

            {/* Save custom routine */}
            <div
              style={{
                display: "flex",
                gap: 8,
                marginTop: 16,
                paddingTop: 14,
                borderTop: "1px solid var(--strong-line)",
              }}
            >
              <input
                type="text"
                className="strong-input"
                placeholder="Save routine as (e.g. Sunday Core & Mobility)"
                value={routineName}
                onChange={(e) => setRoutineName(e.target.value)}
              />
              <button
                type="button"
                className="strong-btn sm"
                onClick={handleSaveRoutine}
              >
                <Save size={14} strokeWidth={2} />
                <span>Save</span>
              </button>
            </div>
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <b style={{ fontFamily: "var(--mono)", fontSize: 12.5 }}>
                {circuit.length} min · {uniqueCount} unique moves
                {uniqueCount > 0 && uniqueCount < circuit.length
                  ? ` · ${Math.ceil(circuit.length / uniqueCount)} rounds`
                  : ""}{" "}
                · 40s on / 20s off
              </b>
            </div>

            <ol className="strong-circuit-list">
              {circuit.map((m, idx) => (
                <li key={`${m.id}-${idx}`} className="strong-circuit-item">
                  <span className="strong-circuit-idx">{idx + 1}</span>
                  <img
                    src={`/strong/img/${m.photoPrefix}1.jpg`}
                    alt=""
                    loading="lazy"
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Link
                      href={`/strong/exercises/${m.slug}`}
                      style={{ fontWeight: 700, textDecoration: "none" }}
                    >
                      {m.name}
                    </Link>
                    <div style={{ fontSize: 12, color: "var(--strong-ink-soft)" }}>
                      {m.category} · {m.equipment}
                    </div>
                  </div>
                  <span
                    className={`strong-ex-level lv-${m.level}`}
                    style={{ position: "static" }}
                  >
                    {LEVEL_LABELS[m.level]}
                  </span>
                  <button
                    type="button"
                    className="strong-btn sm"
                    aria-label={`Remove ${m.name} from circuit`}
                    onClick={() => removeCircuitIndex(idx)}
                  >
                    <Trash2 size={13} strokeWidth={2} />
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Saved Custom Routines */}
      {store.routines.length > 0 ? (
        <section className="strong-section">
          <div className="strong-section-head">
            <h2>Saved Custom Circuits</h2>
          </div>
          <div className="strong-card-grid">
            {store.routines.map((rt) => (
              <div key={rt.id} className="strong-panel">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <h3 style={{ margin: 0, fontFamily: "var(--display)", fontSize: 19 }}>
                    {rt.name}
                  </h3>
                  <span className="strong-chip">{rt.minutes} min</span>
                </div>
                <p className="strong-section-sub" style={{ marginTop: 6 }}>
                  {rt.focus} focus · {rt.moveIds.length} intervals (40s / 20s)
                </p>
                <div className="strong-actions" style={{ marginTop: 14 }}>
                  <Link
                    href={`/strong/session?mode=circuit&routine=${encodeURIComponent(
                      rt.id
                    )}`}
                    className="strong-btn primary sm"
                  >
                    <Play size={13} strokeWidth={2.2} />
                    <span>Start</span>
                  </Link>
                  <button
                    type="button"
                    className="strong-btn sm"
                    onClick={() => deleteCustomRoutine(rt.id)}
                  >
                    <Trash2 size={13} strokeWidth={2} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* 30 Bonus Moves Grid */}
      <section className="strong-section">
        <div className="strong-filter-bar" role="group" aria-label="Filter bonus moves">
          {BONUS_CATS.map((c) => (
            <button
              key={c}
              type="button"
              className="strong-pill-btn"
              aria-pressed={catFilter === c}
              onClick={() => setCatFilter(c)}
            >
              {c === "Saved" ? `Saved (${store.saved.length})` : c}
            </button>
          ))}

          <div style={{ position: "relative", marginLeft: "auto", minWidth: "min(100%, 240px)" }}>
            <Search
              size={14}
              strokeWidth={2}
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                opacity: 0.65,
              }}
            />
            <input
              type="search"
              className="strong-input"
              style={{ paddingLeft: 32, minHeight: 36 }}
              placeholder="Search bonus moves..."
              aria-label="Search bonus moves"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {filteredMoves.length === 0 ? (
          <div className="strong-panel" style={{ textAlign: "center", padding: "32px 20px" }}>
            <p className="strong-section-sub" style={{ margin: "0 auto" }}>
              {catFilter === "Saved"
                ? "Nothing saved yet. Tap Save on any bonus move to build your shortlist."
                : "No bonus moves match that search."}
            </p>
          </div>
        ) : (
          <div className="strong-card-grid">
            {filteredMoves.map((x) => {
              const saved = store.saved.includes(x.id);
              return (
                <article key={x.id} className="strong-ex-card">
                  <span className="strong-ex-num">{x.category}</span>
                  <span className={`strong-ex-level lv-${x.level}`}>
                    {LEVEL_LABELS[x.level]}
                  </span>
                  <ExerciseLoopMedia
                    photoPrefix={x.photoPrefix}
                    name={x.name}
                  />
                  <div className="strong-ex-body">
                    <h3>
                      <Link href={`/strong/exercises/${x.slug}`}>{x.name}</Link>
                    </h3>
                    <div className="strong-rx">{x.rx}</div>
                    <div className="strong-chip-row">
                      <span className="strong-chip">{x.equipment}</span>
                    </div>
                    <p className="strong-cues">{x.howTo}</p>
                    <p className="strong-why">
                      <b>Benefit:</b> {x.benefit}
                    </p>
                    <div className="strong-card-foot">
                      <button
                        type="button"
                        className={`strong-btn sm ${saved ? "secondary" : ""}`}
                        aria-pressed={saved}
                        onClick={() => toggleSavedMove(x.id)}
                      >
                        <Bookmark size={13} strokeWidth={2} />
                        <span>{saved ? "Saved" : "Save"}</span>
                      </button>
                      <button
                        type="button"
                        className="strong-btn sm"
                        onClick={() => appendMoveToCircuit(x)}
                        title="Add to active circuit above"
                      >
                        <Plus size={13} strokeWidth={2} />
                        <span>Add</span>
                      </button>
                      <Link
                        href={`/strong/exercises/${x.slug}`}
                        className="strong-btn sm"
                        aria-label={`Details for ${x.name}`}
                      >
                        <ArrowRight size={13} strokeWidth={2} />
                      </Link>
                      <a
                        href={youtubeSearchUrl(x.youtubeQuery)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="strong-btn sm"
                        aria-label={`YouTube video for ${x.name}`}
                      >
                        <ExternalLink size={13} strokeWidth={2} />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
