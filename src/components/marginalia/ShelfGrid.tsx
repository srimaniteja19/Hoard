"use client";

import React from "react";
import { ArrowUpRight, BookOpen, CheckCircle2, Clock, Plus } from "lucide-react";
import { BookRow } from "@/db/schema";
import { CoverViewMode, PosterSeries } from "@/lib/marginalia/types";
import { BookCoverFrame } from "./BookCoverFrame";
import { playSound } from "@/lib/sound";

export type ShelfStatusFilter = "ALL" | "READING" | "UNSTARTED" | "FINISHED";

interface ShelfGridProps {
  books: BookRow[];
  statusFilter: ShelfStatusFilter;
  coverMode: CoverViewMode;
  posterSeries?: PosterSeries;
  selectedBookId?: string | null;
  alchemizingIds?: Record<string, boolean>;
  onSelectBook: (book: BookRow) => void;
  onOpenStudio: (book: BookRow) => void;
  onOpenAddModal: (defaultStatus?: "READING" | "UNSTARTED" | "FINISHED") => void;
  onTryResolveCover: (book: BookRow) => void;
  onAlchemizeBook?: (book: BookRow) => void;
}

export const ShelfGrid: React.FC<ShelfGridProps> = ({
  books,
  statusFilter,
  coverMode,
  posterSeries = "daylight",
  selectedBookId,
  alchemizingIds = {},
  onSelectBook,
  onOpenStudio,
  onOpenAddModal,
  onTryResolveCover,
  onAlchemizeBook,
}) => {
  const readingBooks = books.filter((b) => b.status === "READING");
  const unstartedBooks = books.filter((b) => b.status === "UNSTARTED");
  const finishedBooks = books.filter((b) => b.status === "FINISHED");

  const getProgressPercent = (b: BookRow) => {
    const total = b.totalChapters || 1;
    const current = b.currentChapter || 1;
    if (b.status === "FINISHED") return 100;
    if (b.status === "UNSTARTED") return 0;
    return Math.min(100, Math.round((current / total) * 100));
  };

  const renderTier = (
    title: string,
    tierIcon: React.ReactNode,
    tierBooks: BookRow[],
    addStatus: "READING" | "UNSTARTED" | "FINISHED",
    showAddTile = true
  ) => {
    return (
      <section className="mg-tier">
        <header className="mg-tier-head">
          <div className="mg-tier-title-wrap">
            {tierIcon}
            <h2 className="mg-tier-title">{title}</h2>
          </div>
          <span className="mg-tier-meta tabular-nums">
            {tierBooks.length} {tierBooks.length === 1 ? "Volume" : "Volumes"}
          </span>
        </header>

        <div className="mg-specimen-grid">
          {tierBooks.map((book) => {
            const pct = getProgressPercent(book);
            const isSelected = selectedBookId === book.id;

            return (
              <article
                key={book.id}
                className={`mg-book-cell ${isSelected ? "is-selected" : ""}`}
                tabIndex={0}
                onClick={() => {
                  playSound.click();
                  onSelectBook(book);
                }}
                onDoubleClick={() => {
                  playSound.click();
                  onOpenStudio(book);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectBook(book);
                  }
                }}
                aria-current={isSelected ? "true" : undefined}
              >
                <div className="mg-book-cell-top">
                  <BookCoverFrame
                    book={book}
                    viewMode={coverMode}
                    posterSeries={posterSeries}
                    isAlchemizing={Boolean(alchemizingIds[book.id])}
                    onTryResolve={onTryResolveCover}
                    onAlchemize={onAlchemizeBook}
                  />
                </div>

                <div className="mg-book-meta">
                  <div className="mg-book-title-row">
                    <div className="mg-book-title">{book.title}</div>
                    <button
                      type="button"
                      className="mg-book-open-chip"
                      onClick={(e) => {
                        e.stopPropagation();
                        playSound.click();
                        onOpenStudio(book);
                      }}
                      title={`Open ${book.title} Studio`}
                      aria-label={`Open full studio for ${book.title}`}
                    >
                      <ArrowUpRight size={13} strokeWidth={2.2} />
                    </button>
                  </div>
                  <div className="mg-book-author">{book.author}</div>

                  <div className="mg-book-foot">
                    <div className="mg-book-stats tabular-nums">
                      <span>
                        Ch {book.currentChapter || 1}/{book.totalChapters || 1} · {book.format}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="mg-book-progress-track" aria-hidden="true">
                      <div
                        className="mg-book-progress-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {showAddTile && (
            <button
              type="button"
              className="mg-book-cell mg-book-cell--new"
              onClick={() => {
                playSound.click();
                onOpenAddModal(addStatus);
              }}
            >
              <div className="mg-book-new-box">
                <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
                <span>Bind {addStatus === "READING" ? "Active" : addStatus === "UNSTARTED" ? "Queued" : "Archived"}</span>
              </div>
            </button>
          )}
        </div>
      </section>
    );
  };

  return (
    <div>
      {(statusFilter === "ALL" || statusFilter === "READING") &&
        renderTier(
          "Currently Reading",
          <BookOpen size={16} strokeWidth={2.2} aria-hidden="true" />,
          readingBooks,
          "READING",
          true
        )}

      {(statusFilter === "ALL" || statusFilter === "UNSTARTED") &&
        renderTier(
          "Queue & Up Next",
          <Clock size={16} strokeWidth={2.2} aria-hidden="true" />,
          unstartedBooks,
          "UNSTARTED",
          true
        )}

      {(statusFilter === "ALL" || statusFilter === "FINISHED") &&
        renderTier(
          "Finished & Archived",
          <CheckCircle2 size={16} strokeWidth={2.2} aria-hidden="true" />,
          finishedBooks,
          "FINISHED",
          true
        )}
    </div>
  );
};
