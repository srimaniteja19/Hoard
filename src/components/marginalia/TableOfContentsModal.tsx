"use client";

import React from "react";
import { Clock, ListTree, Loader2, X, Zap } from "lucide-react";
import { BookRow } from "@/db/schema";
import { ChapterItem } from "@/lib/marginalia/types";
import { playSound } from "@/lib/sound";
import { cleanChapterTitle } from "@/lib/marginalia/chapterExtractor";

interface TableOfContentsModalProps {
  isOpen: boolean;
  book: BookRow;
  chapters: ChapterItem[];
  currentChapter: number;
  resolving: boolean;
  onClose: () => void;
  onSelectChapter: (chapterNumber: number) => void;
  onAutoResolveToc: () => void;
}

export const TableOfContentsModal: React.FC<TableOfContentsModalProps> = ({
  isOpen,
  book,
  chapters,
  currentChapter,
  resolving,
  onClose,
  onSelectChapter,
  onAutoResolveToc,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="mg-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mg-modal mg-modal--narrow" role="dialog" aria-modal="true" aria-label="Table of Contents">
        <div className="mg-modal-head">
          <div className="mg-modal-title-group">
            <h2 className="mg-modal-title">Table of Contents</h2>
            <span className="mg-modal-subtitle">{book.title}</span>
          </div>

          <div className="mg-field-group">
            <button
              type="button"
              className="mg-btn mg-btn--sm mg-btn--rev"
              onClick={onAutoResolveToc}
              disabled={resolving}
            >
              {resolving ? (
                <Loader2 size={12} className="mg-spin" aria-hidden="true" />
              ) : (
                <Zap size={12} strokeWidth={2.2} aria-hidden="true" />
              )}
              {resolving ? "Detecting..." : "Auto-Detect TOC"}
            </button>
            <button
              type="button"
              className="mg-btn mg-btn--sm mg-btn--rev"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={14} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        <div className="mg-modal-body" style={{ gap: "8px" }}>
          {chapters.length === 0 ? (
            <div className="mg-empty-box" style={{ margin: 0 }}>
              <ListTree size={20} strokeWidth={2.2} aria-hidden="true" />
              <h3 className="mg-empty-title" style={{ fontSize: "18px" }}>
                No Chapter Titles Recorded Yet
              </h3>
              <p className="mg-empty-copy">
                Resolve the published Table of Contents automatically via bibliographic lookup.
              </p>
              <button
                type="button"
                className="mg-btn mg-btn--primary"
                onClick={onAutoResolveToc}
                disabled={resolving}
              >
                {resolving ? (
                  <Loader2 size={13} className="mg-spin" aria-hidden="true" />
                ) : (
                  <Zap size={13} strokeWidth={2.2} aria-hidden="true" />
                )}
                {resolving ? "Detecting Chapters..." : "Auto-Detect Table of Contents"}
              </button>
            </div>
          ) : (
            chapters.map((ch) => {
              const isCurrent = ch.number === currentChapter;
              const displayTitle = cleanChapterTitle(ch.title) || `Chapter ${ch.number}`;
              return (
                <button
                  key={ch.number}
                  type="button"
                  className={`mg-toc-row ${isCurrent ? "is-current" : ""}`}
                  onClick={() => {
                    playSound.click();
                    onSelectChapter(ch.number);
                    onClose();
                  }}
                >
                  <div className="mg-field-group" style={{ flexWrap: "nowrap" }}>
                    <span className="mg-tag-chip tabular-nums">Ch {ch.number}</span>
                    <span style={{ fontWeight: isCurrent ? 800 : 600, fontSize: "14.5px" }}>
                      {displayTitle}
                    </span>
                  </div>

                  <div className="mg-field-group">
                    {ch.page && (
                      <span className="mg-subribbon-meta tabular-nums">P. {ch.page}</span>
                    )}
                    {ch.duration && (
                      <span className="mg-subribbon-meta tabular-nums">
                        <Clock size={11} strokeWidth={2.2} style={{ verticalAlign: "-1px", marginRight: "3px" }} aria-hidden="true" />
                        {ch.duration}
                      </span>
                    )}
                    {isCurrent && <span className="mg-note-kind mg-note-kind--verbatim">Current</span>}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
