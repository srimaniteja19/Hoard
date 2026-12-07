"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Mail, RotateCcw } from "lucide-react";
import { AppLoading } from "@/components/chrome/AppLoading";
import { AppPage } from "@/components/chrome/AppPage";
import { ScratchCaptureBar } from "@/components/scratch/ScratchCaptureBar";
import { ScratchPadItem } from "@/components/scratch/ScratchPadItem";
import { ScratchPostcardModal } from "@/components/scratch/ScratchPostcardModal";
import { ScratchSeance } from "@/components/scratch/ScratchSeance";
import { ScratchSheet } from "@/components/scratch/ScratchSheet";
import { ScratchWeldModal } from "@/components/scratch/ScratchWeldModal";
import { ScrapKind, ScrapRow } from "@/db/schema";
import type { ScratchStats } from "@/lib/dal/scratch";
import type { CollisionCandidate, CollisionHit } from "@/lib/scratch/collision";
import { extractAllTags, filterScraps, isScrapPinned, ScratchFilters } from "@/lib/scratch/filters";
import type { InkStroke } from "@/lib/scratch/ink";
import { getLocalTodayIso } from "@/lib/scratch/parse";
import {
  computeShelfHealth,
  matchesHealthBucket,
  type ShelfHealthBucket,
} from "@/lib/scratch/shelfHealth";
import { computeTallies, getOnThisDay } from "@/lib/scratch/tallies";
import { playSound } from "@/lib/sound";

function ScratchPageContent() {
  const [scraps, setScraps] = useState<ScrapRow[]>([]);
  const [stats, setStats] = useState<ScratchStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; kind?: "ok" | "error" } | null>(null);
  const [viewMode, setViewMode] = useState<"pad" | "sheet">("pad");
  const [healthBucket, setHealthBucket] = useState<ShelfHealthBucket>("all");

  const [filters, setFilters] = useState<ScratchFilters>({
    query: "",
    kind: "ALL",
    tag: null,
    date: null,
    status: "all",
  });

  const [weldTargetScrap, setWeldTargetScrap] = useState<ScrapRow | null>(null);
  const [isWeldModalOpen, setIsWeldModalOpen] = useState(false);
  const [isPostcardModalOpen, setIsPostcardModalOpen] = useState(false);
  const [seanceScrap, setSeanceScrap] = useState<ScrapRow | null>(null);

  const showToast = useCallback((msg: string, kind: "ok" | "error" = "ok") => {
    setFeedback({ msg, kind });
    setTimeout(() => setFeedback(null), 2800);
  }, []);

  const fetchScraps = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/scratch", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setScraps(data.items || []);
        setStats(data.stats || null);
      }
    } catch (err) {
      console.error("[Scratch] Failed to load scraps", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      const res = await fetch("/api/scratch", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats || null);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    void fetchScraps();
  }, [fetchScraps]);

  // Daily séance prompt
  useEffect(() => {
    const today = getLocalTodayIso();
    if (localStorage.getItem("hoard_seance_last_shown") === today) return;
    (async () => {
      try {
        const res = await fetch("/api/scratch/seance", { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          if (data.scrap) {
            setSeanceScrap(data.scrap);
            localStorage.setItem("hoard_seance_last_shown", today);
          }
        }
      } catch {
        // silent
      }
    })();
  }, []);

  const handleResetFilters = () => {
    setFilters({ query: "", kind: "ALL", tag: null, date: null, status: "all" });
    setHealthBucket("all");
  };

  const handleFileScrap = async (
    text: string,
    options?: {
      kind?: ScrapKind;
      inkSvg?: string;
      inkStrokes?: InkStroke[];
      transcription?: string;
    },
  ): Promise<boolean> => {
    if (!text.trim()) return false;
    setSubmitting(true);
    try {
      const res = await fetch("/api/scratch", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: text,
          clientDate: getLocalTodayIso(),
          kind: options?.kind,
          inkSvg: options?.inkSvg,
          inkStrokes: options?.inkStrokes,
          transcription: options?.transcription,
        }),
      });
      if (res.ok) {
        const created: ScrapRow = await res.json();
        setScraps((prev) => [created, ...prev]);
        showToast(
          created.kind === "LOG"
            ? "Filed to Daily Sheet"
            : created.kind === "INK"
              ? "Filed Ink sketch"
              : "Filed to Legal Pad",
        );
        void refreshStats();
        return true;
      }
      showToast("Could not file scrap", "error");
      return false;
    } catch {
      showToast("Network error filing scrap", "error");
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (
    id: string,
    patch: { content: string; notes: string },
  ): Promise<boolean> => {
    try {
      const res = await fetch(`/api/scratch/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        showToast("Failed to save edit", "error");
        return false;
      }
      const updated: ScrapRow = await res.json();
      setScraps((prev) => prev.map((s) => (s.id === id ? { ...s, ...updated } : s)));
      showToast("Saved changes");
      void refreshStats();
      return true;
    } catch {
      showToast("Network error saving edit", "error");
      return false;
    }
  };

  const handlePromoteTil = async (id: string) => {
    try {
      const res = await fetch(`/api/scratch/${id}/promote-til`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        const { scrap, shortHash } = await res.json();
        setScraps((prev) => prev.map((s) => (s.id === id ? { ...s, ...scrap } : s)));
        showToast(`Minted as TIL #${shortHash}`);
        void refreshStats();
      }
    } catch {
      showToast("Failed to promote to TIL", "error");
    }
  };

  const handlePromoteTodo = async (id: string) => {
    try {
      const res = await fetch(`/api/scratch/${id}/promote-todo`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        const { scrap } = await res.json();
        setScraps((prev) => prev.map((s) => (s.id === id ? { ...s, ...scrap } : s)));
        showToast("Promoted to /todos");
        void refreshStats();
      }
    } catch {
      showToast("Failed to promote to Todo", "error");
    }
  };

  const handleTogglePin = async (id: string) => {
    const target = scraps.find((s) => s.id === id);
    const wasPinned = Boolean(target?.entities?.isPinned);
    setScraps((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              entities: {
                ...(s.entities || {}),
                isPinned: !wasPinned,
                pinnedAt: !wasPinned ? new Date().toISOString() : undefined,
              },
            }
          : s,
      ),
    );
    showToast(!wasPinned ? "Pinned to Active Strip" : "Unpinned scrap");

    try {
      const res = await fetch(`/api/scratch/${id}/pin`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        const updated: ScrapRow = await res.json();
        setScraps((prev) => prev.map((s) => (s.id === id ? { ...s, ...updated } : s)));
        void refreshStats();
      }
    } catch {
      // keep optimistic
    }
  };

  const handleBury = async (id: string) => {
    try {
      const res = await fetch(`/api/scratch/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        setScraps((prev) => prev.filter((s) => s.id !== id));
        showToast("Composted scrap");
        void refreshStats();
      }
    } catch {
      showToast("Failed to compost scrap", "error");
    }
  };

  const handleBuryCompost = async (ids: string[]) => {
    if (!ids.length) return;
    try {
      const res = await fetch("/api/scratch/compost", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bury", ids }),
      });
      if (res.ok) {
        setScraps((prev) => prev.filter((s) => !ids.includes(s.id)));
        setHealthBucket("all");
        showToast(`Composted ${ids.length} stale scraps`);
        void refreshStats();
      }
    } catch {
      showToast("Failed to compost stale scraps", "error");
    }
  };

  const handleConfirmWeld = async (sourceId: string, targetId: string) => {
    try {
      const res = await fetch(`/api/scratch/${targetId}/weld`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceId }),
      });
      if (res.ok) {
        const updatedTarget: ScrapRow = await res.json();
        setScraps((prev) => prev.map((s) => (s.id === targetId ? { ...s, ...updatedTarget } : s)));
        setIsWeldModalOpen(false);
        setWeldTargetScrap(null);
        showToast("Welded scraps together");
        void refreshStats();
      }
    } catch {
      showToast("Failed to weld scraps", "error");
    }
  };

  const handleWeldFromCapture = (candidate: CollisionHit, currentText: string) => {
    const target = scraps.find((s) => s.id === candidate.id);
    if (!target) return;
    const mergedNotes = target.notes
      ? `${target.notes}\n\n---\n\n${currentText}`
      : currentText;
    void handleSaveEdit(target.id, { content: target.content, notes: mergedNotes });
  };

  const handleRestoreSeance = async (id: string) => {
    try {
      const res = await fetch("/api/scratch/compost", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "keep", ids: [id] }),
      });
      if (res.ok) {
        setSeanceScrap(null);
        showToast("Restored to Open Pad");
        void fetchScraps();
      }
    } catch {
      // silent
    }
  };

  const shelfScraps = useMemo(() => scraps.filter((s) => s.kind !== "LOG"), [scraps]);
  const sheetScraps = useMemo(() => scraps.filter((s) => s.kind === "LOG"), [scraps]);
  const health = useMemo(() => computeShelfHealth(scraps), [scraps]);
  const allTags = useMemo(() => extractAllTags(scraps), [scraps]);
  const tallies = useMemo(() => computeTallies(scraps), [scraps]);
  const onThisDayItems = useMemo(() => getOnThisDay(scraps), [scraps]);

  const collisionCandidates: CollisionCandidate[] = useMemo(
    () => scraps.map((s) => ({ id: s.id, content: s.content, createdAt: s.createdAt })),
    [scraps],
  );

  const filteredShelf = useMemo(() => {
    const base = filterScraps(shelfScraps, filters);
    if (healthBucket === "all") return base;
    return base.filter((s) => matchesHealthBucket(s, healthBucket));
  }, [shelfScraps, filters, healthBucket]);

  const filteredSheet = useMemo(() => filterScraps(sheetScraps, filters), [sheetScraps, filters]);

  const pinnedItems = useMemo(() => filteredShelf.filter(isScrapPinned), [filteredShelf]);
  const padItems = useMemo(
    () => filteredShelf.filter((s) => !isScrapPinned(s)),
    [filteredShelf],
  );

  const hasActiveFilters =
    Boolean(filters.query) ||
    Boolean(filters.kind && filters.kind !== "ALL") ||
    Boolean(filters.tag) ||
    Boolean(filters.date) ||
    healthBucket !== "all";

  return (
    <AppPage variant="flush">
      <div className="sc-scroll-view">
        <div className="sc-shell">
          {/* Masthead & Mode Tabs */}
          <header className="sc-topbar">
            <div className="sc-topbar-left">
              <h1 className="sc-title">Scratch</h1>
              <div className="sc-tabs" role="tablist" aria-label="Scratch workspace view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === "pad"}
                  className={`sc-tab${viewMode === "pad" ? " is-active" : ""}`}
                  onClick={() => {
                    playSound.click();
                    setViewMode("pad");
                  }}
                >
                  Open Pad ({shelfScraps.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === "sheet"}
                  className={`sc-tab${viewMode === "sheet" ? " is-active" : ""}`}
                  onClick={() => {
                    playSound.click();
                    setViewMode("sheet");
                  }}
                >
                  Daily Sheet ({sheetScraps.length})
                </button>
              </div>
            </div>

            <div className="sc-topbar-acts">
              {hasActiveFilters && (
                <button type="button" className="sc-btn-mini" onClick={handleResetFilters}>
                  <RotateCcw size={11} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
              {viewMode === "sheet" && (
                <button
                  type="button"
                  className="sc-btn-mini sc-btn-mini--primary"
                  onClick={() => {
                    playSound.click();
                    setIsPostcardModalOpen(true);
                  }}
                >
                  <Mail size={12} aria-hidden="true" />
                  <span>Week Postcard</span>
                </button>
              )}
            </div>
          </header>

          {viewMode === "pad" ? (
            <>
              {/* Slim Shelf-Health Bar (Fresh / Aging / Stale + 1-click Compost Stale) */}
              {health.totalOpen > 0 && (
                <section className="sc-health" aria-label="Open shelf health">
                  <div className="sc-health-head">
                    <div className="sc-health-buckets">
                      <button
                        type="button"
                        className={`sc-health-btn${healthBucket === "fresh" ? " is-active" : ""}`}
                        onClick={() =>
                          setHealthBucket((b) => (b === "fresh" ? "all" : "fresh"))
                        }
                      >
                        <span className="sc-dot sc-dot--fresh" aria-hidden="true" />
                        <span>{health.freshCount} Fresh (&lt;14d)</span>
                      </button>
                      <button
                        type="button"
                        className={`sc-health-btn${healthBucket === "aging" ? " is-active" : ""}`}
                        onClick={() =>
                          setHealthBucket((b) => (b === "aging" ? "all" : "aging"))
                        }
                      >
                        <span className="sc-dot sc-dot--aging" aria-hidden="true" />
                        <span>{health.agingCount} Aging (14–29d)</span>
                      </button>
                      <button
                        type="button"
                        className={`sc-health-btn${healthBucket === "stale" ? " is-active" : ""}`}
                        onClick={() =>
                          setHealthBucket((b) => (b === "stale" ? "all" : "stale"))
                        }
                      >
                        <span className="sc-dot sc-dot--stale" aria-hidden="true" />
                        <span>{health.staleCount} Stale (30d+)</span>
                      </button>
                    </div>

                    {health.staleCount > 0 && (
                      <button
                        type="button"
                        className="sc-btn-mini"
                        onClick={() => void handleBuryCompost(health.staleIds)}
                      >
                        Compost Stale ({health.staleCount})
                      </button>
                    )}
                  </div>

                  <div className="sc-health-track" aria-hidden="true">
                    <div
                      className="sc-health-seg sc-health-seg--fresh"
                      style={{ width: `${health.freshPct}%` }}
                    />
                    <div
                      className="sc-health-seg sc-health-seg--aging"
                      style={{ width: `${health.agingPct}%` }}
                    />
                    <div
                      className="sc-health-seg sc-health-seg--stale"
                      style={{ width: `${health.stalePct}%` }}
                    />
                  </div>
                </section>
              )}

              {/* Compact Capture & 1-Row Filter Frame */}
              <ScratchCaptureBar
                onFile={handleFileScrap}
                existingScraps={collisionCandidates}
                onWeldCandidate={handleWeldFromCapture}
                submitting={submitting}
                query={filters.query}
                onQueryChange={(q) => setFilters((prev) => ({ ...prev, query: q }))}
                kindFilter={filters.kind || "ALL"}
                onKindFilterChange={(kind) => setFilters((prev) => ({ ...prev, kind }))}
                tags={allTags}
                selectedTag={filters.tag || null}
                onTagChange={(tag) => setFilters((prev) => ({ ...prev, tag }))}
              />

              {seanceScrap && (
                <ScratchSeance
                  scrap={seanceScrap}
                  onRestore={handleRestoreSeance}
                  onDismiss={() => setSeanceScrap(null)}
                />
              )}

              {loading ? (
                <div className="sc-pad-frame">
                  <div className="sc-empty">Loading scratch memory…</div>
                </div>
              ) : (
                <>
                  {/* Horizontal Pinned Active Strip */}
                  {pinnedItems.length > 0 && (
                    <div>
                      <div className="sc-section-label">
                        <span>Pinned Active Strip ({pinnedItems.length})</span>
                      </div>
                      <div className="sc-pinned-grid">
                        {pinnedItems.map((scrap) => (
                          <ScratchPadItem
                            key={scrap.id}
                            scrap={scrap}
                            variant="pinned"
                            onSaveEdit={handleSaveEdit}
                            onTogglePin={handleTogglePin}
                            onPromoteTil={handlePromoteTil}
                            onPromoteTodo={handlePromoteTodo}
                            onWeld={(id) => {
                              const t = scraps.find((s) => s.id === id);
                              if (t) {
                                setWeldTargetScrap(t);
                                setIsWeldModalOpen(true);
                              }
                            }}
                            onBury={handleBury}
                            onTagClick={(tag) => setFilters((prev) => ({ ...prev, tag }))}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Dense Ruled Legal Pad Stream */}
                  <section className="sc-pad-frame" aria-label="Open legal pad stream">
                    <div className="sc-pad-head">
                      <span>Open Legal Pad</span>
                      <span>{padItems.length} open</span>
                    </div>

                    {padItems.length === 0 ? (
                      <div className="sc-empty">
                        {hasActiveFilters
                          ? "No scraps match the active filters."
                          : "Pad is clear — type or sketch above to capture a thought."}
                      </div>
                    ) : (
                      <div className="sc-pad-list">
                        {padItems.map((scrap) => (
                          <ScratchPadItem
                            key={scrap.id}
                            scrap={scrap}
                            variant="row"
                            onSaveEdit={handleSaveEdit}
                            onTogglePin={handleTogglePin}
                            onPromoteTil={handlePromoteTil}
                            onPromoteTodo={handlePromoteTodo}
                            onWeld={(id) => {
                              const t = scraps.find((s) => s.id === id);
                              if (t) {
                                setWeldTargetScrap(t);
                                setIsWeldModalOpen(true);
                              }
                            }}
                            onBury={handleBury}
                            onTagClick={(tag) => setFilters((prev) => ({ ...prev, tag }))}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )}
            </>
          ) : (
            <>
              <ScratchCaptureBar
                onFile={handleFileScrap}
                existingScraps={collisionCandidates}
                onWeldCandidate={handleWeldFromCapture}
                submitting={submitting}
                query={filters.query}
                onQueryChange={(q) => setFilters((prev) => ({ ...prev, query: q }))}
                kindFilter={filters.kind || "ALL"}
                onKindFilterChange={(kind) => setFilters((prev) => ({ ...prev, kind }))}
                tags={allTags}
                selectedTag={filters.tag || null}
                onTagChange={(tag) => setFilters((prev) => ({ ...prev, tag }))}
              />

              <div className="sc-sheet-grid">
                <section className="sc-sheet-frame" aria-label="Daily activity sheet">
                  <div className="sc-sheet-head">
                    <span>The Daily Sheet</span>
                    <span>{filteredSheet.length} logged</span>
                  </div>
                  <div style={{ padding: "12px 14px" }}>
                    <ScratchSheet
                      scraps={filteredSheet}
                      isRail={false}
                      onTagClick={(tag) => setFilters((prev) => ({ ...prev, tag }))}
                    />
                  </div>
                </section>

                <aside className="sc-sheet-side">
                  <div className="sc-sheet-frame">
                    <div className="sc-sheet-head" style={{ background: "var(--sc-plate-mint)" }}>
                      <span>Year Tallies</span>
                      <span>{new Date().getFullYear()}</span>
                    </div>
                    {tallies.length === 0 ? (
                      <div className="sc-empty" style={{ padding: 14, fontSize: 12 }}>
                        Log walks, films, books, or coffee to build tallies automatically.
                      </div>
                    ) : (
                      tallies.map((t) => (
                        <div key={t.key} className="sc-tally-row">
                          <span>{t.label}</span>
                          <span style={{ fontFamily: "var(--mono)", fontWeight: 700 }}>
                            {t.count}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  {onThisDayItems.length > 0 && (
                    <div className="sc-sheet-frame">
                      <div className="sc-sheet-head" style={{ background: "var(--sc-plate-cyan)" }}>
                        <span>On This Day</span>
                        <span>{onThisDayItems.length}</span>
                      </div>
                      {onThisDayItems.map((item) => (
                        <div key={item.id} className="sc-tally-row">
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {item.title}
                          </span>
                          <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--sc-muted)" }}>
                            {item.dateStr}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </aside>
              </div>
            </>
          )}
        </div>

        {feedback && (
          <div role="status" aria-live="polite" className="sc-toast">
            {feedback.msg}
          </div>
        )}

        <ScratchWeldModal
          isOpen={isWeldModalOpen}
          targetScrap={weldTargetScrap}
          otherScraps={scraps}
          onClose={() => setIsWeldModalOpen(false)}
          onConfirmWeld={handleConfirmWeld}
        />

        <ScratchPostcardModal
          isOpen={isPostcardModalOpen}
          onClose={() => setIsPostcardModalOpen(false)}
        />
      </div>
    </AppPage>
  );
}

export default function ScratchPage() {
  return (
    <Suspense fallback={<AppLoading label="LOADING SCRATCH..." />}>
      <ScratchPageContent />
    </Suspense>
  );
}
