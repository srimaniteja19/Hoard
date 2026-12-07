"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Brain,
  Check,
  Clock,
  Copy,
  Lightbulb,
  Loader2,
  Plus,
  RefreshCw,
  ScrollText,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { BookRow } from "@/db/schema";
import { BookSummaryData, PointCategory, ChapterSummaryPoint } from "@/lib/marginalia/types";
import { exportSummaryToMarkdown } from "@/lib/marginalia/summaryGenerator";
import { VisualArtifactViewer } from "./VisualArtifactViewer";
import { playSound } from "@/lib/sound";

interface BookSummaryModalProps {
  isOpen: boolean;
  book: BookRow;
  summary: BookSummaryData | null;
  loading: boolean;
  onClose: () => void;
  onGenerate: () => void;
}

const CATEGORY_CONFIG: Record<
  PointCategory,
  {
    label: string;
    pillClass: string;
    Icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  }
> = {
  CORE_IDEA: { label: "Core Idea", pillClass: "mg-cat-pill--core", Icon: Lightbulb },
  MENTAL_MODEL: { label: "Mental Model", pillClass: "mg-cat-pill--model", Icon: Brain },
  PROVOCATION: { label: "Provocation", pillClass: "mg-cat-pill--provocation", Icon: Zap },
  TACTIC: { label: "Tactic", pillClass: "mg-cat-pill--tactic", Icon: Wrench },
  HISTORICAL: { label: "Historical", pillClass: "mg-cat-pill--historical", Icon: ScrollText },
  EVIDENCE: { label: "Evidence", pillClass: "mg-cat-pill--evidence", Icon: BarChart3 },
};

export const BookSummaryModal: React.FC<BookSummaryModalProps> = ({
  isOpen,
  book,
  summary,
  loading,
  onClose,
  onGenerate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<PointCategory | "ALL">("ALL");
  const [activeChapterFilter, setActiveChapterFilter] = useState<number | "ALL">("ALL");
  const [copiedFull, setCopiedFull] = useState(false);
  const [mintedPoints, setMintedPoints] = useState<Record<string, boolean>>({});
  const [copiedPoints, setCopiedPoints] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const handleCopyMarkdown = () => {
    if (!summary) return;
    const md = exportSummaryToMarkdown(summary);
    navigator.clipboard.writeText(md);
    playSound.fileIt();
    setCopiedFull(true);
    setTimeout(() => setCopiedFull(false), 2200);
  };

  const handleMintPointAsTil = async (
    pt: ChapterSummaryPoint,
    chTitle: string,
    chNum: number,
    idx: number
  ) => {
    const key = `${chNum}-${idx}`;
    try {
      playSound.click();
      const res = await fetch("/api/til", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: pt.point,
          content: `${pt.detail || pt.point}\n\n*From: ${book.title} (Ch. ${chNum}: ${chTitle})*`,
          tags: [
            "BookSummary",
            "Marginalia",
            CATEGORY_CONFIG[pt.category].label.replace(/\s+/g, ""),
          ],
        }),
      });
      if (res.ok) {
        playSound.fileIt();
        setMintedPoints((prev) => ({ ...prev, [key]: true }));
      }
    } catch {
      // ignore
    }
  };

  const handleCopyPoint = (pt: ChapterSummaryPoint, chNum: number, idx: number) => {
    const key = `${chNum}-${idx}`;
    const text = `**[${CATEGORY_CONFIG[pt.category].label}]** ${pt.point}${
      pt.detail ? `\n${pt.detail}` : ""
    } (from ${book.title}, Ch. ${chNum})`;
    navigator.clipboard.writeText(text);
    playSound.click();
    setCopiedPoints((prev) => ({ ...prev, [key]: true }));
    setTimeout(() => {
      setCopiedPoints((prev) => ({ ...prev, [key]: false }));
    }, 1800);
  };

  const allPoints = summary?.chapters?.flatMap((ch) => ch.points) || [];
  const categoryCounts = (Object.keys(CATEGORY_CONFIG) as PointCategory[]).reduce(
    (acc, cat) => {
      acc[cat] = allPoints.filter((p) => p.category === cat).length;
      return acc;
    },
    {} as Record<PointCategory, number>
  );

  return (
    <div
      className="mg-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mg-modal mg-modal--wide" role="dialog" aria-modal="true" aria-label="Chapter Intelligence Briefing">
        {/* Masthead Header */}
        <div className="mg-modal-head">
          <div className="mg-modal-title-group">
            <h2 className="mg-modal-title">{book.title}</h2>
            <span className="mg-modal-subtitle">
              Chapter Intelligence Briefing · by {book.author}
            </span>
          </div>

          <div className="mg-field-group">
            {summary && (
              <>
                <span className="mg-desk-chip tabular-nums">
                  <Clock size={11} strokeWidth={2.2} aria-hidden="true" />
                  ~{summary.readingTimeMinutes || 10} Min Read
                </span>

                <button
                  type="button"
                  className="mg-btn mg-btn--sm mg-btn--rev"
                  onClick={handleCopyMarkdown}
                >
                  {copiedFull ? (
                    <Check size={12} strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <Copy size={12} strokeWidth={2.2} aria-hidden="true" />
                  )}
                  {copiedFull ? "Copied MD" : "Copy Markdown"}
                </button>

                <button
                  type="button"
                  className="mg-btn mg-btn--sm mg-btn--rev"
                  onClick={onGenerate}
                  disabled={loading}
                >
                  {loading ? (
                    <Loader2 size={12} className="mg-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw size={12} strokeWidth={2.2} aria-hidden="true" />
                  )}
                  {loading ? "Synthesizing..." : "Regenerate"}
                </button>
              </>
            )}

            <button
              type="button"
              className="mg-btn mg-btn--sm mg-btn--rev-primary"
              onClick={onClose}
              aria-label="Close briefing"
            >
              <X size={14} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="mg-modal-body">
          {loading ? (
            <div className="mg-empty-box" style={{ margin: 0 }}>
              <Loader2 size={20} className="mg-spin" aria-hidden="true" />
              <h3 className="mg-empty-title" style={{ fontSize: "19px" }}>
                Synthesizing Chapter-by-Chapter Briefing
              </h3>
              <p className="mg-empty-copy">
                Extracting core ideas, mental models, provocations, and tactical takeaways across every chapter...
              </p>
            </div>
          ) : !summary ? (
            <div className="mg-empty-box" style={{ margin: 0 }}>
              <h3 className="mg-empty-title">No Chapter Briefing Generated Yet</h3>
              <p className="mg-empty-copy">
                Generate a structured chapter breakdown categorizing Core Ideas, Mental Models, Tactics, Provocations, Evidence, and anchor quotations.
              </p>
              <button type="button" className="mg-btn mg-btn--primary" onClick={onGenerate}>
                <Zap size={14} strokeWidth={2.2} aria-hidden="true" />
                Generate Chapter Briefing
              </button>
            </div>
          ) : (
            <>
              {/* Executive Overview Hero */}
              <section className="mg-panel">
                <div className="mg-desk-block-head" style={{ flexWrap: "wrap" }}>
                  <span className="mg-note-kind mg-note-kind--verbatim">Executive Essence</span>
                  <div className="mg-field-group">
                    {summary.coreThemes.map((t) => (
                      <span key={t} className="mg-tag-chip">
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    fontFamily: "var(--disp, 'Bodoni Moda', Georgia, serif)",
                    fontSize: "20px",
                    fontWeight: 700,
                    lineHeight: 1.25,
                  }}
                >
                  &ldquo;{summary.oneLiner}&rdquo;
                </div>

                <p className="mg-note-body" style={{ margin: 0, whiteSpace: "pre-line" }}>
                  {summary.executiveSummary}
                </p>

                {summary.macroInfographic && (
                  <VisualArtifactViewer artifact={summary.macroInfographic} />
                )}
              </section>

              {/* Category Filter Strip */}
              <div className="mg-filter-strip">
                <span className="mg-label" style={{ marginBottom: 0 }}>Category:</span>
                <button
                  type="button"
                  className={`mg-cat-pill ${selectedCategory === "ALL" ? "is-active" : ""}`}
                  onClick={() => {
                    playSound.click();
                    setSelectedCategory("ALL");
                  }}
                >
                  All ({allPoints.length})
                </button>
                {(Object.keys(CATEGORY_CONFIG) as PointCategory[]).map((cat) => {
                  const cfg = CATEGORY_CONFIG[cat];
                  const Icon = cfg.Icon;
                  return (
                    <button
                      key={cat}
                      type="button"
                      className={`mg-cat-pill ${cfg.pillClass} ${
                        selectedCategory === cat ? "is-active" : ""
                      }`}
                      onClick={() => {
                        playSound.click();
                        setSelectedCategory(cat);
                      }}
                    >
                      <Icon size={11} strokeWidth={2.2} />
                      {cfg.label} ({categoryCounts[cat] || 0})
                    </button>
                  );
                })}
              </div>

              {/* Chapter Navigator Strip */}
              <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "4px" }}>
                <button
                  type="button"
                  className={`mg-btn mg-btn--sm ${activeChapterFilter === "ALL" ? "mg-btn--primary" : ""}`}
                  onClick={() => setActiveChapterFilter("ALL")}
                >
                  All Chapters ({summary.chapters.length})
                </button>
                {summary.chapters.map((ch) => (
                  <button
                    key={ch.chapterNumber}
                    type="button"
                    className={`mg-btn mg-btn--sm ${
                      activeChapterFilter === ch.chapterNumber ? "mg-btn--primary" : ""
                    }`}
                    onClick={() => setActiveChapterFilter(ch.chapterNumber)}
                  >
                    Ch {ch.chapterNumber}: {ch.chapterTitle.slice(0, 18)}
                    {ch.chapterTitle.length > 18 ? "..." : ""}
                  </button>
                ))}
              </div>

              {/* Chapter Breakdown Cards */}
              <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                {summary.chapters
                  .filter(
                    (ch) =>
                      activeChapterFilter === "ALL" || activeChapterFilter === ch.chapterNumber
                  )
                  .map((ch) => {
                    const filteredPoints =
                      selectedCategory === "ALL"
                        ? ch.points
                        : ch.points.filter((p) => p.category === selectedCategory);

                    return (
                      <section key={ch.chapterNumber} className="mg-panel mg-panel--paper">
                        <div className="mg-note-head" style={{ borderBottom: "1.5px solid var(--border-ink)", paddingBottom: "8px" }}>
                          <div className="mg-field-group">
                            <span className="mg-note-kind mg-note-kind--verbatim tabular-nums">
                              Ch {ch.chapterNumber}
                            </span>
                            <h3 style={{ margin: 0, fontFamily: "var(--display)", fontSize: "18px", fontWeight: 800 }}>
                              {ch.chapterTitle}
                            </h3>
                          </div>
                          <span className="mg-subribbon-meta tabular-nums">
                            {ch.points.length} Points
                          </span>
                        </div>

                        <div className="mg-quote-block" style={{ fontSize: "14.5px" }}>
                          <span className="mg-label">Central Thesis</span>
                          {ch.thesis}
                        </div>

                        {ch.visualArtifact && (
                          <VisualArtifactViewer artifact={ch.visualArtifact} compact />
                        )}

                        {ch.keyQuote && (
                          <blockquote className="mg-quote-block">&ldquo;{ch.keyQuote}&rdquo;</blockquote>
                        )}

                        {filteredPoints.length === 0 ? (
                          <div className="mg-subribbon-meta">
                            No points match &ldquo;{CATEGORY_CONFIG[selectedCategory as PointCategory]?.label}&rdquo;.
                          </div>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            {filteredPoints.map((pt, pIdx) => {
                              const cfg = CATEGORY_CONFIG[pt.category];
                              const Icon = cfg.Icon;
                              const pointKey = `${ch.chapterNumber}-${pIdx}`;
                              const isMinted = mintedPoints[pointKey];
                              const isCopied = copiedPoints[pointKey];

                              return (
                                <div
                                  key={pIdx}
                                  className="mg-panel"
                                  style={{ padding: "12px 14px", gap: "6px" }}
                                >
                                  <div className="mg-note-head">
                                    <span className={`mg-cat-pill ${cfg.pillClass}`}>
                                      <Icon size={10} strokeWidth={2.2} />
                                      {cfg.label}
                                    </span>

                                    <div className="mg-field-group">
                                      <button
                                        type="button"
                                        className={`mg-btn mg-btn--sm ${isCopied ? "mg-btn--mint" : ""}`}
                                        onClick={() => handleCopyPoint(pt, ch.chapterNumber, pIdx)}
                                      >
                                        {isCopied ? (
                                          <Check size={11} strokeWidth={2.2} aria-hidden="true" />
                                        ) : (
                                          <Copy size={11} strokeWidth={2.2} aria-hidden="true" />
                                        )}
                                        {isCopied ? "Copied" : "Copy"}
                                      </button>
                                      <button
                                        type="button"
                                        className={`mg-btn mg-btn--sm ${isMinted ? "mg-btn--mint" : "mg-btn--primary"}`}
                                        disabled={isMinted}
                                        onClick={() =>
                                          handleMintPointAsTil(pt, ch.chapterTitle, ch.chapterNumber, pIdx)
                                        }
                                      >
                                        {isMinted ? (
                                          <Check size={11} strokeWidth={2.2} aria-hidden="true" />
                                        ) : (
                                          <Plus size={11} strokeWidth={2.2} aria-hidden="true" />
                                        )}
                                        {isMinted ? "Minted TIL" : "TIL"}
                                      </button>
                                    </div>
                                  </div>

                                  <div style={{ fontFamily: "var(--body)", fontWeight: 700, fontSize: "14.5px" }}>
                                    {pt.point}
                                  </div>
                                  {pt.detail && <div className="mg-note-body">{pt.detail}</div>}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="mg-field-group" style={{ paddingTop: "8px", borderTop: "1px dashed var(--mg-border-strong)" }}>
                          <span className="mg-note-kind mg-note-kind--verbatim">Takeaway</span>
                          <span className="mg-note-body">{ch.takeaway}</span>
                        </div>
                      </section>
                    );
                  })}
              </div>

              {summary.overallTakeaway && (
                <section className="mg-panel mg-panel--ink">
                  <span className="mg-desk-label">Final Synthesis Takeaway</span>
                  <div style={{ fontFamily: "var(--serif)", fontSize: "16px", lineHeight: 1.55 }}>
                    {summary.overallTakeaway}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
