"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Headphones,
  Loader2,
  Minus,
  Plus,
  Quote,
  Sparkles,
  Tablet,
  Zap,
} from "lucide-react";
import { BookRow, BookStatus, MarginaliaRow } from "@/db/schema";
import { ChapterItem, CoverViewMode, PosterSeries } from "@/lib/marginalia/types";
import { BookCoverFrame } from "./BookCoverFrame";
import { cleanChapterTitle } from "@/lib/marginalia/chapterExtractor";
import { playSound } from "@/lib/sound";

interface ReadingDeskInspectorProps {
  book: BookRow | null;
  totalBooks: number;
  coverMode: CoverViewMode;
  posterSeries: PosterSeries;
  isAlchemizing: boolean;
  onOpenStudio: (book: BookRow) => void;
  onUpdateBook: (updated: BookRow) => void;
  onAlchemize: (book: BookRow) => void;
  onOpenAddModal: () => void;
  onSeedSamples: () => void;
  seeding: boolean;
}

export const ReadingDeskInspector: React.FC<ReadingDeskInspectorProps> = ({
  book,
  totalBooks,
  coverMode,
  posterSeries,
  isAlchemizing,
  onOpenStudio,
  onUpdateBook,
  onAlchemize,
  onOpenAddModal,
  onSeedSamples,
  seeding,
}) => {
  const [notes, setNotes] = useState<MarginaliaRow[]>([]);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);

  const [quickKind, setQuickKind] = useState<"VERBATIM" | "THOUGHT">("VERBATIM");
  const [quickText, setQuickText] = useState("");
  const [quickLoc, setQuickLoc] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchBookDeskData = useCallback(async (bookId: string) => {
    setLoadingNotes(true);
    try {
      const [notesRes, chapRes] = await Promise.all([
        fetch(`/api/books/${bookId}/marginalia`),
        fetch(`/api/books/${bookId}/chapters`),
      ]);
      if (notesRes.ok) {
        const data = await notesRes.json();
        setNotes(Array.isArray(data) ? data : []);
      }
      if (chapRes.ok) {
        const ch = await chapRes.json();
        setChapters(Array.isArray(ch) ? ch : []);
      }
    } catch {
      // ignore transient network errors on quick inspector fetch
    } finally {
      setLoadingNotes(false);
    }
  }, []);

  useEffect(() => {
    if (!book?.id) {
      setNotes([]);
      setChapters([]);
      return;
    }
    setQuickText("");
    setQuickLoc("");
    fetchBookDeskData(book.id);
  }, [book?.id, fetchBookDeskData]);

  const handleStatusChange = async (newStatus: BookStatus) => {
    if (!book || book.status === newStatus) return;
    playSound.click();
    const optimistic: BookRow = {
      ...book,
      status: newStatus,
      currentChapter:
        newStatus === "FINISHED" ? book.totalChapters : book.currentChapter,
    };
    onUpdateBook(optimistic);

    try {
      const res = await fetch(`/api/books/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        const updated = await res.json();
        onUpdateBook(updated);
      }
    } catch {
      // optimistic state stays visible
    }
  };

  const handleStepChapter = async (newChapter: number) => {
    if (!book) return;
    const bounded = Math.max(1, Math.min(book.totalChapters || 1, newChapter));
    if (bounded === (book.currentChapter || 1)) return;
    playSound.click();
    onUpdateBook({ ...book, currentChapter: bounded });

    try {
      const res = await fetch(`/api/books/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentChapter: bounded }),
      });
      if (res.ok) {
        const updated = await res.json();
        onUpdateBook(updated);
      }
    } catch {
      // ignore
    }
  };

  const handleBindQuickNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book || !quickText.trim()) return;
    setSubmitting(true);
    playSound.click();

    try {
      const payload =
        quickKind === "VERBATIM"
          ? {
              kind: "VERBATIM",
              quote: quickText.trim(),
              chapter: book.currentChapter || 1,
              page: book.format !== "AUDIO" ? quickLoc.trim() || undefined : undefined,
              timestamp:
                book.format === "AUDIO" ? quickLoc.trim() || undefined : undefined,
            }
          : {
              kind: "THOUGHT",
              note: quickText.trim(),
              chapter: book.currentChapter || 1,
              page: book.format !== "AUDIO" ? quickLoc.trim() || undefined : undefined,
              timestamp:
                book.format === "AUDIO" ? quickLoc.trim() || undefined : undefined,
            };

      const res = await fetch(`/api/books/${book.id}/marginalia`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const created: MarginaliaRow = await res.json();
        setNotes((prev) => [created, ...prev]);
        setQuickText("");
        setQuickLoc("");
        playSound.fileIt();
      }
    } catch {
      // ignore
    } finally {
      setSubmitting(false);
    }
  };

  if (!book) {
    return (
      <aside className="mg-desk-pane" aria-label="Reading Desk">
        <div className="mg-desk-head">
          <span className="mg-desk-label">Live Reading Desk</span>
          <span className="mg-desk-readout tabular-nums">{totalBooks} Volumes</span>
        </div>

        <div className="mg-desk-block" style={{ borderTop: "none", paddingTop: 0 }}>
          <h2 className="mg-desk-book-title">Select or Bind a Volume</h2>
          <p className="mg-desk-note-body">
            Click any book in the catalog to inspect chapter pacing, bind marginalia passages, or enter the full Ghost Reader and OCR studio.
          </p>
        </div>

        <div className="mg-field-group">
          <button
            type="button"
            className="mg-btn mg-btn--rev-primary"
            onClick={onOpenAddModal}
          >
            <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
            Bind New Volume
          </button>

          {totalBooks === 0 && (
            <button
              type="button"
              className="mg-btn mg-btn--rev"
              onClick={onSeedSamples}
              disabled={seeding}
            >
              <Zap size={14} strokeWidth={2.2} aria-hidden="true" />
              {seeding ? "Stocking..." : "Load 8 Editorial Volumes"}
            </button>
          )}
        </div>
      </aside>
    );
  }

  const totalCh = book.totalChapters || 1;
  const currentCh = book.currentChapter || 1;
  const progressPct =
    book.status === "FINISHED"
      ? 100
      : book.status === "UNSTARTED"
      ? 0
      : Math.min(100, Math.round((currentCh / totalCh) * 100));

  const currentChapterObj = chapters.find((c) => c.number === currentCh);
  const currentChapterName = currentChapterObj
    ? cleanChapterTitle(currentChapterObj.title)
    : null;

  return (
    <aside className="mg-desk-pane" aria-label="Live Reading Desk">
      {/* Status Switcher & Full Studio Action */}
      <div className="mg-desk-head">
        <div className="mg-desk-status-row" role="group" aria-label="Volume Status">
          {(["READING", "UNSTARTED", "FINISHED"] as BookStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              className={`mg-desk-status-btn ${book.status === st ? "is-active" : ""}`}
              onClick={() => handleStatusChange(st)}
            >
              {st === "READING" ? "Reading" : st === "UNSTARTED" ? "Queue" : "Done"}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="mg-btn mg-btn--sm mg-btn--rev-primary"
          onClick={() => {
            playSound.click();
            onOpenStudio(book);
          }}
        >
          Open Full Studio
          <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>

      {/* Selected Volume Cover + Identity */}
      <div className="mg-desk-hero">
        <div className="mg-desk-cover-col">
          <BookCoverFrame
            book={book}
            viewMode={coverMode}
            posterSeries={posterSeries}
            isAlchemizing={isAlchemizing}
            onAlchemize={onAlchemize}
          />
          {coverMode !== "dream" && (
            <button
              type="button"
              className="mg-btn mg-btn--sm mg-btn--rev"
              onClick={() => onAlchemize(book)}
              disabled={isAlchemizing}
              style={{ width: "100%" }}
            >
              {isAlchemizing ? (
                <Loader2 size={11} className="mg-spin" aria-hidden="true" />
              ) : (
                <Sparkles size={11} strokeWidth={2.2} aria-hidden="true" />
              )}
              {isAlchemizing ? "Painting..." : "Dream Cover"}
            </button>
          )}
        </div>

        <div style={{ minWidth: 0 }}>
          <h2 className="mg-desk-book-title">{book.title}</h2>
          <div className="mg-desk-book-author">by {book.author}</div>

          <div className="mg-desk-meta-tags">
            <span className="mg-desk-chip">
              {book.format === "AUDIO" ? (
                <Headphones size={10} strokeWidth={2.2} aria-hidden="true" />
              ) : book.format === "EBOOK" ? (
                <Tablet size={10} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <BookOpen size={10} strokeWidth={2.2} aria-hidden="true" />
              )}
              {book.format}
            </span>
            <span className="mg-desk-chip tabular-nums">
              {notes.length} {notes.length === 1 ? "Note" : "Notes"}
            </span>
            {book.summary && <span className="mg-desk-chip">Briefing Ready</span>}
          </div>
        </div>
      </div>

      {/* Live Chapter Scrubber */}
      <div className="mg-desk-block">
        <div className="mg-desk-block-head">
          <span className="mg-desk-label">Chapter Progress</span>
          <span className="mg-desk-readout tabular-nums">
            Ch {currentCh} / {totalCh} · {progressPct}%
          </span>
        </div>

        {currentChapterName && (
          <div className="mg-desk-ch-title">&ldquo;{currentChapterName}&rdquo;</div>
        )}

        <div className="mg-stepper-row">
          <button
            type="button"
            className="mg-btn mg-btn--sm mg-btn--rev"
            disabled={currentCh <= 1}
            onClick={() => handleStepChapter(currentCh - 1)}
            aria-label="Previous chapter"
          >
            <Minus size={13} strokeWidth={2.2} />
          </button>

          <input
            type="range"
            className="mg-range"
            min={1}
            max={totalCh}
            value={currentCh}
            onChange={(e) => handleStepChapter(parseInt(e.target.value, 10))}
            aria-label="Chapter progress slider"
          />

          <button
            type="button"
            className="mg-btn mg-btn--sm mg-btn--rev"
            disabled={currentCh >= totalCh}
            onClick={() => handleStepChapter(currentCh + 1)}
            aria-label="Next chapter"
          >
            <Plus size={13} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {/* Inline Quick Marginalia Composer */}
      <form className="mg-desk-block" onSubmit={handleBindQuickNote}>
        <div className="mg-desk-block-head">
          <span className="mg-desk-label">Quick Marginalia Note</span>
          <div className="mg-desk-tabs">
            <button
              type="button"
              className={`mg-desk-tab ${quickKind === "VERBATIM" ? "is-active" : ""}`}
              onClick={() => setQuickKind("VERBATIM")}
            >
              <Quote size={10} strokeWidth={2.2} aria-hidden="true" />
              Quote
            </button>
            <button
              type="button"
              className={`mg-desk-tab ${quickKind === "THOUGHT" ? "is-active" : ""}`}
              onClick={() => setQuickKind("THOUGHT")}
            >
              Thought
            </button>
          </div>
        </div>

        <textarea
          className="mg-rev-textarea"
          rows={2}
          value={quickText}
          onChange={(e) => setQuickText(e.target.value)}
          placeholder={
            quickKind === "VERBATIM"
              ? `Bind a passage from Chapter ${currentCh}...`
              : `Jot a synthesis note for Chapter ${currentCh}...`
          }
          required
        />

        <div className="mg-field-group" style={{ justifyContent: "space-between" }}>
          <input
            type="text"
            className="mg-rev-input"
            value={quickLoc}
            onChange={(e) => setQuickLoc(e.target.value)}
            placeholder={book.format === "AUDIO" ? "Timestamp 00:42:10" : "Page #"}
            style={{ maxWidth: "155px" }}
          />
          <button
            type="submit"
            className="mg-btn mg-btn--sm mg-btn--rev-primary"
            disabled={submitting || !quickText.trim()}
          >
            <Plus size={12} strokeWidth={2.2} aria-hidden="true" />
            {submitting ? "Binding..." : "Bind Note"}
          </button>
        </div>
      </form>

      {/* Recent Bound Marginalia Preview */}
      <div className="mg-desk-block">
        <div className="mg-desk-block-head">
          <span className="mg-desk-label">Recent Bound Marginalia</span>
          <button
            type="button"
            className="mg-btn mg-btn--sm mg-btn--rev"
            onClick={() => onOpenStudio(book)}
          >
            All Notes &amp; OCR
            <ArrowUpRight size={11} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        {loadingNotes ? (
          <div className="mg-desk-label">Loading marginalia...</div>
        ) : notes.length === 0 ? (
          <div className="mg-desk-note-item">
            <div className="mg-desk-note-body">
              No marginalia recorded yet. Bind a passage above or open the full studio for OCR page snap and Ghost Reader sparring.
            </div>
          </div>
        ) : (
          <div className="mg-desk-note-list">
            {notes.slice(0, 3).map((item) => (
              <div key={item.id} className="mg-desk-note-item">
                <div className="mg-desk-note-meta tabular-nums">
                  <span>
                    {item.kind} · Ch {item.chapter}
                  </span>
                  <span>
                    {item.page ? `P. ${item.page}` : item.timestamp || ""}
                  </span>
                </div>
                {item.quote && (
                  <div className="mg-desk-note-quote">&ldquo;{item.quote}&rdquo;</div>
                )}
                {item.note && <div className="mg-desk-note-body">{item.note}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
