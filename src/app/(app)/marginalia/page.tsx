"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import { Loader2, Plus, Sparkles, Zap } from "lucide-react";
import { AppPage } from "@/components/chrome/AppPage";
import { AppLoading } from "@/components/chrome/AppLoading";
import { BookRow, BookStatus } from "@/db/schema";
import { ShelfGrid, ShelfStatusFilter } from "@/components/marginalia/ShelfGrid";
import { AddBookModal } from "@/components/marginalia/AddBookModal";
import { BookDetailView } from "@/components/marginalia/BookDetailView";
import { CoverViewMode, PosterSeries } from "@/lib/marginalia/types";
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
  const [loading, setLoading] = useState(true);
  const [coverMode, setCoverMode] = useState<CoverViewMode>("jackets");
  const [posterSeries, setPosterSeries] = useState<PosterSeries>("daylight");
  const [statusFilter, setStatusFilter] = useState<ShelfStatusFilter>("ALL");
  const [addModalStatus, setAddModalStatus] = useState<BookStatus>("READING");

  const [studioBook, setStudioBook] = useState<BookRow | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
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

  const handleBookUpdated = useCallback((updated: BookRow) => {
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setStudioBook((prev) => (prev && prev.id === updated.id ? updated : prev));
  }, []);

  const handleStepChapter = useCallback(
    async (book: BookRow, nextChapter: number) => {
      const total = book.totalChapters || 1;
      const clamped = Math.max(1, Math.min(total, nextChapter));
      if (clamped === (book.currentChapter || 1)) return;
      playSound.click();
      handleBookUpdated({ ...book, currentChapter: clamped });

      try {
        const res = await fetch(`/api/books/${book.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currentChapter: clamped }),
        });
        if (res.ok) {
          const updated: BookRow = await res.json();
          handleBookUpdated(updated);
        }
      } catch {
        // optimistic update remains visible
      }
    },
    [handleBookUpdated]
  );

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
                setBooks((prev) => prev.filter((b) => b.id !== deletedId));
                fetchBooks();
              }}
            />
          ) : (
            <div className="mg-container">
              {/* Slim Single-Row Header */}
              <header className="mg-topbar">
                <div className="mg-topbar-left">
                  <h1 className="mg-title">Marginalia</h1>
                  <nav className="mg-nav-tabs" aria-label="Shelf status filter">
                    {(
                      [
                        { id: "ALL", label: "All", count: books.length },
                        { id: "READING", label: "Reading", count: readingCount },
                        { id: "UNSTARTED", label: "Queue", count: queueCount },
                        { id: "FINISHED", label: "Done", count: finishedCount },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`mg-nav-tab ${statusFilter === item.id ? "is-active" : ""}`}
                        onClick={() => {
                          playSound.click();
                          setStatusFilter(item.id);
                        }}
                      >
                        <span>{item.label}</span>
                        <span className="mg-nav-count tabular-nums">{item.count}</span>
                      </button>
                    ))}
                  </nav>
                </div>

                <div className="mg-controls">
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
                        className={`mg-seg-btn ${coverMode === mode.id ? "is-active" : ""}`}
                        onClick={() => {
                          playSound.click();
                          setCoverMode(mode.id);
                        }}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>

                  {coverMode === "poster" && (
                    <select
                      aria-label="Monograph series"
                      className="mg-mini-select"
                      value={posterSeries}
                      onChange={(e) => {
                        playSound.click();
                        setPosterSeries(e.target.value as PosterSeries);
                      }}
                    >
                      <option value="daylight">Daylight</option>
                      <option value="neon">Neon</option>
                      <option value="mixed">Mixed</option>
                    </select>
                  )}

                  {coverMode === "dream" && (
                    <button
                      type="button"
                      className="mg-btn mg-btn--sm mg-btn--accent"
                      onClick={handleGenerateAllAiCovers}
                      disabled={alchemizingAll || books.length === 0}
                    >
                      {alchemizingAll ? (
                        <Loader2 size={12} className="mg-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles size={12} strokeWidth={2.2} aria-hidden="true" />
                      )}
                      {alchemizingAll ? "Alchemizing..." : "Alchemize All"}
                    </button>
                  )}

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
                    Add Book
                  </button>
                </div>
              </header>

              {/* Content */}
              {loading ? (
                <div className="mg-empty-box">
                  <Loader2 size={18} className="mg-spin" aria-hidden="true" />
                  <div className="mg-empty-copy">Loading library volumes...</div>
                </div>
              ) : books.length === 0 ? (
                <div className="mg-empty-box">
                  <h2 className="mg-empty-title">Your library shelf is empty</h2>
                  <p className="mg-empty-copy">
                    Add your first book or populate a starter reading shelf of eight classics to test chapter tracking, Ghost Reader sparring, and OCR page capture.
                  </p>
                  <div className="mg-field-group">
                    <button
                      type="button"
                      className="mg-btn mg-btn--primary"
                      onClick={handleSeedSamples}
                      disabled={seeding}
                    >
                      <Zap size={14} strokeWidth={2.2} aria-hidden="true" />
                      {seeding ? "Populating..." : "Load 8 Starter Books"}
                    </button>
                    <button
                      type="button"
                      className="mg-btn"
                      onClick={() => setIsAddModalOpen(true)}
                    >
                      <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
                      Add Book
                    </button>
                  </div>
                </div>
              ) : (
                <ShelfGrid
                  books={books}
                  coverMode={coverMode}
                  posterSeries={posterSeries}
                  statusFilter={statusFilter}
                  alchemizingIds={alchemizingIds}
                  onOpenStudio={(b) => setStudioBook(b)}
                  onStepChapter={handleStepChapter}
                  onTryResolveCover={handleTryResolveCover}
                  onAlchemizeBook={handleGenerateAiCoverForBook}
                />
              )}
            </div>
          )}

          {/* Add Book Modal */}
          <AddBookModal
            isOpen={isAddModalOpen}
            initialStatus={addModalStatus}
            onClose={() => setIsAddModalOpen(false)}
            onBookCreated={(newBook) => {
              setBooks((prev) => [newBook, ...prev]);
              setStudioBook(newBook);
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
