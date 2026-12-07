"use client";

import React, { useState } from "react";
import { BookOpen, Headphones, Search, Sparkles, Tablet } from "lucide-react";
import { BookRow } from "@/db/schema";
import { CoverViewMode, PosterSeries } from "@/lib/marginalia/types";
import { HouseCover } from "./HouseCover";
import { PosterCover } from "./PosterCover";
import { DreamCover } from "./DreamCover";
import { playSound } from "@/lib/sound";

interface BookCoverFrameProps {
  book: BookRow;
  viewMode: CoverViewMode;
  posterSeries?: PosterSeries;
  onTryResolve?: (book: BookRow) => void;
  onAlchemize?: (book: BookRow) => void;
  isAlchemizing?: boolean;
  onClick?: () => void;
}

const FormatIcon: React.FC<{ format: string }> = ({ format }) => {
  if (format === "AUDIO") return <Headphones size={10} strokeWidth={2.2} aria-hidden="true" />;
  if (format === "EBOOK") return <Tablet size={10} strokeWidth={2.2} aria-hidden="true" />;
  return <BookOpen size={10} strokeWidth={2.2} aria-hidden="true" />;
};

export const BookCoverFrame: React.FC<BookCoverFrameProps> = ({
  book,
  viewMode,
  posterSeries = "daylight",
  onTryResolve,
  onAlchemize,
  isAlchemizing = false,
  onClick,
}) => {
  const [imgError, setImgError] = useState(false);

  const hasRemoteCover = Boolean(book.coverUrl) && !imgError;
  const effectiveSeries: PosterSeries = posterSeries === "mixed" ? "daylight" : posterSeries;

  const isPoster = viewMode === "poster";
  const isDream = viewMode === "dream";
  const isHouseOnly = viewMode === "house";

  const provenanceLabel =
    book.coverSource === "ALCHEMIST"
      ? "Gemini Bespoke"
      : book.coverSource === "OPEN_LIBRARY"
      ? "Open Library"
      : book.coverSource === "GOOGLE_BOOKS"
      ? "Google Books"
      : book.coverSource === "ITUNES"
      ? "Apple Books"
      : book.coverSource === "UPLOAD"
      ? "Custom Upload"
      : "House Edition";

  return (
    <div
      className="mg-cover-frame"
      onClick={() => {
        if (onClick) {
          playSound.click();
          onClick();
        }
      }}
    >
      {isDream ? (
        <DreamCover
          title={book.title}
          author={book.author}
          coverUrl={book.coverUrl}
          coverSource={book.coverSource}
          isAlchemizing={isAlchemizing}
          onAlchemize={onAlchemize ? () => onAlchemize(book) : undefined}
        />
      ) : isPoster ? (
        <PosterCover
          title={book.title}
          author={book.author}
          series={effectiveSeries}
        />
      ) : isHouseOnly ? (
        <HouseCover
          title={book.title}
          author={book.author}
          accentColor={book.accentColor}
          fgColor={book.fgColor}
          motif={book.motif as any}
        />
      ) : hasRemoteCover ? (
        <img
          src={book.coverUrl!}
          alt={`${book.title} cover`}
          onError={() => setImgError(true)}
          loading="lazy"
        />
      ) : (
        <div className="mg-cover-miss">
          <div className="mg-cover-miss-title">No Jacket Bound</div>
          <div className="mg-cover-miss-acts">
            {onTryResolve && (
              <button
                type="button"
                className="mg-btn mg-btn--sm"
                onClick={(e) => {
                  e.stopPropagation();
                  playSound.click();
                  onTryResolve(book);
                }}
              >
                <Search size={10} strokeWidth={2.2} aria-hidden="true" />
                Find Jacket
              </button>
            )}
            {onAlchemize && (
              <button
                type="button"
                className="mg-btn mg-btn--sm mg-btn--primary"
                onClick={(e) => {
                  e.stopPropagation();
                  playSound.click();
                  onAlchemize(book);
                }}
              >
                <Sparkles size={10} strokeWidth={2.2} aria-hidden="true" />
                Dream Cover
              </button>
            )}
          </div>
        </div>
      )}

      {!isPoster && !isDream && (
        <>
          <div className="mg-cover-spine" aria-hidden="true" />
          <span className="mg-cover-fmt">
            <FormatIcon format={book.format} />
            {book.format}
          </span>
        </>
      )}

      {viewMode === "jackets" && hasRemoteCover && (
        <span className="mg-cover-badge" title={`Source: ${provenanceLabel}`}>
          {provenanceLabel}
        </span>
      )}
    </div>
  );
};
