"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, ExternalLink, Search } from "lucide-react";
import { useStrong } from "@/components/strong/StrongProvider";
import { ExerciseLoopMedia } from "@/components/strong/ExerciseMedia";
import {
  ALL_UNIFIED_EXERCISES,
  LEVEL_LABELS,
  youtubeSearchUrl,
} from "@/lib/strong/data";

type ScopeFilter =
  | "All"
  | "Workout A"
  | "Workout B"
  | "Warm-up & Cool-down"
  | "Lower"
  | "Upper"
  | "Core"
  | "Cardio"
  | "Mobility"
  | "Saved";

const SCOPES: ScopeFilter[] = [
  "All",
  "Workout A",
  "Workout B",
  "Warm-up & Cool-down",
  "Lower",
  "Upper",
  "Core",
  "Cardio",
  "Mobility",
  "Saved",
];

export default function StrongExercisesPage() {
  const { store, toggleSavedMove } = useStrong();
  const [scope, setScope] = useState<ScopeFilter>("All");
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<"all" | 1 | 2 | 3>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_UNIFIED_EXERCISES.filter((item) => {
      if (scope === "Workout A") {
        if (item.kind !== "main" || item.workout !== "A") return false;
      } else if (scope === "Workout B") {
        if (item.kind !== "main" || item.workout !== "B") return false;
      } else if (scope === "Warm-up & Cool-down") {
        if (item.kind !== "support") return false;
      } else if (scope === "Saved") {
        if (item.kind !== "bonus" || !store.saved.includes(item.id)) return false;
      } else if (scope !== "All") {
        if (item.kind !== "bonus" || item.category !== scope) return false;
      }

      if (levelFilter !== "all") {
        if (item.kind === "bonus" && item.level !== levelFilter) return false;
        if (item.kind !== "bonus" && levelFilter === 3) return false;
      }

      if (!q) return true;
      const haystack = [
        item.name,
        item.rx,
        item.benefit,
        item.kind === "main" ? item.focus.join(" ") + " " + item.cues : "",
        item.kind === "bonus" ? item.category + " " + item.equipment + " " + item.howTo : "",
        item.kind === "support" ? item.phase + " " + item.cues : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [scope, query, levelFilter, store.saved]);

  return (
    <div className="strong-wrap">
      <div className="strong-page-head">
        <div>
          <h1>Exercise Encyclopedia</h1>
          <p className="strong-lead">
            All {ALL_UNIFIED_EXERCISES.length} movements in the 8 Weeks Strong
            system — core lifts, warm-up & cool-down drills, and 30 bonus
            variations with start-to-end looping photo frames.
          </p>
        </div>
        <div style={{ position: "relative", minWidth: "min(100%, 280px)" }}>
          <Search
            size={15}
            strokeWidth={2}
            style={{
              position: "absolute",
              left: 11,
              top: "50%",
              transform: "translateY(-50%)",
              opacity: 0.65,
              pointerEvents: "none",
            }}
          />
          <input
            type="search"
            className="strong-input"
            style={{ paddingLeft: 34 }}
            placeholder="Search muscles, equipment, moves..."
            aria-label="Search exercises"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="strong-filter-bar" role="group" aria-label="Filter by collection">
        {SCOPES.map((s) => (
          <button
            key={s}
            type="button"
            className="strong-pill-btn"
            aria-pressed={scope === s}
            onClick={() => setScope(s)}
          >
            <span>
              {s === "Saved" ? `Saved (${store.saved.length})` : s}
            </span>
          </button>
        ))}

        <select
          className="strong-select"
          style={{ width: "auto", minWidth: 148, marginLeft: "auto" }}
          aria-label="Filter difficulty"
          value={String(levelFilter)}
          onChange={(e) =>
            setLevelFilter(
              e.target.value === "all"
                ? "all"
                : (Number(e.target.value) as 1 | 2 | 3)
            )
          }
        >
          <option value="all">All difficulties</option>
          <option value="1">Easy</option>
          <option value="2">Moderate</option>
          <option value="3">Spicy (higher impact)</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="strong-panel" style={{ textAlign: "center", padding: "40px 20px" }}>
          <h2 className="strong-card-h2">No matching movements</h2>
          <p className="strong-section-sub" style={{ margin: "8px auto 16px" }}>
            {scope === "Saved"
              ? "Nothing in your shortlist yet. Save any bonus move to build your personal pool."
              : "Try clearing the search query or switching category filters."}
          </p>
          <button
            type="button"
            className="strong-btn sm"
            onClick={() => {
              setScope("All");
              setQuery("");
              setLevelFilter("all");
            }}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="strong-card-grid">
          {filtered.map((item) => {
            const badgeText =
              item.kind === "main"
                ? `Workout ${item.workout}`
                : item.kind === "bonus"
                  ? item.category
                  : item.phase === "warmup"
                    ? "Warm-up"
                    : "Cool-down";
            const isSaved =
              item.kind === "bonus" && store.saved.includes(item.id);

            return (
              <article key={`${item.kind}-${item.id}`} className="strong-ex-card">
                <span className="strong-ex-num">{badgeText}</span>
                {item.kind === "bonus" ? (
                  <span className={`strong-ex-level lv-${item.level}`}>
                    {LEVEL_LABELS[item.level]}
                  </span>
                ) : null}

                <ExerciseLoopMedia
                  photoPrefix={item.photoPrefix}
                  name={item.name}
                  singleFrame={item.kind === "main" ? item.singleFrame : false}
                  isSvg={item.kind === "main" ? item.isSvg : false}
                />

                <div className="strong-ex-body">
                  <h3>
                    <Link href={`/strong/exercises/${item.slug}`}>
                      {item.name}
                    </Link>
                  </h3>

                  <div className="strong-rx">{item.rx}</div>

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
                        : (
                            <span className="strong-chip">Joint mobility</span>
                          )}
                  </div>

                  <p className="strong-cues">
                    {item.kind === "bonus" ? item.howTo : item.cues}
                  </p>

                  <div className="strong-card-foot">
                    <Link
                      href={`/strong/exercises/${item.slug}`}
                      className="strong-btn sm"
                    >
                      <span>Inspect move</span>
                      <ArrowRight size={13} strokeWidth={2} />
                    </Link>
                    {item.kind === "bonus" ? (
                      <button
                        type="button"
                        className={`strong-btn sm ${isSaved ? "secondary" : ""}`}
                        aria-pressed={isSaved}
                        onClick={() => toggleSavedMove(item.id)}
                      >
                        <Bookmark size={13} strokeWidth={2} />
                        <span>{isSaved ? "Saved" : "Save"}</span>
                      </button>
                    ) : null}
                    <a
                      href={youtubeSearchUrl(item.youtubeQuery)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="strong-btn sm"
                      aria-label={`Watch ${item.name} demos on YouTube`}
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
    </div>
  );
}
