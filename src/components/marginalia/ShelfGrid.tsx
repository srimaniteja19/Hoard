"use client";

import React from "react";
import { ArrowRight, Minus, Plus } from "lucide-react";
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
  alchemizingIds?: Record<string, boolean>;
  onOpenStudio: (book: BookRow) => void;
  onStepChapter: (book: BookRow, nextChapter: number) => void;
  onTryResolveCover: (book: BookRow) => void;
  onAlchemizeBook?: (book: BookRow) => void;
}

export const ShelfGrid: React.FC<ShelfGridProps> = ({
  books,
  statusFilter,
  coverMode,
  posterSeries = "daylight",
  alchemizingIds = {},
  onOpenStudio,
  onStepChapter,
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

  const showActiveStrip =
    (statusFilter === "ALL" || statusFilter === "READING") && readingBooks.length > 0;

  const wallBooks =
    statusFilter === "ALL"
      ? readingBooks.length > 0
        ? [...unstartedBooks, ...finishedBooks]
        : books
      : statusFilter === "UNSTARTED"
      ? unstartedBooks
      : statusFilter === "FINISHED"
      ? finishedBooks
      : [];

  const wallHeading =
    statusFilter === "ALL"
      ? readingBooks.length > 0
        ? "Library Archive & Queue"
        : "All Volumes"
      : statusFilter === "UNSTARTED"
      ? "Queue & Up Next"
      : "Finished & Archived";

  return (
    <div>
      {/* 1. Slim Horizontal Active Strip (Currently Reading only) */}
      {showActiveStrip && (
        <section className="mg-active-section" aria-label="Currently reading">
          <div className="mg-section-head">
            <h2 className="mg-section-title">On Desk · Currently Reading</h2>
            <span className="mg-section-meta tabular-nums">
              {readingBooks.length} active
            </span>
          </div>

          <div className="mg-active-grid">
            {readingBooks.map((book) => {
              const totalCh = book.totalChapters || 1;
              const currentCh = book.currentChapter || 1;
              const pct = getProgressPercent(book);

              return (
                <article
                  key={book.id}
                  className="mg-active-card"
                  onClick={() => {
                    playSound.click();
                    onOpenStudio(book);
                  }}
                >
                  <div className="mg-active-cover">
                    <BookCoverFrame
                      book={book}
                      viewMode={coverMode}
                      posterSeries={posterSeries}
                      isAlchemizing={Boolean(alchemizingIds[book.id])}
                      onTryResolve={onTryResolveCover}
                      onAlchemize={onAlchemizeBook}
                    />
                  </div>

                  <div className="mg-active-body">
                    <div className="mg-active-top">
                      <div style={{ minWidth: 0 }}>
                        <h3 className="mg-active-title">{book.title}</h3>
                        <div className="mg-active-author">{book.author}</div>
                      </div>
                      <span className="mg-active-pct tabular-nums">{pct}%</span>
                    </div>

                    <div className="mg-bar-track" aria-hidden="true">
                      <div className="mg-bar-fill" style={{ width: `${pct}%` }} />
                    </div>

                    <div className="mg-active-foot">
                      <div className="mg-stepper">
                        <button
                          type="button"
                          className="mg-step-btn"
                          disabled={currentCh <= 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            onStepChapter(book, Math.max(1, currentCh - 1));
                          }}
                          aria-label={`Previous chapter for ${book.title}`}
                        >
                          <Minus size={12} strokeWidth={2.2} />
                        </button>
                        <span className="mg-step-label tabular-nums">
                          Ch {currentCh} / {totalCh}
                        </span>
                        <button
                          type="button"
                          className="mg-step-btn"
                          disabled={currentCh >= totalCh}
                          onClick={(e) => {
                            e.stopPropagation();
                            onStepChapter(book, Math.min(totalCh, currentCh + 1));
                          }}
                          aria-label={`Next chapter for ${book.title}`}
                        >
                          <Plus size={12} strokeWidth={2.2} />
                        </button>
                      </div>

                      <span className="mg-active-notes-link tabular-nums">
                        {book.notesCount || 0} notes
                        <ArrowRight size={12} strokeWidth={2} aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Tight 6-Column Cover Wall */}
      {wallBooks.length > 0 && (
        <section
          className={`mg-wall-section ${!showActiveStrip ? "mg-wall-section--flush" : ""}`}
          aria-label={wallHeading}
        >
          <div className="mg-section-head">
            <h2 className="mg-section-title">{wallHeading}</h2>
            <span className="mg-section-meta tabular-nums">
              {wallBooks.length} {wallBooks.length === 1 ? "book" : "books"}
            </span>
          </div>

          <div className="mg-wall-grid">
            {wallBooks.map((book) => {
              const pct = getProgressPercent(book);
              const subLabel =
                book.status === "FINISHED"
                  ? "Done"
                  : book.status === "UNSTARTED"
                  ? "Queue"
                  : `Ch ${book.currentChapter || 1}/${book.totalChapters || 1}`;

              return (
                <article
                  key={book.id}
                  className="mg-wall-card"
                  tabIndex={0}
                  onClick={() => {
                    playSound.click();
                    onOpenStudio(book);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenStudio(book);
                    }
                  }}
                >
                  <div className="mg-wall-cover-wrap">
                    <BookCoverFrame
                      book={book}
                      viewMode={coverMode}
                      posterSeries={posterSeries}
                      isAlchemizing={Boolean(alchemizingIds[book.id])}
                      onTryResolve={onTryResolveCover}
                      onAlchemize={onAlchemizeBook}
                    />
                  </div>

                  <div className="mg-wall-meta">
                    <h3 className="mg-wall-title">{book.title}</h3>
                    <div className="mg-wall-author">{book.author}</div>
                    <div className="mg-wall-sub tabular-nums">
                      <div className="mg-bar-track" style={{ flex: 1 }} aria-hidden="true">
                        <div className="mg-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span>{subLabel}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
