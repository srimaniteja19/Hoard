"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  ExternalLink,
  FileText,
  Pencil,
  Quote,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { SeedCourse, SeedCourseLesson } from "@/lib/notebooks/seedData";
import type { ThemeTokens } from "@/lib/notebooks/theme";
import { isSameId } from "@/lib/notebooks/storage";
import {
  extractBlockPlainText,
  resolveWorkbenchTab,
  SplitPaneMode,
  WorkbenchTab,
} from "@/lib/notebooks/workbench";

interface WorkbenchSplitPaneProps {
  mode: SplitPaneMode;
  courses: SeedCourse[];
  activeCourse: SeedCourse;
  activeLesson: SeedCourseLesson;
  compareTab: WorkbenchTab | null;
  tokens: ThemeTokens;
  isAnalyzingGaps: boolean;
  onChangeMode: (mode: SplitPaneMode) => void;
  onSelectCompareLesson: (tab: WorkbenchTab) => void;
  onSwapPanes: () => void;
  onOpenCompareInEditor: (tab: WorkbenchTab) => void;
  onSaveTranscript: (text: string) => void;
  onConvertTranscriptToNotes: (text: string) => void;
  onAnalyzeGaps: (text: string) => void;
  onInsertQuoteToActive: (quoteText: string, attribution: string) => void;
  onClose: () => void;
}

function isSafeHttp(url?: string | null): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

/**
 * Left-hand Reference Pane for the Obsidian Research Workbench:
 * displays either the active lecture's transcript (searchable + editable + one-click Quote)
 * or a clean read-only view of any sister/cross-course lesson side-by-side with your synthesis editor.
 */
export const WorkbenchSplitPane: React.FC<WorkbenchSplitPaneProps> = ({
  mode,
  courses,
  activeCourse,
  activeLesson,
  compareTab,
  tokens,
  isAnalyzingGaps,
  onChangeMode,
  onSelectCompareLesson,
  onSwapPanes,
  onOpenCompareInEditor,
  onSaveTranscript,
  onConvertTranscriptToNotes,
  onAnalyzeGaps,
  onInsertQuoteToActive,
  onClose,
}) => {
  const savedTranscript = activeLesson.transcript?.text || "";
  const [editingTranscript, setEditingTranscript] = useState<boolean>(false);
  const [transcriptDraft, setTranscriptDraft] = useState<string>(savedTranscript);
  const [transcriptFilter, setTranscriptFilter] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Keep draft synced when switching lessons unless user is mid-edit.
  React.useEffect(() => {
    setTranscriptDraft(savedTranscript);
    setEditingTranscript(false);
    setTranscriptFilter("");
  }, [activeLesson.id, savedTranscript]);

  const resolvedCompare = useMemo(() => {
    if (!compareTab) return null;
    return resolveWorkbenchTab(courses, compareTab);
  }, [courses, compareTab]);

  const transcriptSegments = useMemo(() => {
    const raw = savedTranscript.trim();
    if (!raw) return [];
    const paras = raw
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);
    const items = paras.length > 1 ? paras : raw.split(/\n/).map((s) => s.trim()).filter(Boolean);
    const q = transcriptFilter.trim().toLowerCase();
    if (!q) return items;
    return items.filter((seg) => seg.toLowerCase().includes(q));
  }, [savedTranscript, transcriptFilter]);

  const triggerQuote = (id: string, text: string, attribution: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onInsertQuoteToActive(trimmed, attribution);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400);
  };

  return (
    <aside
      className="nb-wb-split-ref no-print"
      aria-label="Split reference pane"
      style={{
        background: tokens.sidebarBg,
        color: tokens.textPrimary,
        borderRight: `1px solid ${tokens.borderPrimary}`,
      }}
    >
      {/* Reference Pane Header */}
      <div
        className="nb-wb-ref-header"
        style={{
          background: tokens.cardBg,
          borderBottom: `1px solid ${tokens.borderSubtle}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0, flexWrap: "wrap" }}>
          <span
            style={{
              fontFamily: "var(--mono, monospace)",
              fontSize: "9px",
              fontWeight: 800,
              letterSpacing: "0.12em",
              padding: "2px 6px",
              border: `1px solid ${tokens.borderPrimary}`,
              background: tokens.sidebarBg,
              color: tokens.textPrimary,
            }}
          >
            {mode === "transcript" ? "SOURCE · TRANSCRIPT" : "REFERENCE · LESSON"}
          </span>

          {mode === "transcript" && activeLesson.lessonUrl && isSafeHttp(activeLesson.lessonUrl) && (
            <a
              href={activeLesson.lessonUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                fontFamily: "var(--mono, monospace)",
                fontSize: "9px",
                fontWeight: 700,
                color: tokens.linkColor,
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
              }}
            >
              <ExternalLink size={10} />
              <span>OPEN LECTURE</span>
            </a>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {mode === "lesson" && resolvedCompare && (
            <>
              <button
                type="button"
                className="nb-wb-mini-btn"
                onClick={onSwapPanes}
                title="Swap reference lesson with active synthesis note"
                style={{ borderColor: tokens.borderSubtle, color: tokens.textPrimary }}
              >
                <ArrowLeftRight size={11} />
                <span>SWAP</span>
              </button>
              <button
                type="button"
                className="nb-wb-mini-btn"
                onClick={() =>
                  onOpenCompareInEditor({
                    courseId: resolvedCompare.course.id,
                    lessonId: resolvedCompare.lesson.id,
                  })
                }
                title="Open this reference lesson in the active editor"
                style={{ borderColor: tokens.borderSubtle, color: tokens.textPrimary }}
              >
                <ArrowUpRight size={11} />
                <span>EDIT</span>
              </button>
            </>
          )}
          <button
            type="button"
            className="nb-wb-mini-btn"
            onClick={onClose}
            aria-label="Close split reference pane"
            title="Close split pane"
            style={{ borderColor: tokens.borderSubtle, color: tokens.textMuted }}
          >
            <X size={12} />
          </button>
        </div>
      </div>

      {/* Reference Body */}
      <div className="nb-wb-ref-scroll">
        {mode === "transcript" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
              <div>
                <div
                  style={{
                    fontFamily: "var(--mono, monospace)",
                    fontSize: "9px",
                    fontWeight: 700,
                    letterSpacing: "0.12em",
                    color: tokens.textMuted,
                  }}
                >
                  ACTIVE LESSON SOURCE
                </div>
                <h3
                  style={{
                    margin: "2px 0 0",
                    fontFamily: "var(--display, sans-serif)",
                    fontSize: "17px",
                    fontWeight: 800,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {activeLesson.title}
                </h3>
              </div>

              {savedTranscript && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <button
                    type="button"
                    className="nb-wb-mini-btn"
                    onClick={() => setEditingTranscript((prev) => !prev)}
                    style={{ borderColor: tokens.borderPrimary, color: tokens.textPrimary }}
                  >
                    <Pencil size={10} />
                    <span>{editingTranscript ? "VIEW" : "EDIT"}</span>
                  </button>
                  <button
                    type="button"
                    className="nb-wb-mini-btn"
                    disabled={isAnalyzingGaps}
                    onClick={() => onAnalyzeGaps(savedTranscript)}
                    style={{ borderColor: tokens.borderPrimary, color: tokens.textPrimary }}
                  >
                    <Search size={10} />
                    <span>{isAnalyzingGaps ? "CHECKING…" : "GAPS"}</span>
                  </button>
                  <button
                    type="button"
                    className="nb-wb-mini-btn"
                    disabled={isAnalyzingGaps}
                    onClick={() => onConvertTranscriptToNotes(savedTranscript)}
                    style={{
                      borderColor: tokens.borderPrimary,
                      background: tokens.textPrimary,
                      color: tokens.cardBg,
                    }}
                  >
                    <Sparkles size={10} />
                    <span>DRAFT DIFF</span>
                  </button>
                </div>
              )}
            </div>

            {!savedTranscript || editingTranscript ? (
              <div
                style={{
                  border: `1px solid ${tokens.borderPrimary}`,
                  background: tokens.cardBg,
                  padding: "12px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--mono, monospace)",
                    fontSize: "10px",
                    color: tokens.textSecondary,
                    lineHeight: 1.5,
                  }}
                >
                  Paste a lecture transcript, article excerpt, or slide text for <strong>{activeLesson.title}</strong>. Keep it pinned here while you synthesize in your own words on the right.
                </div>
                <textarea
                  className="nb-mobile-16px"
                  rows={10}
                  value={transcriptDraft}
                  onChange={(e) => setTranscriptDraft(e.target.value)}
                  placeholder="Paste lecture transcript or reading excerpt here…"
                  style={{
                    width: "100%",
                    padding: "10px",
                    fontFamily: "var(--mono, monospace)",
                    fontSize: "11.5px",
                    lineHeight: 1.55,
                    border: `1px solid ${tokens.borderSubtle}`,
                    background: tokens.sidebarBg,
                    color: tokens.textPrimary,
                    resize: "vertical",
                  }}
                />
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="nb-wb-mini-btn"
                      onClick={() => onChangeMode("lesson")}
                      style={{ borderColor: tokens.borderSubtle, color: tokens.textSecondary }}
                    >
                      <FileText size={10} />
                      <span>COMPARE A LESSON INSTEAD</span>
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    {savedTranscript && (
                      <button
                        type="button"
                        className="nb-wb-mini-btn"
                        onClick={() => {
                          setTranscriptDraft(savedTranscript);
                          setEditingTranscript(false);
                        }}
                        style={{ borderColor: tokens.borderSubtle, color: tokens.textSecondary }}
                      >
                        CANCEL
                      </button>
                    )}
                    <button
                      type="button"
                      className="nb-wb-mini-btn"
                      disabled={!transcriptDraft.trim()}
                      onClick={() => {
                        onSaveTranscript(transcriptDraft.trim());
                        setEditingTranscript(false);
                      }}
                      style={{
                        borderColor: tokens.borderPrimary,
                        background: tokens.textPrimary,
                        color: tokens.cardBg,
                        opacity: transcriptDraft.trim() ? 1 : 0.45,
                      }}
                    >
                      SAVE TRANSCRIPT
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <input
                  type="text"
                  className="nb-mobile-16px"
                  value={transcriptFilter}
                  onChange={(e) => setTranscriptFilter(e.target.value)}
                  placeholder="Filter transcript passages…"
                  aria-label="Filter transcript passages"
                  style={{
                    width: "100%",
                    padding: "7px 10px",
                    fontFamily: "var(--mono, monospace)",
                    fontSize: "11px",
                    border: `1px solid ${tokens.borderPrimary}`,
                    background: tokens.cardBg,
                    color: tokens.textPrimary,
                  }}
                />
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {transcriptSegments.length === 0 ? (
                    <div
                      style={{
                        padding: "16px",
                        border: `1px solid ${tokens.borderSubtle}`,
                        background: tokens.cardBg,
                        fontFamily: "var(--mono, monospace)",
                        fontSize: "11px",
                        color: tokens.textMuted,
                      }}
                    >
                      No transcript passages match &ldquo;{transcriptFilter}&rdquo;.
                    </div>
                  ) : (
                    transcriptSegments.map((seg, idx) => {
                      const key = `t-${idx}`;
                      return (
                        <div
                          key={key}
                          className="nb-wb-ref-card"
                          style={{
                            border: `1px solid ${tokens.borderSubtle}`,
                            background: tokens.cardBg,
                          }}
                        >
                          <p
                            style={{
                              margin: 0,
                              fontSize: "12.5px",
                              lineHeight: 1.6,
                              color: tokens.textPrimary,
                            }}
                          >
                            {seg}
                          </p>
                          <div style={{ marginTop: "8px", display: "flex", justifyContent: "flex-end" }}>
                            <button
                              type="button"
                              className="nb-wb-mini-btn"
                              onClick={() => triggerQuote(key, seg, `${activeLesson.title} (Transcript)`)}
                              style={{ borderColor: tokens.borderSubtle, color: tokens.textSecondary }}
                            >
                              <Quote size={10} />
                              <span>{copiedId === key ? "QUOTED →" : "QUOTE →"}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          /* COMPARE LESSON MODE */
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <label
                htmlFor="nb-wb-compare-select"
                style={{
                  fontFamily: "var(--mono, monospace)",
                  fontSize: "9px",
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  color: tokens.textMuted,
                }}
              >
                COMPARE WITH LESSON
              </label>
              <select
                id="nb-wb-compare-select"
                value={resolvedCompare ? `${resolvedCompare.course.id}::${resolvedCompare.lesson.id}` : ""}
                onChange={(e) => {
                  const [cId, lId] = e.target.value.split("::");
                  if (cId && lId) onSelectCompareLesson({ courseId: cId, lessonId: lId });
                }}
                style={{
                  width: "100%",
                  padding: "7px 9px",
                  fontFamily: "var(--mono, monospace)",
                  fontSize: "11px",
                  fontWeight: 700,
                  border: `1px solid ${tokens.borderPrimary}`,
                  background: tokens.cardBg,
                  color: tokens.textPrimary,
                }}
              >
                {/* Current Course First */}
                <optgroup label={`${activeCourse.title} (Current Course)`}>
                  {activeCourse.modules.flatMap((m) =>
                    m.lessons.map((les) => (
                      <option
                        key={`${activeCourse.id}::${les.id}`}
                        value={`${activeCourse.id}::${les.id}`}
                        disabled={isSameId(les.id, activeLesson.id)}
                      >
                        {les.title}
                        {isSameId(les.id, activeLesson.id) ? " (Active)" : ""}
                      </option>
                    ))
                  )}
                </optgroup>
                {courses
                  .filter((c) => !isSameId(c.id, activeCourse.id))
                  .map((c) => (
                    <optgroup key={c.id} label={c.title}>
                      {c.modules.flatMap((m) =>
                        m.lessons.map((les) => (
                          <option key={`${c.id}::${les.id}`} value={`${c.id}::${les.id}`}>
                            {les.title}
                          </option>
                        ))
                      )}
                    </optgroup>
                  ))}
              </select>
            </div>

            {!resolvedCompare ? (
              <div
                style={{
                  padding: "18px",
                  border: `1px solid ${tokens.borderSubtle}`,
                  background: tokens.cardBg,
                  fontFamily: "var(--mono, monospace)",
                  fontSize: "11px",
                  color: tokens.textMuted,
                }}
              >
                No other lessons available to compare yet.
              </div>
            ) : (
              <div
                style={{
                  border: `1px solid ${tokens.borderPrimary}`,
                  background: tokens.cardBg,
                  padding: "16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div style={{ borderBottom: `1px solid ${tokens.borderSubtle}`, paddingBottom: "10px" }}>
                  <div
                    style={{
                      fontFamily: "var(--mono, monospace)",
                      fontSize: "9px",
                      fontWeight: 700,
                      letterSpacing: "0.1em",
                      color: tokens.textMuted,
                    }}
                  >
                    {resolvedCompare.course.title.toUpperCase()} · {resolvedCompare.wordCount} WORDS
                  </div>
                  <h3
                    style={{
                      margin: "4px 0 0",
                      fontFamily: "var(--display, sans-serif)",
                      fontSize: "19px",
                      fontWeight: 800,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {resolvedCompare.lesson.title}
                  </h3>
                </div>

                {(resolvedCompare.lesson.blocks || []).length === 0 ? (
                  <div
                    style={{
                      padding: "14px",
                      border: `1px dashed ${tokens.borderSubtle}`,
                      fontFamily: "var(--mono, monospace)",
                      fontSize: "11px",
                      color: tokens.textMuted,
                    }}
                  >
                    {resolvedCompare.lesson.watched
                      ? "Watched without written notes yet. Click EDIT above to synthesize this lesson."
                      : "This lesson has no written blocks yet."}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {(resolvedCompare.lesson.blocks || []).map((block) => {
                      if (block.type === "divider") {
                        return (
                          <hr
                            key={block.id}
                            style={{ border: 0, borderTop: `1px solid ${tokens.borderSubtle}`, margin: "4px 0" }}
                          />
                        );
                      }
                      const plain = extractBlockPlainText(block);
                      if (!plain) return null;

                      const isHeading = block.type === "heading";
                      const isCode = block.type === "code";
                      const isCallout = block.type === "callout";
                      return (
                        <div
                          key={block.id}
                          style={{
                            padding: isCallout || isCode ? "10px 12px" : "4px 0",
                            borderLeft: isHeading
                              ? `3px solid ${tokens.highlightBorder}`
                              : isCallout
                              ? `3px solid ${tokens.borderPrimary}`
                              : isCode
                              ? `3px solid ${tokens.linkColor}`
                              : "none",
                            paddingLeft: isHeading ? "10px" : isCallout || isCode ? "12px" : 0,
                            background: isCallout || isCode ? tokens.sidebarBg : "transparent",
                          }}
                        >
                          {isCallout && (
                            <div
                              style={{
                                fontFamily: "var(--mono, monospace)",
                                fontSize: "9px",
                                fontWeight: 800,
                                letterSpacing: "0.1em",
                                color: tokens.textMuted,
                                marginBottom: "4px",
                                textTransform: "uppercase",
                              }}
                            >
                              {block.kind}
                            </div>
                          )}
                          <div
                            style={{
                              fontFamily: isHeading
                                ? "var(--display, sans-serif)"
                                : isCode
                                ? "var(--mono, monospace)"
                                : "inherit",
                              fontSize: isHeading ? "15px" : isCode ? "11.5px" : "13.5px",
                              fontWeight: isHeading ? 700 : 400,
                              lineHeight: 1.58,
                              whiteSpace: isCode ? "pre-wrap" : "pre-line",
                              color: tokens.textPrimary,
                            }}
                          >
                            {plain}
                          </div>
                          {!isHeading && (
                            <div style={{ marginTop: "4px", display: "flex", justifyContent: "flex-end" }}>
                              <button
                                type="button"
                                className="nb-wb-mini-btn"
                                onClick={() => triggerQuote(block.id, plain, resolvedCompare.lesson.title)}
                                style={{ borderColor: tokens.borderSubtle, color: tokens.textMuted }}
                              >
                                <Quote size={9} />
                                <span>{copiedId === block.id ? "QUOTED →" : "QUOTE →"}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
