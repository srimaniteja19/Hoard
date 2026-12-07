"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FlaskConical,
  Headphones,
  HelpCircle,
  Landmark,
  Lightbulb,
  ListTree,
  Loader2,
  PenLine,
  Plus,
  Quote,
  Sparkles,
  Tablet,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import {
  BookRow,
  MarginaliaRow,
  MarginaliaPendingMarkRow,
  MarginaliaKind,
  BookStatus,
} from "@/db/schema";
import { BookCoverFrame } from "./BookCoverFrame";
import { ReadingSynthesisModal } from "./ReadingSynthesisModal";
import { TableOfContentsModal } from "./TableOfContentsModal";
import { BookSummaryModal } from "./BookSummaryModal";
import { ChapterItem, CoverViewMode, PosterSeries } from "@/lib/marginalia/types";
import { cleanChapterTitle } from "@/lib/marginalia/chapterExtractor";
import { playSound } from "@/lib/sound";

type GhostPersona = "SOCRATES" | "NIETZSCHE" | "FEYNMAN" | "MARCUS_AURELIUS" | "AUTHOR";

const PERSONA_CONFIG: Record<
  GhostPersona,
  { label: string; Icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }
> = {
  SOCRATES: { label: "Socrates", Icon: HelpCircle },
  NIETZSCHE: { label: "Nietzsche", Icon: Zap },
  FEYNMAN: { label: "Feynman", Icon: FlaskConical },
  MARCUS_AURELIUS: { label: "Marcus Aurelius", Icon: Landmark },
  AUTHOR: { label: "Author", Icon: PenLine },
};

interface BookDetailViewProps {
  book: BookRow;
  coverMode?: CoverViewMode;
  posterSeries?: PosterSeries;
  initialNotes?: MarginaliaRow[];
  onTryResolveCover?: (book: BookRow) => void;
  onBack: () => void;
  onUpdateBook: (updated: BookRow) => void;
  onDeleteBook?: (bookId: string) => void;
}

export const BookDetailView: React.FC<BookDetailViewProps> = ({
  book: initialBook,
  coverMode = "jackets",
  posterSeries = "daylight",
  initialNotes,
  onTryResolveCover,
  onBack,
  onUpdateBook,
  onDeleteBook,
}) => {
  const [book, setBook] = useState<BookRow>(initialBook);
  const [notes, setNotes] = useState<MarginaliaRow[]>(initialNotes || []);
  const [pendingMarks, setPendingMarks] = useState<MarginaliaPendingMarkRow[]>([]);
  const [loading, setLoading] = useState(initialNotes === undefined);

  const [captureMode, setCaptureMode] = useState<MarginaliaKind>("VERBATIM");
  const [quoteInput, setQuoteInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [chapterInput, setChapterInput] = useState(String(book.currentChapter || 1));
  const [pageInput, setPageInput] = useState(book.currentPage ? String(book.currentPage) : "");
  const [timestampInput, setTimestampInput] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);

  const [newMarkTime, setNewMarkTime] = useState("");
  const [newMarkNote, setNewMarkNote] = useState("");
  const [addingMark, setAddingMark] = useState(false);

  const [filterChapter, setFilterChapter] = useState<number | "ALL">("ALL");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmDeleteBook, setConfirmDeleteBook] = useState(false);
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState<string | null>(null);

  const [sparringNote, setSparringNote] = useState<MarginaliaRow | null>(null);
  const [selectedPersona, setSelectedPersona] = useState<GhostPersona>("SOCRATES");
  const [ghostResponse, setGhostResponse] = useState<string>("");
  const [ghostLoading, setGhostLoading] = useState(false);

  const [ocrScanning, setOcrScanning] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [synthesisModalOpen, setSynthesisModalOpen] = useState(false);
  const [synthesisData, setSynthesisData] = useState<any>(null);
  const [synthesisLoading, setSynthesisLoading] = useState(false);

  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const [tocModalOpen, setTocModalOpen] = useState(false);
  const [resolvingToc, setResolvingToc] = useState(false);
  const [generatingCover, setGeneratingCover] = useState(false);

  const chapters: ChapterItem[] = (book.chapters as ChapterItem[]) || [];
  const currentChapterObj = chapters.find(
    (c) => c.number === (book.currentChapter || 1)
  );
  const currentChapterTitle = currentChapterObj?.title
    ? cleanChapterTitle(currentChapterObj.title)
    : null;

  useEffect(() => {
    if (initialNotes !== undefined) return;
    let active = true;
    async function loadData() {
      try {
        setLoading(true);
        const res = await fetch(`/api/books/${book.id}`);
        if (res.ok && active) {
          const data = await res.json();
          setBook(data.book);
          setNotes(data.marginalia || []);
          setPendingMarks(data.pendingMarks || []);
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [book.id, initialNotes]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  const handleAutoResolveToc = async () => {
    try {
      setResolvingToc(true);
      playSound.click();
      showToast("Resolving Table of Contents...");
      const res = await fetch(`/api/books/${book.id}/chapters`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setBook(data.book);
        onUpdateBook(data.book);
        playSound.fileIt();
        showToast(`Resolved ${data.chapters.length} chapter titles`);
      } else {
        showToast("Could not resolve chapter names");
      }
    } catch {
      showToast("Error resolving chapters");
    } finally {
      setResolvingToc(false);
    }
  };

  const handleOpenSummary = () => {
    playSound.click();
    setSummaryModalOpen(true);
  };

  const handleGenerateSummary = async () => {
    try {
      setSummaryLoading(true);
      playSound.click();
      showToast("Synthesizing Chapter Intelligence Briefing...");
      const res = await fetch(`/api/books/${book.id}/summary`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setBook(data.book);
        onUpdateBook(data.book);
        playSound.fileIt();
        showToast("Chapter Briefing generated");
      } else {
        showToast("Failed to generate chapter summary");
      }
    } catch {
      showToast("Error generating chapter summary");
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleUpdateProgress = async (newChapter: number, newStatus?: BookStatus) => {
    try {
      playSound.click();
      const payload: Partial<BookRow> = {
        currentChapter: newChapter,
        ...(newStatus ? { status: newStatus } : {}),
      };
      if (newChapter >= (book.totalChapters || 1) && !newStatus) {
        payload.status = "FINISHED";
      }

      const res = await fetch(`/api/books/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const updated = await res.json();
        setBook(updated);
        onUpdateBook(updated);
        setChapterInput(String(updated.currentChapter || 1));
      }
    } catch {
      // ignore
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteInput.trim() && !noteInput.trim()) return;

    try {
      setSubmittingNote(true);
      playSound.click();

      const res = await fetch(`/api/books/${book.id}/marginalia`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: captureMode,
          quote: quoteInput.trim() || undefined,
          note: noteInput.trim() || undefined,
          chapter: parseInt(chapterInput, 10) || book.currentChapter || 1,
          page: pageInput ? parseInt(pageInput, 10) : undefined,
          timestamp: timestampInput.trim() || undefined,
        }),
      });

      if (res.ok) {
        const created: MarginaliaRow = await res.json();
        setNotes((prev) => [created, ...prev]);
        setQuoteInput("");
        setNoteInput("");
        setTimestampInput("");
        playSound.fileIt();
        showToast("Note bound to marginalia");
        setBook((prev) => ({
          ...prev,
          notesCount: (prev.notesCount || 0) + 1,
        }));
      }
    } catch {
      showToast("Error saving note");
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleGenerateAiCover = async () => {
    try {
      setGeneratingCover(true);
      const bookChapters = Array.isArray(book.chapters)
        ? (book.chapters as Array<{ title?: string }>).map((c) => c.title || "").filter(Boolean)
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

      if (!res.ok) throw new Error("Failed to generate AI cover");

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
        setBook(updated);
        onUpdateBook(updated);
        playSound.fileIt();
        showToast("AI Dream Cover bound to volume");
      }
    } catch {
      showToast("Failed to generate AI Dream Cover");
    } finally {
      setGeneratingCover(false);
    }
  };

  const handleStartSparring = async (note: MarginaliaRow, persona?: GhostPersona) => {
    const activePersona = persona || selectedPersona;
    setSparringNote(note);
    setSelectedPersona(activePersona);
    setGhostResponse("");
    setGhostLoading(true);
    playSound.click();

    try {
      const res = await fetch(`/api/books/${book.id}/marginalia/ghost-reader`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteContent: note.note,
          quote: note.quote,
          chapter: note.chapter,
          persona: activePersona,
        }),
      });

      if (res.ok && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          accumulated += decoder.decode(value, { stream: true });
          setGhostResponse(accumulated);
        }
        playSound.fileIt();
      }
    } catch {
      showToast("Ghost Reader unavailable");
    } finally {
      setGhostLoading(false);
    }
  };

  const handleSaveGhostNote = async () => {
    if (!ghostResponse || !sparringNote) return;
    try {
      playSound.click();
      const res = await fetch(`/api/books/${book.id}/marginalia`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "COUNTER",
          quote: sparringNote.quote || sparringNote.note,
          note: `[${PERSONA_CONFIG[selectedPersona].label}]: ${ghostResponse}`,
          chapter: sparringNote.chapter,
          page: sparringNote.page,
        }),
      });

      if (res.ok) {
        const created: MarginaliaRow = await res.json();
        setNotes((prev) => [created, ...prev]);
        setSparringNote(null);
        setGhostResponse("");
        playSound.fileIt();
        showToast("Ghost critique bound as counter-note");
      }
    } catch {
      // ignore
    }
  };

  const handleOcrFile = async (file: File) => {
    try {
      setOcrScanning(true);
      playSound.click();
      showToast("Scanning page with Vision OCR...");

      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        const res = await fetch("/api/books/ocr-snapper", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType: file.type,
            bookTitle: book.title,
            bookAuthor: book.author,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const scan = data.result;
          if (scan.quote) setQuoteInput(scan.quote);
          if (scan.pageNumber) setPageInput(String(scan.pageNumber));
          if (scan.chapterTitle) {
            const match = scan.chapterTitle.match(/\d+/);
            if (match) setChapterInput(match[0]);
          }
          if (scan.suggestedReflection) {
            setNoteInput(scan.suggestedReflection);
          }
          setCaptureMode("VERBATIM");
          playSound.fileIt();
          showToast("Highlight & page parsed via OCR");
        } else {
          showToast("Could not scan text from image");
        }
        setOcrScanning(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setOcrScanning(false);
      showToast("OCR scanning failed");
    }
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf("image") !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            handleOcrFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [book.title, book.author]);

  const handleOpenSynthesis = async () => {
    setSynthesisModalOpen(true);
    if (!synthesisData) {
      await fetchSynthesis();
    }
  };

  const fetchSynthesis = async () => {
    try {
      setSynthesisLoading(true);
      playSound.click();
      const res = await fetch(`/api/books/${book.id}/synthesis`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setSynthesisData(data.synthesis);
        playSound.fileIt();
      } else {
        const err = await res.json();
        showToast(err.error || "Synthesis failed");
      }
    } catch {
      showToast("Error creating reading synthesis");
    } finally {
      setSynthesisLoading(false);
    }
  };

  const handlePromote = async (noteId: string, target: "TIL" | "TODO") => {
    try {
      playSound.click();
      const res = await fetch(`/api/books/${book.id}/marginalia/${noteId}/promote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });

      if (res.ok) {
        const data = await res.json();
        setNotes((prev) =>
          prev.map((n) =>
            n.id === noteId
              ? { ...n, promotedTo: target, promotedId: data.tilId || data.todoId }
              : n
          )
        );
        playSound.pin(true);
        showToast(target === "TIL" ? `Minted as TIL #${data.shortHash}` : "Added to Todos");
        setBook((prev) => ({
          ...prev,
          promotedCount: (prev.promotedCount || 0) + 1,
        }));
      }
    } catch {
      showToast("Failed to promote note");
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      playSound.bury();
      const res = await fetch(`/api/books/${book.id}/marginalia/${noteId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setNotes((prev) => prev.filter((n) => n.id !== noteId));
        setBook((prev) => ({
          ...prev,
          notesCount: Math.max(0, (prev.notesCount || 0) - 1),
        }));
        setConfirmDeleteNoteId(null);
        showToast("Note deleted");
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteVolume = async () => {
    try {
      playSound.bury();
      const res = await fetch(`/api/books/${book.id}`, { method: "DELETE" });
      if (res.ok) {
        onDeleteBook?.(book.id);
        onBack();
      }
    } catch {
      showToast("Failed to remove volume");
    }
  };

  const handleAddPendingMark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMarkTime.trim()) return;

    try {
      setAddingMark(true);
      playSound.click();

      const res = await fetch(`/api/books/${book.id}/pending-marks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timestamp: newMarkTime.trim(),
          chapter: parseInt(chapterInput, 10) || book.currentChapter,
          note: newMarkNote.trim() || undefined,
        }),
      });

      if (res.ok) {
        const created: MarginaliaPendingMarkRow = await res.json();
        setPendingMarks((prev) => [...prev, created]);
        setNewMarkTime("");
        setNewMarkNote("");
        showToast("Timestamp bookmarked");
      }
    } catch {
      // ignore
    } finally {
      setAddingMark(false);
    }
  };

  const handleConvertMark = (mark: MarginaliaPendingMarkRow) => {
    playSound.click();
    setTimestampInput(mark.timestamp);
    if (mark.chapter) setChapterInput(String(mark.chapter));
    if (mark.note) setNoteInput(mark.note);
    fetch(`/api/books/${book.id}/pending-marks`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markId: mark.id, status: "PROCESSED" }),
    }).then(() => {
      setPendingMarks((prev) => prev.filter((m) => m.id !== mark.id));
    });
  };

  const filteredNotes =
    filterChapter === "ALL"
      ? notes
      : notes.filter((n) => n.chapter === filterChapter);

  return (
    <div className="mg-studio">
      {/* Studio Top Navigation Ribbon */}
      <header className="mg-studio-topbar">
        <div className="mg-studio-actions">
          <button
            type="button"
            className="mg-btn mg-btn--sm"
            onClick={() => {
              playSound.click();
              onBack();
            }}
          >
            <ArrowLeft size={13} strokeWidth={2.2} aria-hidden="true" />
            Shelf
          </button>

          <span className="mg-tag-chip">
            {book.format === "AUDIO" ? (
              <Headphones size={11} strokeWidth={2.2} style={{ verticalAlign: "-1px", marginRight: "4px" }} aria-hidden="true" />
            ) : book.format === "EBOOK" ? (
              <Tablet size={11} strokeWidth={2.2} style={{ verticalAlign: "-1px", marginRight: "4px" }} aria-hidden="true" />
            ) : (
              <BookOpen size={11} strokeWidth={2.2} style={{ verticalAlign: "-1px", marginRight: "4px" }} aria-hidden="true" />
            )}
            {book.format}
          </span>

          <select
            aria-label="Reading status"
            className="mg-select mg-select--compact"
            value={book.status}
            onChange={(e) =>
              handleUpdateProgress(book.currentChapter || 1, e.target.value as BookStatus)
            }
          >
            <option value="READING">Reading</option>
            <option value="FINISHED">Finished</option>
            <option value="UNSTARTED">Queue / Unstarted</option>
            <option value="PAUSED">Paused</option>
            <option value="WANT_TO_READ">Want to Read</option>
          </select>

          {confirmDeleteBook ? (
            <div className="mg-field-group">
              <button
                type="button"
                className="mg-btn mg-btn--sm mg-btn--danger"
                onClick={handleDeleteVolume}
              >
                Confirm Remove
              </button>
              <button
                type="button"
                className="mg-btn mg-btn--sm"
                onClick={() => setConfirmDeleteBook(false)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="mg-btn mg-btn--sm"
              onClick={() => setConfirmDeleteBook(true)}
              title="Remove volume from shelf"
              aria-label="Remove volume from shelf"
            >
              <Trash2 size={13} strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mg-studio-actions">
          <button
            type="button"
            className={`mg-btn mg-btn--sm ${book.summary ? "mg-btn--mint" : ""}`}
            onClick={handleOpenSummary}
          >
            <Zap size={12} strokeWidth={2.2} aria-hidden="true" />
            {book.summary ? "Briefing Saved" : "Briefing"}
          </button>

          <button
            type="button"
            className="mg-btn mg-btn--sm"
            onClick={() => setTocModalOpen(true)}
          >
            <ListTree size={12} strokeWidth={2.2} aria-hidden="true" />
            TOC ({chapters.length > 0 ? chapters.length : "Detect"})
          </button>

          <button
            type="button"
            className="mg-btn mg-btn--sm mg-btn--primary"
            onClick={handleOpenSynthesis}
          >
            <Sparkles size={12} strokeWidth={2.2} aria-hidden="true" />
            Synthesis Zine
          </button>
        </div>
      </header>

      {feedback && (
        <div className="mg-subribbon" style={{ background: "color-mix(in oklab, var(--yel) var(--mg-soft-mix), var(--paper))" }}>
          <span className="mg-subribbon-meta">{feedback}</span>
        </div>
      )}

      {/* 2-Column Studio Body */}
      <div className="mg-studio-grid">
        {/* Left Sidebar: Cover & Chapter Controls */}
        <aside className="mg-studio-sidebar">
          <div className="mg-studio-cover-wrap">
            <BookCoverFrame
              book={book}
              viewMode={coverMode}
              posterSeries={posterSeries}
              isAlchemizing={generatingCover}
              onTryResolve={onTryResolveCover}
              onAlchemize={handleGenerateAiCover}
            />
            <button
              type="button"
              className="mg-btn mg-btn--sm mg-btn--primary"
              disabled={generatingCover}
              onClick={handleGenerateAiCover}
            >
              {generatingCover ? (
                <Loader2 size={12} className="mg-spin" aria-hidden="true" />
              ) : (
                <Sparkles size={12} strokeWidth={2.2} aria-hidden="true" />
              )}
              {generatingCover ? "Alchemizing..." : "AI Dream Cover"}
            </button>
          </div>

          <div>
            <h1 className="mg-studio-title">{book.title}</h1>
            <div className="mg-studio-author">by {book.author}</div>
          </div>

          {/* Reading Progress Stepper */}
          <div className="mg-studio-section">
            <div className="mg-desk-block-head">
              <span className="mg-label" style={{ marginBottom: 0 }}>
                Current Chapter
              </span>
              <span className="mg-subribbon-meta tabular-nums">
                {book.currentChapter || 1} / {book.totalChapters || 1}
              </span>
            </div>

            {currentChapterTitle && (
              <div className="mg-book-author" style={{ whiteSpace: "normal", overflow: "visible" }}>
                &ldquo;{currentChapterTitle}&rdquo;
              </div>
            )}

            <div className="mg-stepper-row">
              <button
                type="button"
                className="mg-icon-btn"
                disabled={(book.currentChapter || 1) <= 1}
                onClick={() => handleUpdateProgress(Math.max(1, (book.currentChapter || 1) - 1))}
                aria-label="Previous chapter"
              >
                <ChevronLeft size={14} strokeWidth={2.2} />
              </button>

              <input
                type="range"
                className="mg-range mg-range--light"
                min={1}
                max={book.totalChapters || 12}
                value={book.currentChapter || 1}
                onChange={(e) => handleUpdateProgress(parseInt(e.target.value, 10))}
                aria-label="Chapter slider"
              />

              <button
                type="button"
                className="mg-icon-btn"
                disabled={(book.currentChapter || 1) >= (book.totalChapters || 1)}
                onClick={() =>
                  handleUpdateProgress(
                    Math.min(book.totalChapters || 1, (book.currentChapter || 1) + 1)
                  )
                }
                aria-label="Next chapter"
              >
                <ChevronRight size={14} strokeWidth={2.2} />
              </button>
            </div>

            <button
              type="button"
              className="mg-btn mg-btn--sm"
              onClick={() => setTocModalOpen(true)}
            >
              <ListTree size={12} strokeWidth={2.2} aria-hidden="true" />
              {chapters.length > 0
                ? `Table of Contents (${chapters.length})`
                : "Auto-Detect Chapters"}
            </button>

            <button
              type="button"
              className={`mg-btn mg-btn--sm ${book.summary ? "mg-btn--mint" : ""}`}
              onClick={handleOpenSummary}
            >
              <Zap size={12} strokeWidth={2.2} aria-hidden="true" />
              {book.summary ? "View Chapter Briefing" : "Generate Chapter Briefing"}
            </button>
          </div>

          {/* Audio Timestamp Bookmarks */}
          {book.format === "AUDIO" && (
            <div className="mg-studio-section">
              <div className="mg-label" style={{ marginBottom: 0 }}>
                <Headphones size={11} strokeWidth={2.2} style={{ verticalAlign: "-1px", marginRight: "5px" }} aria-hidden="true" />
                Audio Bookmarks
              </div>

              <form onSubmit={handleAddPendingMark} className="mg-field-group" style={{ flexWrap: "nowrap" }}>
                <input
                  type="text"
                  className="mg-input mg-input--compact"
                  placeholder="01:24:15"
                  value={newMarkTime}
                  onChange={(e) => setNewMarkTime(e.target.value)}
                  style={{ width: "86px", minWidth: "86px" }}
                />
                <input
                  type="text"
                  className="mg-input"
                  placeholder="Memo..."
                  value={newMarkNote}
                  onChange={(e) => setNewMarkNote(e.target.value)}
                />
                <button
                  type="submit"
                  className="mg-btn mg-btn--sm mg-btn--primary"
                  disabled={addingMark}
                  aria-label="Add audio bookmark"
                >
                  <Plus size={12} strokeWidth={2.2} />
                </button>
              </form>

              {pendingMarks.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {pendingMarks.map((m) => (
                    <div key={m.id} className="mg-audio-row">
                      <span>
                        <Clock size={11} strokeWidth={2.2} style={{ verticalAlign: "-1px", marginRight: "5px" }} aria-hidden="true" />
                        <b>{m.timestamp}</b> {m.note ? `— ${m.note}` : ""}
                      </span>
                      <button
                        type="button"
                        className="mg-btn mg-btn--sm"
                        onClick={() => handleConvertMark(m)}
                      >
                        Expand
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mg-subribbon-meta">No pending audio marks.</div>
              )}
            </div>
          )}
        </aside>

        {/* Right Main Studio: 3 Capture Modes + Ghost Reader + Marginalia Stream */}
        <main className="mg-studio-main">
          {/* Capture Workbench */}
          <section className="mg-capture-panel" aria-label="Capture Marginalia">
            <div className="mg-capture-head">
              <div className="mg-seg" role="group" aria-label="Note kind">
                <button
                  type="button"
                  className={`mg-seg-btn mg-seg-btn--ink ${captureMode === "VERBATIM" ? "is-active" : ""}`}
                  onClick={() => setCaptureMode("VERBATIM")}
                >
                  <Quote size={11} strokeWidth={2.2} aria-hidden="true" />
                  Verbatim
                </button>
                <button
                  type="button"
                  className={`mg-seg-btn mg-seg-btn--ink ${captureMode === "PARAPHRASE" ? "is-active" : ""}`}
                  onClick={() => setCaptureMode("PARAPHRASE")}
                >
                  <PenLine size={11} strokeWidth={2.2} aria-hidden="true" />
                  Paraphrase
                </button>
                <button
                  type="button"
                  className={`mg-seg-btn mg-seg-btn--ink ${captureMode === "THOUGHT" ? "is-active" : ""}`}
                  onClick={() => setCaptureMode("THOUGHT")}
                >
                  <Lightbulb size={11} strokeWidth={2.2} aria-hidden="true" />
                  Thought
                </button>
              </div>

              <div>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleOcrFile(file);
                  }}
                />
                <button
                  type="button"
                  className={`mg-btn mg-btn--sm ${ocrScanning ? "mg-btn--primary" : ""}`}
                  disabled={ocrScanning}
                  onClick={() => fileInputRef.current?.click()}
                  title="Upload page photo or paste screenshot with Cmd+V"
                >
                  {ocrScanning ? (
                    <Loader2 size={12} className="mg-spin" aria-hidden="true" />
                  ) : (
                    <Camera size={12} strokeWidth={2.2} aria-hidden="true" />
                  )}
                  {ocrScanning ? "Scanning OCR..." : "Snap / Paste Page"}
                </button>
              </div>
            </div>

            <form onSubmit={handleAddNote} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {captureMode === "VERBATIM" && (
                <textarea
                  className="mg-textarea mg-textarea--quote"
                  rows={3}
                  value={quoteInput}
                  onChange={(e) => setQuoteInput(e.target.value)}
                  placeholder="Enter the verbatim passage or paste a page screenshot..."
                  required
                />
              )}

              <textarea
                className="mg-textarea"
                rows={captureMode === "VERBATIM" ? 2 : 3}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder={
                  captureMode === "VERBATIM"
                    ? "Add your commentary, synthesis, or notes on this quote..."
                    : captureMode === "PARAPHRASE"
                    ? "Restate the core concept in your own words..."
                    : "Record your reflection, hypothesis, or insight..."
                }
                required={captureMode !== "VERBATIM"}
              />

              <div className="mg-capture-foot">
                <div className="mg-field-group">
                  <label className="mg-inline-label">
                    Ch
                    {chapters.length > 0 ? (
                      <select
                        className="mg-select mg-select--compact"
                        value={chapterInput}
                        onChange={(e) => setChapterInput(e.target.value)}
                        style={{ maxWidth: "190px" }}
                      >
                        {chapters.map((c) => (
                          <option key={c.number} value={c.number}>
                            {c.number}. {cleanChapterTitle(c.title)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="number"
                        min={1}
                        className="mg-input mg-input--compact"
                        value={chapterInput}
                        onChange={(e) => setChapterInput(e.target.value)}
                        style={{ width: "62px" }}
                      />
                    )}
                  </label>

                  <label className="mg-inline-label">
                    {book.format === "AUDIO" ? "Time" : "Page"}
                    <input
                      type="text"
                      className="mg-input mg-input--compact"
                      placeholder={book.format === "AUDIO" ? "00:15:30" : "142"}
                      value={book.format === "AUDIO" ? timestampInput : pageInput}
                      onChange={(e) =>
                        book.format === "AUDIO"
                          ? setTimestampInput(e.target.value)
                          : setPageInput(e.target.value)
                      }
                      style={{ width: "86px" }}
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="mg-btn mg-btn--primary"
                  disabled={submittingNote}
                >
                  <Plus size={14} strokeWidth={2.3} aria-hidden="true" />
                  {submittingNote ? "Saving..." : "Bind Note"}
                </button>
              </div>
            </form>
          </section>

          {/* Ghost Reader Sparring Arena */}
          {sparringNote && (
            <section className="mg-sparring-box" aria-label="Ghost Reader Sparring">
              <div className="mg-sparring-head">
                <div className="mg-sparring-title">
                  <Sparkles size={13} strokeWidth={2.2} aria-hidden="true" />
                  <span>
                    Intellectual Sparring:{" "}
                    {sparringNote.quote ? `"${sparringNote.quote.slice(0, 44)}..."` : "Selected Note"}
                  </span>
                </div>
                <button
                  type="button"
                  className="mg-btn mg-btn--sm mg-btn--rev"
                  onClick={() => setSparringNote(null)}
                >
                  <X size={12} strokeWidth={2.2} aria-hidden="true" />
                  Close
                </button>
              </div>

              <div className="mg-persona-row" role="group" aria-label="Sparring persona">
                {(Object.keys(PERSONA_CONFIG) as GhostPersona[]).map((p) => {
                  const cfg = PERSONA_CONFIG[p];
                  const Icon = cfg.Icon;
                  return (
                    <button
                      key={p}
                      type="button"
                      className={`mg-persona-btn ${selectedPersona === p ? "is-active" : ""}`}
                      onClick={() => handleStartSparring(sparringNote, p)}
                    >
                      <Icon size={11} strokeWidth={2.2} />
                      {cfg.label}
                    </button>
                  );
                })}
              </div>

              <div className="mg-sparring-bubble">
                {ghostLoading && !ghostResponse ? (
                  <span>{PERSONA_CONFIG[selectedPersona].label} is dissecting your note...</span>
                ) : (
                  <p style={{ margin: 0 }}>{ghostResponse}</p>
                )}
              </div>

              {ghostResponse && (
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="mg-btn mg-btn--sm mg-btn--rev-primary"
                    onClick={handleSaveGhostNote}
                  >
                    <Check size={12} strokeWidth={2.3} aria-hidden="true" />
                    Bind as Counter-Note
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Chapter Filter Bar */}
          <div className="mg-filter-strip">
            <span className="mg-label" style={{ marginBottom: 0, marginRight: "4px" }}>
              Filter:
            </span>
            <button
              type="button"
              className={`mg-btn mg-btn--sm ${filterChapter === "ALL" ? "mg-btn--primary" : ""}`}
              onClick={() => setFilterChapter("ALL")}
            >
              All Chapters ({notes.length})
            </button>
            {Array.from(new Set(notes.map((n) => n.chapter)))
              .sort((a, b) => a - b)
              .map((ch) => {
                const chInfo = chapters.find((c) => c.number === ch);
                return (
                  <button
                    key={ch}
                    type="button"
                    className={`mg-btn mg-btn--sm ${filterChapter === ch ? "mg-btn--primary" : ""}`}
                    onClick={() => setFilterChapter(ch)}
                  >
                    Ch {ch}
                    {chInfo ? ` · ${cleanChapterTitle(chInfo.title)}` : ""} (
                    {notes.filter((n) => n.chapter === ch).length})
                  </button>
                );
              })}
          </div>

          {/* Marginalia Notes Stream */}
          {loading ? (
            <div className="mg-subribbon-meta">Loading marginalia stream...</div>
          ) : filteredNotes.length === 0 ? (
            <div className="mg-empty-box" style={{ margin: 0 }}>
              <h3 className="mg-empty-title" style={{ fontSize: "18px" }}>
                No marginalia recorded yet
              </h3>
              <p className="mg-empty-copy">
                Capture your first passage above or paste a page screenshot directly with Cmd+V.
              </p>
            </div>
          ) : (
            <div className="mg-note-stream">
              {filteredNotes.map((note) => {
                const kindClass =
                  note.kind === "PARAPHRASE"
                    ? "mg-note-kind--paraphrase"
                    : note.kind === "COUNTER"
                    ? "mg-note-kind--counter"
                    : note.kind === "THOUGHT"
                    ? "mg-note-kind--thought"
                    : "mg-note-kind--verbatim";

                return (
                  <article key={note.id} className="mg-note-card">
                    <div className="mg-note-head">
                      <div className="mg-note-badges">
                        <span className={`mg-note-kind ${kindClass}`}>{note.kind}</span>
                        <span className="mg-note-loc tabular-nums">
                          Ch {note.chapter}
                          {note.page ? ` · P. ${note.page}` : ""}
                          {note.timestamp ? ` · ${note.timestamp}` : ""}
                        </span>
                      </div>

                      <div className="mg-note-actions">
                        <button
                          type="button"
                          className="mg-btn mg-btn--sm mg-btn--primary"
                          onClick={() => handleStartSparring(note)}
                          title="Spar with Ghost Reader"
                        >
                          <Sparkles size={11} strokeWidth={2.2} aria-hidden="true" />
                          Spar
                        </button>

                        {note.promotedTo ? (
                          <span className="mg-btn mg-btn--sm mg-btn--mint" style={{ cursor: "default" }}>
                            <Check size={11} strokeWidth={2.2} aria-hidden="true" />
                            Minted to {note.promotedTo}
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="mg-btn mg-btn--sm"
                              onClick={() => handlePromote(note.id, "TIL")}
                            >
                              + TIL
                            </button>
                            <button
                              type="button"
                              className="mg-btn mg-btn--sm"
                              onClick={() => handlePromote(note.id, "TODO")}
                            >
                              + Todo
                            </button>
                          </>
                        )}

                        {confirmDeleteNoteId === note.id ? (
                          <>
                            <button
                              type="button"
                              className="mg-btn mg-btn--sm mg-btn--danger"
                              onClick={() => handleDeleteNote(note.id)}
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              className="mg-btn mg-btn--sm"
                              onClick={() => setConfirmDeleteNoteId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="mg-icon-btn"
                            onClick={() => setConfirmDeleteNoteId(note.id)}
                            title="Delete note"
                            aria-label="Delete note"
                          >
                            <Trash2 size={12} strokeWidth={2.2} />
                          </button>
                        )}
                      </div>
                    </div>

                    {note.quote && (
                      <blockquote className="mg-quote-block">
                        &ldquo;{note.quote}&rdquo;
                      </blockquote>
                    )}

                    {note.note && <div className="mg-note-body">{note.note}</div>}
                  </article>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      <TableOfContentsModal
        isOpen={tocModalOpen}
        book={book}
        chapters={chapters}
        currentChapter={book.currentChapter || 1}
        resolving={resolvingToc}
        onClose={() => setTocModalOpen(false)}
        onSelectChapter={(ch) => {
          handleUpdateProgress(ch);
          setChapterInput(String(ch));
        }}
        onAutoResolveToc={handleAutoResolveToc}
      />

      <ReadingSynthesisModal
        isOpen={synthesisModalOpen}
        book={book}
        synthesis={synthesisData}
        loading={synthesisLoading}
        onClose={() => setSynthesisModalOpen(false)}
        onRefresh={fetchSynthesis}
      />

      <BookSummaryModal
        isOpen={summaryModalOpen}
        book={book}
        summary={book.summary || null}
        loading={summaryLoading}
        onClose={() => setSummaryModalOpen(false)}
        onGenerate={handleGenerateSummary}
      />
    </div>
  );
};
