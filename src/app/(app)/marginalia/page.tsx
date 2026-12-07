"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Info,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Zap,
} from "lucide-react";
import { AppPage } from "@/components/chrome/AppPage";
import { AppLoading } from "@/components/chrome/AppLoading";
import { BookRow, BookStatus } from "@/db/schema";
import { ShelfGrid, ShelfStatusFilter } from "@/components/marginalia/ShelfGrid";
import { ReadingDeskInspector } from "@/components/marginalia/ReadingDeskInspector";
import { AddBookModal } from "@/components/marginalia/AddBookModal";
import { BookDetailView } from "@/components/marginalia/BookDetailView";
import { CoverViewMode, PosterSeries, BookStatsSummary } from "@/lib/marginalia/types";
import { playSound } from "@/lib/sound";

const SAMPLE_BOOKS = [
  {
    title: "Designing Data-Intensive Applications",
    author: "Martin Kleppmann",
    isbn: "9781449373320",
    accentColor: "#1B8FA8",
    fgColor: "#FFFFFF",
    motif: "grid",
    format: "PHYSICAL",
    totalChapters: 12,
    currentChapter: 7,
    status: "READING",
    notesCount: 88,
    promotedCount: 22,
  },
  {
    title: "Genius Makers",
    author: "Cade Metz",
    isbn: "9781524742676",
    accentColor: "#7B5CF0",
    fgColor: "#FFFFFF",
    motif: "arcs",
    format: "AUDIO",
    totalChapters: 17,
    currentChapter: 11,
    status: "READING",
    notesCount: 41,
    promotedCount: 9,
  },
  {
    title: "The Dawn of Everything",
    author: "Graeber & Wengrow",
    isbn: "9780374157357",
    accentColor: "#C4562A",
    fgColor: "#FFF6EC",
    motif: "strata",
    format: "AUDIO",
    totalChapters: 14,
    currentChapter: 14,
    status: "FINISHED",
    notesCount: 54,
    promotedCount: 11,
  },
  {
    title: "The Elements of Typographic Style",
    author: "Robert Bringhurst",
    isbn: "9780881792126",
    accentColor: "#2E6B3E",
    fgColor: "#F4F1E6",
    motif: "rules",
    format: "PHYSICAL",
    totalChapters: 10,
    currentChapter: 10,
    status: "FINISHED",
    notesCount: 37,
    promotedCount: 8,
  },
  {
    title: "Shape Up",
    author: "Ryan Singer",
    isbn: null,
    accentColor: "#D8A200",
    fgColor: "#141005",
    motif: "blocks",
    format: "EBOOK",
    totalChapters: 14,
    currentChapter: 14,
    status: "FINISHED",
    notesCount: 22,
    promotedCount: 5,
  },
  {
    title: "Crafting Interpreters",
    author: "Robert Nystrom",
    isbn: "9780990582939",
    accentColor: "#4A4A46",
    fgColor: "#F2EFE8",
    motif: "grid",
    format: "PHYSICAL",
    totalChapters: 30,
    currentChapter: 1,
    status: "UNSTARTED",
    notesCount: 0,
    promotedCount: 0,
  },
  {
    title: "The Mom Test",
    author: "Rob Fitzpatrick",
    isbn: "9781492180746",
    accentColor: "#C2185B",
    fgColor: "#FFF0F5",
    motif: "diag",
    format: "EBOOK",
    totalChapters: 8,
    currentChapter: 8,
    status: "FINISHED",
    notesCount: 19,
    promotedCount: 4,
  },
  {
    title: "Kafka: The Definitive Guide",
    author: "Narkhede, Shapira & Palino",
    isbn: "9781491936160",
    accentColor: "#7A5230",
    fgColor: "#F6EEE2",
    motif: "strata",
    format: "PHYSICAL",
    totalChapters: 12,
    currentChapter: 1,
    status: "UNSTARTED",
    notesCount: 0,
    promotedCount: 0,
  },
];

function MarginaliaPageContent() {
  const [books, setBooks] = useState<BookRow[]>([]);
  const [stats, setStats] = useState<BookStatsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [coverMode, setCoverMode] = useState<CoverViewMode>("jackets");
  const [posterSeries, setPosterSeries] = useState<PosterSeries>("daylight");
  const [statusFilter, setStatusFilter] = useState<ShelfStatusFilter>("ALL");
  const [addModalStatus, setAddModalStatus] = useState<BookStatus>("READING");

  // previewBookId targets the right-hand Live Reading Desk inspector;
  // studioBook opens the full BookDetailView studio workbench.
  const [previewBookId, setPreviewBookId] = useState<string | null>(null);
  const [studioBook, setStudioBook] = useState<BookRow | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [showProvenance, setShowProvenance] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [alchemizingIds, setAlchemizingIds] = useState<Record<string, boolean>>({});
  const [alchemizingAll, setAlchemizingAll] = useState(false);

  const readingCount = useMemo(
    () => books.filter((b) => b.status === "READING").length,
    [books]
  );
  const queueCount = useMemo(
    () => books.filter((b) => b.status === "UNSTARTED").length,
    [books]
  );
  const finishedCount = useMemo(
    () => books.filter((b) => b.status === "FINISHED").length,
    [books]
  );

  // Restore saved cover presentation preferences
  useEffect(() => {
    try {
      const savedMode = localStorage.getItem("hoard-marginalia-cover-mode") as CoverViewMode | null;
      if (savedMode && ["jackets", "poster", "dream", "house"].includes(savedMode)) {
        setCoverMode(savedMode);
      }
      const savedSeries = localStorage.getItem("hoard-marginalia-poster-series") as PosterSeries | null;
      if (savedSeries && ["daylight", "neon", "mixed"].includes(savedSeries)) {
        setPosterSeries(savedSeries);
      }
      // Clean up any legacy data-paper attribute so global Hoard themes govern cleanly
      document.documentElement.removeAttribute("data-paper");
    } catch {
      // ignore
    }
  }, []);

  const fetchBooks = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/books");
      if (res.ok) {
        const data = await res.json();
        setBooks(data.books || []);
        setStats(data.stats || null);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBooks();
  }, [fetchBooks]);

  useEffect(() => {
    try {
      localStorage.setItem("hoard-marginalia-cover-mode", coverMode);
    } catch {
      // ignore
    }
  }, [coverMode]);

  useEffect(() => {
    try {
      localStorage.setItem("hoard-marginalia-poster-series", posterSeries);
    } catch {
      // ignore
    }
  }, [posterSeries]);

  const activePreviewBook = useMemo(() => {
    if (books.length === 0) return null;
    if (previewBookId) {
      const match = books.find((b) => b.id === previewBookId);
      if (match) return match;
    }
    if (statusFilter !== "ALL") {
      const filteredMatch = books.find((b) => b.status === statusFilter);
      if (filteredMatch) return filteredMatch;
    }
    return books.find((b) => b.status === "READING") || books[0];
  }, [books, previewBookId, statusFilter]);

  const handleBookUpdated = useCallback((updated: BookRow) => {
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setStudioBook((prev) => (prev && prev.id === updated.id ? updated : prev));
  }, []);

  const handleTryResolveCover = async (book: BookRow) => {
    try {
      playSound.click();
      const res = await fetch("/api/books/lookup-cover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: book.title,
          author: book.author,
          isbn: book.isbn || undefined,
          format: book.format,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const candidateUrl = data.best?.coverUrl;
      const candidateSource = data.best?.coverSource;
      if (!candidateUrl || candidateSource === "HOUSE") {
        setStudioBook(book);
        return;
      }
      const patchRes = await fetch(`/api/books/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coverUrl: candidateUrl,
          coverSource: candidateSource,
        }),
      });
      if (patchRes.ok) {
        const updated: BookRow = await patchRes.json();
        handleBookUpdated(updated);
        playSound.fileIt();
      }
    } catch {
      setStudioBook(book);
    }
  };

  const handleGenerateAiCoverForBook = async (book: BookRow) => {
    try {
      setAlchemizingIds((prev) => ({ ...prev, [book.id]: true }));
      playSound.click();

      const bookChapters = Array.isArray(book.chapters)
        ? (book.chapters as Array<{ title?: string }>)
            .map((c) => c.title || "")
            .filter(Boolean)
        : undefined;

      const res = await fetch("/api/books/generate-cover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: book.title,
          author: book.author,
          description: book.summary?.oneLiner || book.summary?.executiveSummary || undefined,
          coreThemes: book.summary?.coreThemes || undefined,
          chapters: bookChapters && bookChapters.length > 0 ? bookChapters : undefined,
        }),
      });

      if (!res.ok) throw new Error("Failed to generate cover");

      const data = await res.json();
      const generated = data.cover;
      const svgDataUri =
        generated.dataUri ||
        `data:image/svg+xml;utf8,${encodeURIComponent(generated.svgMarkup)}`;

      const originalIsHttp =
        book.coverUrl && !book.coverUrl.startsWith("data:image/svg+xml");
      const patchRes = await fetch(`/api/books/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customCoverUrl: svgDataUri,
          coverUrl: originalIsHttp ? book.coverUrl : svgDataUri,
          coverSource: originalIsHttp ? book.coverSource : "ALCHEMIST",
          accentColor: generated.accentColor || book.accentColor,
          fgColor: generated.fgColor || book.fgColor,
        }),
      });

      if (patchRes.ok) {
        const updated: BookRow = await patchRes.json();
        handleBookUpdated(updated);
        playSound.fileIt();
      }
    } catch {
      // ignore
    } finally {
      setAlchemizingIds((prev) => {
        const next = { ...prev };
        delete next[book.id];
        return next;
      });
    }
  };

  const handleGenerateAllAiCovers = async () => {
    const ungenerated = books.filter(
      (b) =>
        (!b.customCoverUrl || !b.customCoverUrl.startsWith("data:image/svg+xml")) &&
        (!b.coverUrl || !b.coverUrl.startsWith("data:image/svg+xml"))
    );
    if (ungenerated.length === 0) return;

    try {
      setAlchemizingAll(true);
      playSound.click();
      for (const book of ungenerated) {
        await handleGenerateAiCoverForBook(book);
      }
    } finally {
      setAlchemizingAll(false);
    }
  };

  const handleSeedSamples = async () => {
    try {
      setSeeding(true);
      playSound.click();
      for (const sample of SAMPLE_BOOKS) {
        await fetch("/api/books", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sample),
        });
      }
      await fetchBooks();
      playSound.fileIt();
    } catch {
      // ignore
    } finally {
      setSeeding(false);
    }
  };

  const totalVols = stats?.totalVolumes || books.length;
  const totalNotes =
    stats?.totalNotes || books.reduce((acc, b) => acc + (b.notesCount || 0), 0);
  const totalPromoted =
    stats?.totalPromoted || books.reduce((acc, b) => acc + (b.promotedCount || 0), 0);

  const safeDivisor = Math.max(1, books.length);
  const readingShare = (readingCount / safeDivisor) * 100;
  const queueShare = (queueCount / safeDivisor) * 100;
  const finishedShare = (finishedCount / safeDivisor) * 100;

  return (
    <AppPage variant="flush">
      <div className="mg-scroll-view">
        <div className="mg-shell">
          {studioBook ? (
            <BookDetailView
              book={studioBook}
              coverMode={coverMode}
              posterSeries={posterSeries}
              onTryResolveCover={handleTryResolveCover}
              onBack={() => {
                setStudioBook(null);
                fetchBooks();
              }}
              onUpdateBook={handleBookUpdated}
              onDeleteBook={(deletedId) => {
                setStudioBook(null);
                if (previewBookId === deletedId) setPreviewBookId(null);
                setBooks((prev) => prev.filter((b) => b.id !== deletedId));
                fetchBooks();
              }}
            />
          ) : (
            <>
              {/* ── EDITION COMMAND RIBBON ── */}
              <header className="mg-topbar">
                <div className="mg-brand">
                  <h1 className="mg-title">Marginalia</h1>
                  <div className="mg-tally tabular-nums">
                    <span>{totalVols} Vol</span>
                    <span className="mg-tally-sep">/</span>
                    <span>{totalNotes} Notes</span>
                    <span className="mg-tally-sep">/</span>
                    <span>{totalPromoted} Minted</span>
                  </div>
                </div>

                <div className="mg-controls">
                  {/* Status Filter Group */}
                  <div className="mg-seg" role="group" aria-label="Shelf status filter">
                    <button
                      type="button"
                      className={`mg-seg-btn ${statusFilter === "ALL" ? "is-active" : ""}`}
                      onClick={() => {
                        playSound.click();
                        setStatusFilter("ALL");
                      }}
                    >
                      All <span className="mg-seg-count tabular-nums">{books.length}</span>
                    </button>
                    <button
                      type="button"
                      className={`mg-seg-btn ${statusFilter === "READING" ? "is-active" : ""}`}
                      onClick={() => {
                        playSound.click();
                        setStatusFilter("READING");
                      }}
                    >
                      <BookOpen size={12} strokeWidth={2.2} aria-hidden="true" />
                      Reading <span className="mg-seg-count tabular-nums">{readingCount}</span>
                    </button>
                    <button
                      type="button"
                      className={`mg-seg-btn ${statusFilter === "UNSTARTED" ? "is-active" : ""}`}
                      onClick={() => {
                        playSound.click();
                        setStatusFilter("UNSTARTED");
                      }}
                    >
                      <Clock size={12} strokeWidth={2.2} aria-hidden="true" />
                      Queue <span className="mg-seg-count tabular-nums">{queueCount}</span>
                    </button>
                    <button
                      type="button"
                      className={`mg-seg-btn ${statusFilter === "FINISHED" ? "is-active" : ""}`}
                      onClick={() => {
                        playSound.click();
                        setStatusFilter("FINISHED");
                      }}
                    >
                      <CheckCircle2 size={12} strokeWidth={2.2} aria-hidden="true" />
                      Done <span className="mg-seg-count tabular-nums">{finishedCount}</span>
                    </button>
                  </div>

                  {/* Cover View Mode Switcher */}
                  <div className="mg-seg" role="group" aria-label="Cover edition style">
                    {(
                      [
                        { id: "jackets", label: "Jackets" },
                        { id: "poster", label: "Monograph" },
                        { id: "dream", label: "Dream" },
                        { id: "house", label: "House" },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        className={`mg-seg-btn mg-seg-btn--ink ${
                          coverMode === mode.id ? "is-active" : ""
                        }`}
                        onClick={() => {
                          playSound.click();
                          setCoverMode(mode.id);
                        }}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="mg-btn mg-btn--sm"
                    onClick={() => setShowProvenance((prev) => !prev)}
                    aria-expanded={showProvenance}
                    title="Inspect cover resolution hierarchy"
                  >
                    <Info size={13} strokeWidth={2.2} aria-hidden="true" />
                    Provenance
                  </button>

                  <button
                    type="button"
                    className="mg-btn mg-btn--primary"
                    onClick={() => {
                      playSound.click();
                      setAddModalStatus("READING");
                      setIsAddModalOpen(true);
                    }}
                  >
                    <Plus size={14} strokeWidth={2.3} aria-hidden="true" />
                    Bind Volume
                  </button>
                </div>
              </header>

              {/* Contextual Edition Sub-Ribbon (Monograph Series or Dream Batch Alchemy) */}
              {(coverMode === "poster" || coverMode === "dream") && (
                <div className="mg-subribbon">
                  {coverMode === "poster" ? (
                    <>
                      <span className="mg-subribbon-meta">
                        <Layers size={12} strokeWidth={2.2} style={{ verticalAlign: "-2px", marginRight: "6px" }} aria-hidden="true" />
                        Poster Monograph Edition
                      </span>
                      <div className="mg-seg" role="group" aria-label="Poster series">
                        {(["daylight", "neon", "mixed"] as PosterSeries[]).map((series) => (
                          <button
                            key={series}
                            type="button"
                            className={`mg-seg-btn ${posterSeries === series ? "is-active" : ""}`}
                            onClick={() => {
                              playSound.click();
                              setPosterSeries(series);
                            }}
                          >
                            {series}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="mg-subribbon-meta">
                        <Sparkles size={12} strokeWidth={2.2} style={{ verticalAlign: "-2px", marginRight: "6px" }} aria-hidden="true" />
                        AI Dream Generator — bespoke algorithmic or Gemini-painted vector jackets
                      </span>
                      <button
                        type="button"
                        className="mg-btn mg-btn--sm mg-btn--primary"
                        onClick={handleGenerateAllAiCovers}
                        disabled={alchemizingAll || books.length === 0}
                      >
                        {alchemizingAll ? (
                          <Loader2 size={12} className="mg-spin" aria-hidden="true" />
                        ) : (
                          <Sparkles size={12} strokeWidth={2.2} aria-hidden="true" />
                        )}
                        {alchemizingAll ? "Alchemizing Shelf..." : "Alchemize Missing Covers"}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Optional Collapsible Provenance Chain */}
              {showProvenance && (
                <section className="mg-provenance" aria-label="Cover resolution provenance">
                  <div className="mg-provenance-head">
                    <span>Jacket Resolution Fallback Chain</span>
                    <button
                      type="button"
                      className="mg-btn mg-btn--sm"
                      onClick={() => setShowProvenance(false)}
                    >
                      Close
                    </button>
                  </div>
                  <div className="mg-provenance-grid">
                    <div className="mg-provenance-row">
                      <div className="mg-provenance-top">
                        <span className="mg-provenance-src">01 · Open Library &amp; ISBN</span>
                        <span className="mg-provenance-badge">Primary</span>
                      </div>
                      <div className="mg-provenance-desc">
                        Resolves canonical ISBN jackets and Open Library works before querying external catalogs.
                      </div>
                    </div>
                    <div className="mg-provenance-row">
                      <div className="mg-provenance-top">
                        <span className="mg-provenance-src">02 · Google Books &amp; Audio</span>
                        <span className="mg-provenance-badge">Metadata</span>
                      </div>
                      <div className="mg-provenance-desc">
                        Extracts page totals, audiobook duration, chapter counts, and high-res covers.
                      </div>
                    </div>
                    <div className="mg-provenance-row">
                      <div className="mg-provenance-top">
                        <span className="mg-provenance-src">03 · Hoard House &amp; Dream SVG</span>
                        <span className="mg-provenance-badge is-fallback">Zero Broken URLs</span>
                      </div>
                      <div className="mg-provenance-desc">
                        Deterministically generates crisp cloth geometry, monograph posters, or Gemini bespoke SVG covers.
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* ── DUAL-PANE READING WORKBENCH ── */}
              <div className="mg-workbench">
                {/* LEFT: Proportional Status Strip + Zero-Gap Cover Specimen Catalog */}
                <main className="mg-catalog-pane">
                  {books.length > 0 && (
                    <div className="mg-status-strip-wrap">
                      <div className="mg-status-bar" aria-label="Shelf status proportions">
                        {readingCount > 0 && (
                          <div
                            className="mg-status-seg mg-status-seg--reading"
                            style={{ width: `${readingShare}%` }}
                            onClick={() => setStatusFilter("READING")}
                            title={`Currently Reading: ${readingCount}`}
                          />
                        )}
                        {queueCount > 0 && (
                          <div
                            className="mg-status-seg mg-status-seg--queue"
                            style={{ width: `${queueShare}%` }}
                            onClick={() => setStatusFilter("UNSTARTED")}
                            title={`Queue: ${queueCount}`}
                          />
                        )}
                        {finishedCount > 0 && (
                          <div
                            className="mg-status-seg mg-status-seg--finished"
                            style={{ width: `${finishedShare}%` }}
                            onClick={() => setStatusFilter("FINISHED")}
                            title={`Finished: ${finishedCount}`}
                          />
                        )}
                      </div>

                      <div className="mg-status-legend">
                        <div className="mg-legend-items">
                          <button
                            type="button"
                            className={`mg-legend-item ${statusFilter === "UNSTARTED" || statusFilter === "FINISHED" ? "is-muted" : ""}`}
                            onClick={() =>
                              setStatusFilter(statusFilter === "READING" ? "ALL" : "READING")
                            }
                          >
                            <span className="mg-legend-swatch mg-legend-swatch--reading" />
                            <span>Reading</span>
                            <span className="tabular-nums">{readingCount}</span>
                          </button>
                          <button
                            type="button"
                            className={`mg-legend-item ${statusFilter === "READING" || statusFilter === "FINISHED" ? "is-muted" : ""}`}
                            onClick={() =>
                              setStatusFilter(statusFilter === "UNSTARTED" ? "ALL" : "UNSTARTED")
                            }
                          >
                            <span className="mg-legend-swatch mg-legend-swatch--queue" />
                            <span>Queue</span>
                            <span className="tabular-nums">{queueCount}</span>
                          </button>
                          <button
                            type="button"
                            className={`mg-legend-item ${statusFilter === "READING" || statusFilter === "UNSTARTED" ? "is-muted" : ""}`}
                            onClick={() =>
                              setStatusFilter(statusFilter === "FINISHED" ? "ALL" : "FINISHED")
                            }
                          >
                            <span className="mg-legend-swatch mg-legend-swatch--finished" />
                            <span>Finished</span>
                            <span className="tabular-nums">{finishedCount}</span>
                          </button>
                        </div>
                        <span className="mg-legend-note">
                          Click volume to inspect · Double-click for studio
                        </span>
                      </div>
                    </div>
                  )}

                  {loading ? (
                    <div className="mg-empty-box">
                      <Loader2 size={18} className="mg-spin" aria-hidden="true" />
                      <div className="mg-empty-copy">Loading library volumes...</div>
                    </div>
                  ) : books.length === 0 ? (
                    <div className="mg-empty-box">
                      <h2 className="mg-empty-title">Your library shelf is empty</h2>
                      <p className="mg-empty-copy">
                        Bind your first print, ebook, or audiobook volume, or populate a starter reading shelf of eight classics to test chapter tracking, Ghost Reader sparring, and OCR page capture.
                      </p>
                      <div className="mg-field-group">
                        <button
                          type="button"
                          className="mg-btn mg-btn--primary"
                          onClick={handleSeedSamples}
                          disabled={seeding}
                        >
                          <Zap size={14} strokeWidth={2.2} aria-hidden="true" />
                          {seeding ? "Populating Shelf..." : "Load 8 Editorial Volumes"}
                        </button>
                        <button
                          type="button"
                          className="mg-btn"
                          onClick={() => setIsAddModalOpen(true)}
                        >
                          <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
                          Bind First Volume
                        </button>
                      </div>
                    </div>
                  ) : (
                    <ShelfGrid
                      books={books}
                      coverMode={coverMode}
                      posterSeries={posterSeries}
                      statusFilter={statusFilter}
                      selectedBookId={activePreviewBook?.id || null}
                      alchemizingIds={alchemizingIds}
                      onSelectBook={(b) => setPreviewBookId(b.id)}
                      onOpenStudio={(b) => setStudioBook(b)}
                      onOpenAddModal={(defaultStatus) => {
                        setAddModalStatus(defaultStatus || "READING");
                        setIsAddModalOpen(true);
                      }}
                      onTryResolveCover={handleTryResolveCover}
                      onAlchemizeBook={handleGenerateAiCoverForBook}
                    />
                  )}
                </main>

                {/* RIGHT: Sticky Reversed-Ink Live Reading Desk */}
                <ReadingDeskInspector
                  book={activePreviewBook}
                  totalBooks={books.length}
                  coverMode={coverMode}
                  posterSeries={posterSeries}
                  isAlchemizing={
                    activePreviewBook ? Boolean(alchemizingIds[activePreviewBook.id]) : false
                  }
                  onOpenStudio={(b) => setStudioBook(b)}
                  onUpdateBook={handleBookUpdated}
                  onAlchemize={handleGenerateAiCoverForBook}
                  onOpenAddModal={() => {
                    setAddModalStatus("READING");
                    setIsAddModalOpen(true);
                  }}
                  onSeedSamples={handleSeedSamples}
                  seeding={seeding}
                />
              </div>
            </>
          )}

          {/* ── ADD BOOK MODAL ── */}
          <AddBookModal
            isOpen={isAddModalOpen}
            initialStatus={addModalStatus}
            onClose={() => setIsAddModalOpen(false)}
            onBookCreated={(newBook) => {
              setBooks((prev) => [newBook, ...prev]);
              setPreviewBookId(newBook.id);
            }}
          />
        </div>
      </div>
    </AppPage>
  );
}

export default function MarginaliaPage() {
  return (
    <Suspense fallback={<AppLoading label="LOADING THE SHELF..." />}>
      <MarginaliaPageContent />
    </Suspense>
  );
}
