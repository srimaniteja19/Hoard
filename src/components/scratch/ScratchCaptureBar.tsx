"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Loader2, Search, X } from "lucide-react";
import { ScrapKind } from "@/db/schema";
import { CollisionCandidate, CollisionHit, findCollisions } from "@/lib/scratch/collision";
import { TagCount } from "@/lib/scratch/filters";
import {
  extractImagesFromClipboard,
  extractImagesFromDragEvent,
  uploadScrapImage,
} from "@/lib/scratch/image";
import { createInkEngine, type InkStroke, type InkTool } from "@/lib/scratch/ink";
import { parseSlabText } from "@/lib/scratch/parse";
import { playSound } from "@/lib/sound";

interface ScratchCaptureBarProps {
  onFile: (
    text: string,
    options?: {
      kind?: ScrapKind;
      inkSvg?: string;
      inkStrokes?: InkStroke[];
      transcription?: string;
    },
  ) => Promise<boolean | void>;
  existingScraps: CollisionCandidate[];
  onWeldCandidate: (candidate: CollisionHit, currentText: string) => void;
  submitting?: boolean;
  query: string;
  onQueryChange: (q: string) => void;
  kindFilter: ScrapKind | "ALL";
  onKindFilterChange: (kind: ScrapKind | "ALL") => void;
  tags: TagCount[];
  selectedTag: string | null;
  onTagChange: (tag: string | null) => void;
}

const SLAB_NIBS: Array<InkTool & { label: string }> = [
  { t: "pen", c: "#181512", w: 2.4, label: "Ink" },
  { t: "pen", c: "#E0533C", w: 2.8, label: "Vermilion" },
  { t: "pen", c: "#43A089", w: 2.8, label: "Mint" },
  { t: "hi", c: "#F4B942", w: 16, label: "Mark" },
  { t: "er", c: "#000000", w: 20, label: "Erase" },
];

const KIND_TABS: Array<{ id: ScrapKind | "ALL"; label: string }> = [
  { id: "ALL", label: "ALL" },
  { id: "FRAGMENT", label: "FRAGMENT" },
  { id: "QUESTION", label: "QUESTION" },
  { id: "QUOTE", label: "QUOTE" },
  { id: "ACTION", label: "ACTION" },
  { id: "IDEA", label: "IDEA" },
  { id: "INK", label: "INK" },
];

export const ScratchCaptureBar: React.FC<ScratchCaptureBarProps> = ({
  onFile,
  existingScraps,
  onWeldCandidate,
  submitting = false,
  query,
  onQueryChange,
  kindFilter,
  onKindFilterChange,
  tags,
  selectedTag,
  onTagChange,
}) => {
  const [mode, setMode] = useState<"type" | "ink">("type");
  const [value, setValue] = useState("");
  const [transcription, setTranscription] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [strokeCount, setStrokeCount] = useState(0);
  const [activeNib, setActiveNib] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inkEngineRef = useRef<ReturnType<typeof createInkEngine> | null>(null);

  // Global '/' shortcut focuses filter search when not typing in an input
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Initialize Ink canvas only while Ink mode is active
  useEffect(() => {
    if (mode !== "ink" || !canvasRef.current) return;
    const engine = createInkEngine(canvasRef.current, {
      onCount: (n) => setStrokeCount(n),
    });
    inkEngineRef.current = engine;
    engine.setTool(SLAB_NIBS[activeNib] ?? SLAB_NIBS[0]);
    requestAnimationFrame(() => engine.fit());

    const onResize = () => engine.fit();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      engine.destroy();
      inkEngineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (inkEngineRef.current) {
      inkEngineRef.current.setTool(SLAB_NIBS[activeNib] ?? SLAB_NIBS[0]);
    }
  }, [activeNib]);

  // Keep textarea compact unless multiline
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(130, Math.max(40, el.scrollHeight))}px`;
  }, [value]);

  const parsed = useMemo(() => parseSlabText(value), [value]);

  const collisions = useMemo(() => {
    if (mode === "ink" || parsed.isLog) return [];
    return findCollisions(value, existingScraps, 2);
  }, [mode, parsed.isLog, value, existingScraps]);

  const commit = async () => {
    if (submitting || uploadingImage) return;
    if (mode === "ink") {
      const engine = inkEngineRef.current;
      if (!engine || engine.count() === 0) return;
      playSound.fileIt();
      const svg = engine.toSvg();
      const strokes = engine.getStrokes();
      const trans = transcription.trim();
      const ok = await onFile(trans || "Handwritten Ink Scrap", {
        kind: "INK",
        inkSvg: svg,
        inkStrokes: strokes,
        transcription: trans,
      });
      if (ok !== false) {
        engine.clear();
        setStrokeCount(0);
        setTranscription("");
      }
      return;
    }

    const trimmed = value.trim();
    if (!trimmed) return;
    playSound.fileIt();
    const ok = await onFile(trimmed);
    if (ok !== false) setValue("");
  };

  const handleImageFile = async (file: File) => {
    setUploadingImage(true);
    try {
      const asset = await uploadScrapImage(file);
      setValue((prev) => (prev.trim() ? `${prev.trim()}\n\n${asset.markdown}` : asset.markdown));
    } catch (err) {
      console.error("[ScratchCaptureBar] image upload failed", err);
    } finally {
      setUploadingImage(false);
      setIsDragOver(false);
    }
  };

  const routeBadge = parsed.isGhost
    ? "SHELF"
    : parsed.isLog
      ? "SHEET · LOG"
      : `SHELF · ${parsed.kind}`;

  return (
    <section className="sc-capture-frame" aria-label="Capture and filter scraps">
      {/* Row 1: Flush Type / Ink Capture */}
      <div className="sc-cap-row">
        <div className="sc-cap-modes" role="tablist" aria-label="Capture mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "type"}
            className={`sc-mode-btn${mode === "type" ? " is-type" : ""}`}
            onClick={() => setMode("type")}
          >
            TYPE
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "ink"}
            className={`sc-mode-btn${mode === "ink" ? " is-ink" : ""}`}
            onClick={() => setMode("ink")}
          >
            INK
          </button>
        </div>

        {mode === "type" ? (
          <div className={`sc-cap-input-wrap${isDragOver ? " is-drag" : ""}`}>
            <textarea
              ref={textareaRef}
              rows={1}
              className="sc-cap-textarea"
              value={value}
              placeholder="Drop a note, ? question, `snippet`, or 'log: walked 4km'…"
              disabled={submitting}
              onChange={(e) => setValue(e.target.value)}
              onPaste={(e) => {
                const imgs = extractImagesFromClipboard(e);
                if (imgs.length > 0) {
                  e.preventDefault();
                  void handleImageFile(imgs[0]);
                }
              }}
              onDragOver={(e) => {
                if (e.dataTransfer?.types?.includes("Files")) {
                  e.preventDefault();
                  setIsDragOver(true);
                }
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={(e) => {
                const imgs = extractImagesFromDragEvent(e);
                if (imgs.length > 0) {
                  e.preventDefault();
                  void handleImageFile(imgs[0]);
                } else {
                  setIsDragOver(false);
                }
              }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void commit();
                } else if (e.key === "Enter" && !e.shiftKey && !value.includes("\n")) {
                  e.preventDefault();
                  void commit();
                } else if (e.key === "Escape") {
                  setValue("");
                }
              }}
            />
            <span className="sc-route-tag" data-log={parsed.isLog}>
              {routeBadge}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImageFile(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="sc-icon-btn"
              title="Attach image"
              aria-label="Attach image"
              disabled={uploadingImage}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadingImage ? (
                <Loader2 size={14} className="sc-spin" aria-hidden="true" />
              ) : (
                <ImagePlus size={14} aria-hidden="true" />
              )}
            </button>
          </div>
        ) : (
          <div className="sc-cap-input-wrap">
            <input
              type="text"
              className="sc-cap-caption"
              value={transcription}
              placeholder="Optional caption for your Ink sketch…"
              onChange={(e) => setTranscription(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void commit();
                }
              }}
            />
          </div>
        )}

        <button
          type="button"
          className="sc-file-btn"
          disabled={
            submitting ||
            uploadingImage ||
            (mode === "type" ? !value.trim() : strokeCount === 0)
          }
          onClick={() => void commit()}
        >
          {submitting ? "FILING…" : mode === "ink" ? "FILE INK ↵" : "FILE ↵"}
        </button>
      </div>

      {/* Expandable Ink Canvas Drawer when Ink Mode is Active */}
      {mode === "ink" && (
        <div className="sc-ink-tray">
          <canvas ref={canvasRef} className="sc-ink-canvas" />
          <div className="sc-ink-tools">
            <div className="sc-nib-row">
              {SLAB_NIBS.map((nib, idx) => (
                <button
                  key={nib.label}
                  type="button"
                  className={`sc-nib-btn${activeNib === idx ? " is-on" : ""}`}
                  onClick={() => setActiveNib(idx)}
                >
                  {nib.label}
                </button>
              ))}
            </div>
            <div className="sc-ink-acts">
              <button
                type="button"
                className="sc-btn-mini"
                onClick={() => inkEngineRef.current?.undo()}
              >
                Undo
              </button>
              <button
                type="button"
                className="sc-btn-mini"
                onClick={() => {
                  inkEngineRef.current?.clear();
                  setStrokeCount(0);
                }}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collision Strip (only if matching older scrap found) */}
      {collisions.length > 0 && (
        <div className="sc-collision-strip">
          <span className="sc-collision-kicker">SIMILAR SCRAP</span>
          <span className="sc-collision-snippet">{collisions[0].content}</span>
          <button
            type="button"
            className="sc-btn-mini"
            onClick={() => {
              onWeldCandidate(collisions[0], value);
              setValue("");
            }}
          >
            Weld to note
          </button>
        </div>
      )}

      {/* Row 2: Single-Row Search, Kind Tabs & Optional Tag Select */}
      <div className="sc-filter-row">
        <div className="sc-search-box">
          <Search size={13} aria-hidden="true" style={{ opacity: 0.55, flexShrink: 0 }} />
          <input
            ref={searchRef}
            type="text"
            className="sc-search-input"
            value={query}
            placeholder="Filter scraps or #tags (/)"
            aria-label="Filter scraps"
            onChange={(e) => onQueryChange(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="sc-clear-btn"
              aria-label="Clear search"
              onClick={() => onQueryChange("")}
            >
              <X size={12} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="sc-kind-strip" role="group" aria-label="Filter by kind">
          {KIND_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`sc-kind-btn${kindFilter === tab.id ? " is-on" : ""}`}
              onClick={() => {
                playSound.click();
                onKindFilterChange(tab.id);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {tags.length > 0 && (
          <select
            aria-label="Filter by tag"
            className="sc-tag-select"
            value={selectedTag || ""}
            onChange={(e) => onTagChange(e.target.value || null)}
          >
            <option value="">All tags</option>
            {tags.slice(0, 15).map((t) => (
              <option key={t.tag} value={t.tag}>
                {t.tag.startsWith("#") ? t.tag : `#${t.tag}`} ({t.count})
              </option>
            ))}
          </select>
        )}
      </div>
    </section>
  );
};
