"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Check, ChevronDown, ChevronUp, Loader2, Plus, Sparkles, X, Zap } from "lucide-react";
import { BookFormat, BookMotif, BookRow, BookStatus } from "@/db/schema";
import { EDITORIAL_PALETTE, MOTIFS, seedHouseStyle } from "@/lib/marginalia/houseMotifs";
import { HouseCover } from "./HouseCover";
import { PosterCover } from "./PosterCover";
import { ChapterItem } from "@/lib/marginalia/types";
import { playSound } from "@/lib/sound";

interface AddBookModalProps {
  isOpen: boolean;
  initialStatus?: BookStatus;
  onClose: () => void;
  onBookCreated: (newBook: BookRow) => void;
}

export const AddBookModal: React.FC<AddBookModalProps> = ({
  isOpen,
  initialStatus = "READING",
  onClose,
  onBookCreated,
}) => {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [isbn, setIsbn] = useState("");
  const [format, setFormat] = useState<BookFormat>("AUDIO");
  const [status, setStatus] = useState<BookStatus>(initialStatus);
  const [totalChapters, setTotalChapters] = useState("12");
  const [totalPages, setTotalPages] = useState("");
  const [audioDuration, setAudioDuration] = useState("");
  const [customCoverUrl, setCustomCoverUrl] = useState("");

  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [loadingChapters, setLoadingChapters] = useState(false);
  const [showTocDrawer, setShowTocDrawer] = useState(false);

  const [selectedAccent, setSelectedAccent] = useState("#7B5CF0");
  const [selectedFg, setSelectedFg] = useState("#FFFFFF");
  const [selectedMotif, setSelectedMotif] = useState<BookMotif>("arcs");

  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverSource, setCoverSource] = useState<string>("HOUSE");
  const [autoDetectedNotice, setAutoDetectedNotice] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [alchemistSvg, setAlchemistSvg] = useState<string | null>(null);
  const [alchemistLoading, setAlchemistLoading] = useState(false);
  const [alchemistEpigraph, setAlchemistEpigraph] = useState<string | null>(null);

  const resetForm = useCallback(() => {
    setTitle("");
    setAuthor("");
    setIsbn("");
    setFormat("AUDIO");
    setStatus(initialStatus || "READING");
    setTotalChapters("12");
    setTotalPages("");
    setAudioDuration("");
    setCustomCoverUrl("");
    setChapters([]);
    setLoadingChapters(false);
    setShowTocDrawer(false);
    setSelectedAccent("#7B5CF0");
    setSelectedFg("#FFFFFF");
    setSelectedMotif("arcs");
    setCoverUrl(null);
    setCoverSource("HOUSE");
    setAutoDetectedNotice(null);
    setLookingUp(false);
    setSubmitting(false);
    setError(null);
    setAlchemistSvg(null);
    setAlchemistLoading(false);
    setAlchemistEpigraph(null);
  }, [initialStatus]);

  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen, resetForm]);

  const handleFetchChapters = async () => {
    if (!title.trim()) {
      setError("Please enter a title first");
      return;
    }
    try {
      setLoadingChapters(true);
      playSound.click();
      const res = await fetch("/api/books/lookup-chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, author: author.trim() || undefined }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.chapters && data.chapters.length > 0) {
          setChapters(data.chapters);
          setTotalChapters(String(data.chapters.length));
          setShowTocDrawer(true);
          playSound.fileIt();
        }
        if (data.totalPages) {
          setTotalPages(String(data.totalPages));
        }
      }
    } catch {
      // ignore
    } finally {
      setLoadingChapters(false);
    }
  };

  const handleAlchemizeCover = async () => {
    if (!title.trim()) {
      setError("Please enter a title first");
      return;
    }
    try {
      setAlchemistLoading(true);
      const bookChapters = chapters.map((c) => c.title).filter(Boolean);
      const res = await fetch("/api/books/generate-cover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          author: author.trim() || undefined,
          chapters: bookChapters.length > 0 ? bookChapters : undefined,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const generated = data.cover;
        setAlchemistSvg(generated.svgMarkup);
        if (generated.accentColor) setSelectedAccent(generated.accentColor);
        if (generated.fgColor) setSelectedFg(generated.fgColor);
        if (generated.epigraph) setAlchemistEpigraph(generated.epigraph);
        const svgDataUri =
          generated.dataUri ||
          `data:image/svg+xml;utf8,${encodeURIComponent(generated.svgMarkup)}`;
        setCoverUrl(svgDataUri);
        setCustomCoverUrl(svgDataUri);
        setCoverSource("ALCHEMIST");
        playSound.fileIt();
      }
    } catch {
      setError("Failed to generate AI cover");
    } finally {
      setAlchemistLoading(false);
    }
  };

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!title.trim()) return;
    const seeded = seedHouseStyle(title, author);
    setSelectedAccent(seeded.accentColor);
    setSelectedFg(seeded.fgColor);
    setSelectedMotif(seeded.motif);
  }, [title, author]);

  useEffect(() => {
    if (!isOpen || !title.trim()) return;

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(async () => {
      try {
        setLookingUp(true);
        const res = await fetch("/api/books/lookup-cover", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            author: author.trim() || undefined,
            isbn: isbn.trim() || undefined,
            format,
            customCoverUrl: customCoverUrl.trim() || undefined,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          setCoverUrl(data.best?.coverUrl || null);
          setCoverSource(data.best?.coverSource || "HOUSE");

          const meta = data.metadata;
          if (meta) {
            if (meta.pageCount) setTotalPages(String(meta.pageCount));
            if (meta.chapterCount) setTotalChapters(String(meta.chapterCount));
            if (meta.audioDuration) setAudioDuration(meta.audioDuration);
            if (meta.suggestedAuthor && !author.trim()) setAuthor(meta.suggestedAuthor);
            if (meta.suggestedIsbn && !isbn.trim()) setIsbn(meta.suggestedIsbn);
            if (meta.chapters && meta.chapters.length > 0) setChapters(meta.chapters);

            const notices: string[] = [];
            if (meta.pageCount) notices.push(`${meta.pageCount} pages`);
            if (meta.chapterCount) notices.push(`${meta.chapterCount} chapters`);
            if (meta.audioDuration) notices.push(`${meta.audioDuration} audio`);
            if (notices.length > 0) {
              setAutoDetectedNotice(`Matched: ${notices.join(" · ")}`);
            }
          }
        }
      } catch {
        // ignore
      } finally {
        setLookingUp(false);
      }
    }, 550);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [title, author, isbn, format, customCoverUrl, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter a title");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      playSound.click();

      const res = await fetch("/api/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          author: author.trim() || "Unknown Author",
          isbn: isbn.trim() || undefined,
          format,
          status,
          totalChapters: totalChapters ? parseInt(totalChapters, 10) : 1,
          totalPages: totalPages ? parseInt(totalPages, 10) : undefined,
          audioDuration: audioDuration.trim() || undefined,
          accentColor: selectedAccent,
          fgColor: selectedFg,
          motif: selectedMotif,
          coverUrl: coverSource === "HOUSE" ? null : coverUrl,
          coverSource,
          customCoverUrl: customCoverUrl.trim() || undefined,
          chapters: chapters.length > 0 ? chapters : undefined,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to add book volume");
      }

      const created: BookRow = await res.json();
      playSound.fileIt();
      resetForm();
      onBookCreated(created);
      onClose();
    } catch (err: any) {
      setError(err?.message || "Failed to create book");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mg-modal-backdrop" onClick={onClose}>
      <div className="mg-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Bind New Volume">
        <div className="mg-modal-head">
          <div className="mg-modal-title-group">
            <h2 className="mg-modal-title">Bind New Volume</h2>
            <span className="mg-modal-subtitle">
              Catalog metadata, jacket resolution, and initial table of contents
            </span>
          </div>

          <button
            type="button"
            className="mg-btn mg-btn--sm mg-btn--rev"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={14} strokeWidth={2.2} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mg-modal-body">
          {error && (
            <div className="mg-panel" style={{ borderColor: "var(--pink)", padding: "10px 14px" }}>
              <span className="mg-subribbon-meta">{error}</span>
            </div>
          )}

          <div className="mg-add-grid">
            {/* Left Inputs */}
            <div style={{ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 }}>
              <div>
                <label className="mg-label" htmlFor="mg-add-title">Title *</label>
                <input
                  id="mg-add-title"
                  type="text"
                  className="mg-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Designing Data-Intensive Applications"
                  required
                />
              </div>

              <div>
                <label className="mg-label" htmlFor="mg-add-author">Author</label>
                <input
                  id="mg-add-author"
                  type="text"
                  className="mg-input"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="e.g. Martin Kleppmann"
                />
              </div>

              <div className="mg-two-col">
                <div>
                  <label className="mg-label" htmlFor="mg-add-status">Shelf Placement</label>
                  <select
                    id="mg-add-status"
                    className="mg-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as BookStatus)}
                  >
                    <option value="READING">Currently Reading</option>
                    <option value="UNSTARTED">Queue / To Read</option>
                    <option value="FINISHED">Finished / Archived</option>
                  </select>
                </div>

                <div>
                  <label className="mg-label" htmlFor="mg-add-format">Format</label>
                  <select
                    id="mg-add-format"
                    className="mg-select"
                    value={format}
                    onChange={(e) => setFormat(e.target.value as BookFormat)}
                  >
                    <option value="AUDIO">Audiobook</option>
                    <option value="PHYSICAL">Physical / Print</option>
                    <option value="EBOOK">Ebook</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mg-label" htmlFor="mg-add-isbn">ISBN / OLID (Optional)</label>
                <input
                  id="mg-add-isbn"
                  type="text"
                  className="mg-input"
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                  placeholder="9781449373320"
                />
              </div>

              {autoDetectedNotice && (
                <div className="mg-cat-pill mg-cat-pill--tactic" style={{ justifyContent: "flex-start" }}>
                  <Check size={12} strokeWidth={2.2} aria-hidden="true" />
                  <span>{autoDetectedNotice}</span>
                </div>
              )}

              <div className="mg-two-col">
                <div>
                  <label className="mg-label" htmlFor="mg-add-chapters">Total Chapters</label>
                  <input
                    id="mg-add-chapters"
                    type="number"
                    min={1}
                    className="mg-input"
                    value={totalChapters}
                    onChange={(e) => setTotalChapters(e.target.value)}
                  />
                  <div className="mg-field-group" style={{ marginTop: "6px" }}>
                    <button
                      type="button"
                      className="mg-btn mg-btn--sm"
                      onClick={handleFetchChapters}
                      disabled={loadingChapters || !title.trim()}
                    >
                      {loadingChapters ? (
                        <Loader2 size={11} className="mg-spin" aria-hidden="true" />
                      ) : (
                        <Zap size={11} strokeWidth={2.2} aria-hidden="true" />
                      )}
                      {loadingChapters ? "Resolving..." : "Auto-Detect TOC"}
                    </button>

                    {chapters.length > 0 && (
                      <button
                        type="button"
                        className="mg-btn mg-btn--sm mg-btn--primary"
                        onClick={() => setShowTocDrawer(!showTocDrawer)}
                      >
                        {showTocDrawer ? (
                          <ChevronUp size={11} strokeWidth={2.2} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={11} strokeWidth={2.2} aria-hidden="true" />
                        )}
                        TOC ({chapters.length})
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mg-label" htmlFor="mg-add-length">
                    {format === "AUDIO" ? "Duration (HH:MM)" : "Total Pages"}
                  </label>
                  {format === "AUDIO" ? (
                    <input
                      id="mg-add-length"
                      type="text"
                      className="mg-input"
                      value={audioDuration}
                      onChange={(e) => setAudioDuration(e.target.value)}
                      placeholder="14:35"
                    />
                  ) : (
                    <input
                      id="mg-add-length"
                      type="number"
                      min={1}
                      className="mg-input"
                      value={totalPages}
                      onChange={(e) => setTotalPages(e.target.value)}
                      placeholder="380"
                    />
                  )}
                </div>
              </div>

              {showTocDrawer && chapters.length > 0 && (
                <div className="mg-panel" style={{ padding: "12px", maxHeight: "190px", overflowY: "auto" }}>
                  <div className="mg-desk-block-head">
                    <span className="mg-label" style={{ marginBottom: 0 }}>
                      Table of Contents ({chapters.length})
                    </span>
                    <button
                      type="button"
                      className="mg-btn mg-btn--sm mg-btn--mint"
                      onClick={() => {
                        const nextNum = chapters.length + 1;
                        setChapters([...chapters, { number: nextNum, title: `Chapter ${nextNum}` }]);
                        setTotalChapters(String(nextNum));
                      }}
                    >
                      <Plus size={11} strokeWidth={2.2} aria-hidden="true" />
                      Add Chapter
                    </button>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {chapters.map((ch, idx) => (
                      <div key={idx} className="mg-field-group" style={{ flexWrap: "nowrap" }}>
                        <span className="mg-subribbon-meta tabular-nums" style={{ minWidth: "42px" }}>
                          Ch {ch.number}
                        </span>
                        <input
                          type="text"
                          className="mg-input"
                          value={ch.title}
                          onChange={(e) => {
                            const newChs = [...chapters];
                            newChs[idx] = { ...newChs[idx], title: e.target.value };
                            setChapters(newChs);
                          }}
                          placeholder="Chapter title..."
                        />
                        <button
                          type="button"
                          className="mg-icon-btn"
                          onClick={() => {
                            const newChs = chapters
                              .filter((_, i) => i !== idx)
                              .map((c, i) => ({ ...c, number: i + 1 }));
                            setChapters(newChs);
                            setTotalChapters(String(newChs.length));
                          }}
                          aria-label="Remove chapter"
                        >
                          <X size={12} strokeWidth={2.2} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="mg-label" htmlFor="mg-add-url">Custom Jacket URL (Optional)</label>
                <input
                  id="mg-add-url"
                  type="url"
                  className="mg-input"
                  value={customCoverUrl}
                  onChange={(e) => setCustomCoverUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <div>
                <span className="mg-label">House Edition Motif &amp; Palette</span>
                <div className="mg-field-group" style={{ marginBottom: "8px" }}>
                  {MOTIFS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`mg-btn mg-btn--sm ${selectedMotif === m ? "mg-btn--primary" : ""}`}
                      onClick={() => setSelectedMotif(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <div className="mg-field-group">
                  {EDITORIAL_PALETTE.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      className={`mg-swatch ${selectedAccent === p.accent ? "is-selected" : ""}`}
                      onClick={() => {
                        setSelectedAccent(p.accent);
                        setSelectedFg(p.fg);
                      }}
                      style={{ background: p.accent }}
                      title={p.name}
                      aria-label={p.name}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Right Live Cover Preview */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
              <span className="mg-label" style={{ marginBottom: 0 }}>
                {lookingUp ? "Searching Jackets..." : "Cover Specimen"}
              </span>

              <div className="mg-cover-frame" style={{ maxWidth: "168px" }}>
                {coverSource === "ALCHEMIST" && alchemistSvg ? (
                  <div
                    style={{ width: "100%", height: "100%", position: "absolute", inset: 0 }}
                    dangerouslySetInnerHTML={{ __html: alchemistSvg }}
                  />
                ) : coverSource === "POSTER" ? (
                  <PosterCover
                    title={title || "TITLE HERE"}
                    author={author || "Author Name"}
                  />
                ) : coverUrl && coverSource !== "HOUSE" ? (
                  <img src={coverUrl} alt="Cover preview" />
                ) : (
                  <HouseCover
                    title={title || "TITLE HERE"}
                    author={author || "Author Name"}
                    accentColor={selectedAccent}
                    fgColor={selectedFg}
                    motif={selectedMotif}
                  />
                )}
                <div className="mg-cover-spine" aria-hidden="true" />
                <span className="mg-cover-fmt">{format}</span>
              </div>

              {alchemistEpigraph && (
                <div className="mg-book-author" style={{ whiteSpace: "normal", textAlign: "center", maxWidth: "168px" }}>
                  &ldquo;{alchemistEpigraph}&rdquo;
                </div>
              )}

              <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "5px" }}>
                <span className="mg-label" style={{ marginBottom: 0 }}>Cover Edition</span>
                {coverUrl && (
                  <button
                    type="button"
                    className={`mg-btn mg-btn--sm ${
                      ["JACKET", "OPEN_LIBRARY", "GOOGLE_BOOKS", "ITUNES", "UPLOAD"].includes(coverSource)
                        ? "mg-btn--primary"
                        : ""
                    }`}
                    onClick={() => setCoverSource("JACKET")}
                  >
                    Publisher Jacket
                  </button>
                )}

                <button
                  type="button"
                  className={`mg-btn mg-btn--sm ${coverSource === "POSTER" ? "mg-btn--primary" : ""}`}
                  onClick={() => setCoverSource("POSTER")}
                >
                  Monograph Poster
                </button>

                <button
                  type="button"
                  className={`mg-btn mg-btn--sm ${coverSource === "ALCHEMIST" ? "mg-btn--mint" : ""}`}
                  onClick={handleAlchemizeCover}
                  disabled={alchemistLoading}
                >
                  {alchemistLoading ? (
                    <Loader2 size={11} className="mg-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles size={11} strokeWidth={2.2} aria-hidden="true" />
                  )}
                  {alchemistLoading ? "Alchemizing..." : "AI Dream Cover"}
                </button>

                <button
                  type="button"
                  className={`mg-btn mg-btn--sm ${coverSource === "HOUSE" ? "mg-btn--primary" : ""}`}
                  onClick={() => setCoverSource("HOUSE")}
                >
                  House Edition
                </button>
              </div>
            </div>
          </div>

          <div className="mg-modal-foot" style={{ margin: "6px -22px -20px" }}>
            <button type="button" className="mg-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="mg-btn mg-btn--primary" disabled={submitting}>
              <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
              {submitting ? "Binding Volume..." : "Bind & Add to Shelf"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
