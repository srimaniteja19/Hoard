"use client";

import React, { useMemo } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { seedDreamStyle, extractSvgFromDataUri } from "@/lib/marginalia/dreamMotifs";

interface DreamCoverProps {
  title: string;
  author: string;
  coverUrl?: string | null;
  coverSource?: string | null;
  isAlchemizing?: boolean;
  onAlchemize?: () => void;
  className?: string;
}

export const DreamCover: React.FC<DreamCoverProps> = ({
  title,
  author,
  coverUrl,
  isAlchemizing = false,
  onAlchemize,
  className = "",
}) => {
  const dreamTheme = useMemo(() => {
    return seedDreamStyle(title, author);
  }, [title, author]);

  const customSvgMarkup = useMemo(() => {
    if (!coverUrl) return null;
    return extractSvgFromDataUri(coverUrl);
  }, [coverUrl]);

  const displayTitle = title.trim();
  const activeSvgMarkup = customSvgMarkup || dreamTheme.svgMarkup;
  const isBespoke = Boolean(customSvgMarkup);

  return (
    <div
      className={`dream-cover ${isBespoke ? "dream-cover--bespoke" : ""} ${className}`}
      style={
        {
          background: dreamTheme.bgGradient,
          color: dreamTheme.textColor,
          "--d-accent": dreamTheme.accentColor,
          "--d-sec": dreamTheme.secondaryColor,
          "--d-fg": dreamTheme.textColor,
        } as React.CSSProperties
      }
    >
      <div
        className="dream-art-full"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: activeSvgMarkup }}
      />

      <div className="dream-masthead">
        <span className="dream-badge">
          <Sparkles size={10} strokeWidth={2.2} aria-hidden="true" />
          AI Dream
        </span>
        <span className="dream-theme-tag">
          {isBespoke ? "Gemini Bespoke" : dreamTheme.themeName}
        </span>
      </div>

      <div className="dream-header">
        <h3 className="dream-title">{displayTitle}</h3>
        {author && <div className="dream-author">{author}</div>}
      </div>

      {isAlchemizing ? (
        <div className="mg-dream-loading">
          <Loader2 size={20} className="mg-spin" aria-hidden="true" />
          <span>Alchemizing vector jacket...</span>
        </div>
      ) : !isBespoke && onAlchemize ? (
        <div className="dream-quick-action">
          <button
            type="button"
            className="mg-dream-alchemize-btn"
            onClick={(e) => {
              e.stopPropagation();
              onAlchemize();
            }}
            title="Generate bespoke AI vector artwork with Gemini"
          >
            <Sparkles size={11} strokeWidth={2.2} aria-hidden="true" />
            Alchemize
          </button>
        </div>
      ) : null}

      <div className="dream-footer">
        <div className="dream-epigraph">&ldquo;{dreamTheme.epigraph}&rdquo;</div>
      </div>

      <div className="dream-sheen" aria-hidden="true" />
      <div className="dream-spine" aria-hidden="true" />
    </div>
  );
};
