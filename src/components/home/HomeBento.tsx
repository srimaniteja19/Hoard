"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  Image as ImageIcon,
  Minus,
  Newspaper,
  Pin,
  Plus,
  Search,
} from "lucide-react";
import type { OmniGazetteIssue } from "@/lib/gazette/omniGazette";
import { HomeSundayGazetteModal } from "@/components/home/HomeSundayGazetteModal";
import { buildCaptureRequest, canCommitCapture, routeCapture } from "@/lib/home/routeCapture";
import {
  computeEnergyBudget,
  detectOmnibarIntent,
  formatCurrencyShort,
  parseQuickExpense,
  parseScrapPreview,
  type HomeBentoBook,
  type HomeBentoData,
  type HomeBentoExpense,
  type HomeBentoResume,
  type HomeBentoScrap,
  type HomeBentoTodo,
} from "@/lib/home/bentoModel";
import type { Rating } from "@/lib/til/confidence";
import type { Bookmark } from "@/types";

type SearchBookmarkHit = {
  id: number;
  title: string;
  url: string;
  src: string;
  tag: string;
};

const OMNIBAR_SHORTCUTS = [
  { label: "/todo", seed: "/todo " },
  { label: "$", seed: "$" },
  { label: "/til", seed: "/til " },
  { label: "/scratch", seed: "/scratch " },
];

function BookCoverThumb({ book }: { book: HomeBentoBook }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = book.customCoverUrl || book.coverUrl;

  if (src && !imgFailed) {
    return (
      <div className="hb-book-jacket" style={{ background: book.accentColor, color: book.fgColor }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={book.title} onError={() => setImgFailed(true)} />
      </div>
    );
  }

  return (
    <div
      className="hb-book-jacket"
      style={{
        background: `color-mix(in oklab, ${book.accentColor} 78%, var(--paper))`,
        color: book.fgColor || "var(--paper)",
      }}
    >
      <span>{book.initial}</span>
    </div>
  );
}

function ScrapThumb({ imageUrl }: { imageUrl: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="hb-scrap-thumb">
      {failed ? (
        <ImageIcon size={12} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="Scrap attachment" onError={() => setFailed(true)} />
      )}
    </span>
  );
}

export function HomeBento({
  initialData,
  gazette,
}: {
  initialData: HomeBentoData;
  gazette?: OmniGazetteIssue;
}) {
  const router = useRouter();

  const [todos, setTodos] = useState<HomeBentoTodo[]>(initialData.todos);
  const [rituals, setRituals] = useState<HomeBentoTodo[]>(initialData.rituals);
  const [books, setBooks] = useState<HomeBentoBook[]>(initialData.books);
  const [recall] = useState(initialData.recall);
  const [recallRated, setRecallRated] = useState<string | null>(null);
  const [recallBusy, setRecallBusy] = useState(false);
  const [tilStreak, setTilStreak] = useState(initialData.tilStreak);
  const [money, setMoney] = useState(initialData.money);
  const [scraps, setScraps] = useState<HomeBentoScrap[]>(initialData.scraps);
  const [resume, setResume] = useState<HomeBentoResume[]>(initialData.resume);

  const [omnibar, setOmnibar] = useState("");
  const [omniFocused, setOmniFocused] = useState(false);
  const [omniBusy, setOmniBusy] = useState(false);
  const [catalog, setCatalog] = useState<SearchBookmarkHit[] | null>(null);
  const [selectedHitIdx, setSelectedHitIdx] = useState(0);
  const omniRef = useRef<HTMLInputElement>(null);

  const [todoDraft, setTodoDraft] = useState("");
  const [todoAdding, setTodoAdding] = useState(false);
  const [expenseDraft, setExpenseDraft] = useState("");
  const [expenseAdding, setExpenseAdding] = useState(false);
  const [scratchDraft, setScratchDraft] = useState("");
  const [scratchBusy, setScratchBusy] = useState(false);

  const [isGazetteOpen, setIsGazetteOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        omniRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const intent = detectOmnibarIntent(omnibar);
    if (!omniFocused || intent.kind !== "search" || !omnibar.trim() || catalog !== null) return;
    let cancelled = false;
    fetch("/api/bookmarks", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : []))
      .then((rows: Bookmark[]) => {
        if (cancelled) return;
        setCatalog(
          rows.map((b) => ({
            id: b.id,
            title: b.t,
            url: b.url,
            src: b.src,
            tag: b.tag,
          })),
        );
      })
      .catch(() => {
        if (!cancelled) setCatalog([]);
      });
    return () => {
      cancelled = true;
    };
  }, [omnibar, omniFocused, catalog]);

  const budget = useMemo(() => computeEnergyBudget(todos, rituals, 240), [todos, rituals]);
  const intent = useMemo(() => detectOmnibarIntent(omnibar), [omnibar]);
  const openRitualCount = useMemo(() => rituals.filter((r) => r.state === "OPEN").length, [rituals]);

  const searchHits = useMemo(() => {
    const q = omnibar.trim().toLowerCase();
    if (!q || intent.kind !== "search") return [];
    const hits: Array<{
      id: string;
      title: string;
      meta: string;
      kind: "bookmark" | "todo" | "book";
      url?: string;
      numericId?: number;
    }> = [];

    for (const t of todos) {
      if (t.title.toLowerCase().includes(q)) {
        hits.push({
          id: `todo-${t.id}`,
          title: t.title,
          meta: `TODO · ${t.estimatedMinutes}M`,
          kind: "todo",
        });
      }
      if (hits.length >= 3) break;
    }
    for (const b of books) {
      if (b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)) {
        hits.push({
          id: `book-${b.id}`,
          title: b.title,
          meta: `BOOK · CH ${b.currentChapter}/${b.totalChapters}`,
          kind: "book",
        });
      }
    }
    if (catalog) {
      for (const bm of catalog) {
        if (
          bm.title.toLowerCase().includes(q) ||
          bm.src.toLowerCase().includes(q) ||
          bm.tag.toLowerCase().includes(q)
        ) {
          hits.push({
            id: `bm-${bm.id}`,
            title: bm.title,
            meta: `${bm.src || "LINK"}${bm.tag ? ` · #${bm.tag}` : ""}`,
            kind: "bookmark",
            url: bm.url,
            numericId: bm.id,
          });
        }
        if (hits.length >= 8) break;
      }
    }
    return hits.slice(0, 8);
  }, [omnibar, intent.kind, todos, books, catalog]);

  const showSearchDropdown = omniFocused && intent.kind === "search" && omnibar.trim().length > 0;

  async function addTodoFromText(rawText: string, clearFn: () => void, setBusy: (b: boolean) => void) {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const textWithDay = /\b(today|tomorrow|mon|tue|wed|thu|fri|sat|sun|\d{4}-\d{2}-\d{2})\b/i.test(trimmed)
      ? trimmed
      : `${trimmed} today`;

    setBusy(true);
    try {
      const res = await fetch("/api/todos", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textWithDay }),
      });
      if (!res.ok) {
        notify("Could not add task");
        return;
      }
      const created = await res.json();
      setTodos((prev) => [
        {
          id: created.id,
          title: created.title,
          energy: created.energy ?? "SHALLOW",
          estimatedMinutes: created.estimatedMinutes ?? 20,
          state: created.state === "DONE" ? "DONE" : "OPEN",
          dueDate: created.dueDate ?? initialData.todayIso,
          isOverdue: false,
          isRitual: false,
        },
        ...prev,
      ]);
      clearFn();
      notify(`Added task: ${created.title}`);
    } catch {
      notify("Network error adding task");
    } finally {
      setBusy(false);
    }
  }

  async function addExpenseFromText(rawText: string, clearFn: () => void, setBusy: (b: boolean) => void) {
    const parsed = parseQuickExpense(rawText);
    if (!parsed) {
      notify("Format: 14 coffee or $14.50 lunch");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/financial/expenses", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: parsed.amount,
          note: parsed.note,
          category: parsed.category,
          date: initialData.todayIso,
          currency: money.currency || "USD",
        }),
      });
      if (!res.ok) {
        notify("Could not log expense");
        return;
      }
      const created = await res.json();
      const added: HomeBentoExpense = {
        id: created.id ?? `exp-${Date.now()}`,
        note: created.note ?? parsed.note,
        amount: created.amount ?? parsed.amount,
        currency: created.currency ?? money.currency ?? "USD",
        date: created.date ?? initialData.todayIso,
        category: created.category ?? parsed.category,
      };
      setMoney((prev) => ({
        ...prev,
        spentToday: prev.spentToday + added.amount,
        totalSpentThisMonth: prev.totalSpentThisMonth + added.amount,
        safeToSpendToday: prev.safeToSpendToday - added.amount,
        isOverBudgetToday: prev.safeToSpendToday - added.amount < 0,
        recentExpenses: [added, ...prev.recentExpenses].slice(0, 3),
      }));
      clearFn();
      notify(`Logged ${formatCurrencyShort(added.amount, added.currency)} · ${added.note}`);
    } catch {
      notify("Network error logging expense");
    } finally {
      setBusy(false);
    }
  }

  async function addScrapFromText(rawText: string, clearFn: () => void, setBusy: (b: boolean) => void) {
    const content = rawText.trim();
    if (!content) return;
    setBusy(true);
    try {
      const res = await fetch("/api/scratch", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, clientDate: initialData.todayIso }),
      });
      if (!res.ok) {
        notify("Could not save to Scratch");
        return;
      }
      const created = await res.json();
      setScraps((prev) =>
        [
          {
            id: created.id ?? `scrap-${Date.now()}`,
            content: created.content ?? content,
            createdAt: created.createdAt ?? new Date().toISOString(),
            status: created.status ?? "raw",
          },
          ...prev,
        ].slice(0, 4),
      );
      clearFn();
      notify("Pinned to Scratch");
    } catch {
      notify("Network error saving scrap");
    } finally {
      setBusy(false);
    }
  }

  async function handleOmnibarSubmit() {
    const raw = omnibar.trim();
    if (!raw || omniBusy) return;

    if (intent.kind === "todo") {
      const cleaned = raw.replace(/^\/(todo|task|do)\s*/i, "");
      await addTodoFromText(cleaned, () => setOmnibar(""), setOmniBusy);
      return;
    }

    if (intent.kind === "expense") {
      await addExpenseFromText(raw, () => setOmnibar(""), setOmniBusy);
      return;
    }

    if (intent.kind === "scratch") {
      const cleaned = raw.replace(/^\/(scratch|scrap|note)\s*/i, "");
      await addScrapFromText(cleaned, () => setOmnibar(""), setOmniBusy);
      return;
    }

    if (intent.kind === "til" || intent.kind === "bookmark") {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const preview = routeCapture(raw, new Date(), tz);
      if (!canCommitCapture(preview)) {
        notify("Keep typing to capture");
        return;
      }
      const req = buildCaptureRequest(preview);
      if (!req) return;
      setOmniBusy(true);
      try {
        const res = await fetch(req.url, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(req.body),
        });
        if (!res.ok) {
          notify("Could not save capture");
          return;
        }
        setOmnibar("");
        if (intent.kind === "til") {
          setTilStreak((s) => Math.max(1, s));
          notify("Filed to TIL");
        } else {
          notify("Saved URL to Library");
          setResume((prev) =>
            [
              {
                id: Date.now(),
                title: raw.replace(/^https?:\/\//i, "").slice(0, 48),
                meta: "LIBRARY · JUST SAVED",
                href: raw,
                isExternal: true,
              },
              ...prev,
            ].slice(0, 3),
          );
        }
        router.refresh();
      } catch {
        notify("Network error saving capture");
      } finally {
        setOmniBusy(false);
      }
      return;
    }

    const hit = searchHits[selectedHitIdx];
    if (hit) openSearchHit(hit);
  }

  function openSearchHit(hit: (typeof searchHits)[number]) {
    if (hit.kind === "bookmark" && hit.url) {
      window.open(hit.url, "_blank");
      if (hit.numericId) {
        fetch(`/api/bookmarks/${hit.numericId}/use`, { method: "POST", credentials: "include" }).catch(() => {});
      }
    } else if (hit.kind === "todo") {
      router.push("/todos");
    } else if (hit.kind === "book") {
      router.push("/marginalia");
    }
    setOmniFocused(false);
  }

  async function toggleTodo(item: HomeBentoTodo, isRitualList: boolean) {
    const nextState: "OPEN" | "DONE" = item.state === "DONE" ? "OPEN" : "DONE";
    const updater = (list: HomeBentoTodo[]) =>
      list.map((t) => (t.id === item.id ? { ...t, state: nextState } : t));
    if (isRitualList) setRituals(updater);
    else setTodos(updater);

    try {
      const res = await fetch(`/api/todos/${item.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: nextState }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      const rollback = (list: HomeBentoTodo[]) =>
        list.map((t) => (t.id === item.id ? { ...t, state: item.state } : t));
      if (isRitualList) setRituals(rollback);
      else setTodos(rollback);
      notify("Could not update task");
    }
  }

  async function stepBookChapter(book: HomeBentoBook, delta: number) {
    const nextChapter = Math.max(0, Math.min(book.totalChapters, book.currentChapter + delta));
    if (nextChapter === book.currentChapter) return;
    setBooks((prev) => prev.map((b) => (b.id === book.id ? { ...b, currentChapter: nextChapter } : b)));
    try {
      const res = await fetch(`/api/books/${book.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentChapter: nextChapter }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setBooks((prev) =>
        prev.map((b) => (b.id === book.id ? { ...b, currentChapter: book.currentChapter } : b)),
      );
      notify("Could not update chapter");
    }
  }

  const rateRecall = useCallback(
    async (rating: Rating, label: string) => {
      if (!recall || recallBusy || recallRated) return;
      setRecallBusy(true);
      try {
        const res = await fetch("/api/til/recall", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: recall.id, rating }),
        });
        if (res.ok) {
          setRecallRated(label);
          notify(`Recall rated: ${label}`);
        }
      } finally {
        setRecallBusy(false);
      }
    },
    [recall, recallBusy, recallRated, notify],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "1") void rateRecall("FORGOT", "Forgot");
      else if (e.key === "2") void rateRecall("FUZZY", "Fuzzy");
      else if (e.key === "3") void rateRecall("GOT_IT", "Got it");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rateRecall]);

  const monthSpendRatio =
    money.discretionaryPool > 0
      ? Math.min(100, Math.round((money.totalSpentThisMonth / money.discretionaryPool) * 100))
      : 0;

  const deckParts: string[] = [];
  if (budget.openCount > 0) deckParts.push(`${budget.openCount} tasks open`);
  else if (openRitualCount > 0) deckParts.push(`${openRitualCount} rituals open`);
  else deckParts.push("All tasks clear");
  if (money.discretionaryPool > 0) {
    deckParts.push(`${formatCurrencyShort(Math.max(0, money.safeToSpendToday), money.currency)} safe today`);
  }
  if (tilStreak > 0) deckParts.push(`${tilStreak}d TIL streak`);

  return (
    <div className="hb-shell">
      {/* Printed Broadsheet Masthead */}
      <header className="hb-masthead">
        <div className="hb-masthead-left">
          <h1 className="hb-title">{initialData.dateLabel}</h1>
          <span className="hb-deck-line">{deckParts.join(" · ")}</span>
        </div>

        {gazette && (
          <button
            type="button"
            className="hb-gazette-btn"
            onClick={() => setIsGazetteOpen(true)}
          >
            <Newspaper size={13} />
            <span>Gazette · Iss. {gazette.issueNumber}</span>
          </button>
        )}
      </header>

      {/* Flush Architectural Smart Omnibar */}
      <div className="hb-omni-wrap">
        <div className="hb-omni">
          <span className="hb-omni-intent" data-kind={intent.kind}>
            {intent.route}
          </span>
          <div className="hb-omni-field">
            <span className="hb-omni-icon" aria-hidden="true">
              <Search size={14} />
            </span>
            <input
              ref={omniRef}
              type="text"
              className="hb-omni-input"
              value={omnibar}
              placeholder="Capture or find… /todo reply to Sam · $14 coffee · /til … · /scratch … · https://…"
              aria-label="Capture or search across Hoard"
              onFocus={() => setOmniFocused(true)}
              onBlur={() => window.setTimeout(() => setOmniFocused(false), 160)}
              onChange={(e) => {
                setOmnibar(e.target.value);
                setSelectedHitIdx(0);
              }}
              onKeyDown={(e) => {
                if (showSearchDropdown && searchHits.length > 0) {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSelectedHitIdx((i) => Math.min(i + 1, searchHits.length - 1));
                    return;
                  }
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSelectedHitIdx((i) => Math.max(0, i - 1));
                    return;
                  }
                }
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleOmnibarSubmit();
                } else if (e.key === "Escape") {
                  if (omnibar) setOmnibar("");
                  else omniRef.current?.blur();
                }
              }}
            />
          </div>

          {omnibar.trim() ? (
            <button
              type="button"
              className="hb-omni-submit"
              disabled={omniBusy}
              onClick={() => void handleOmnibarSubmit()}
            >
              {intent.kind === "search" ? "Open ↵" : "Save ↵"}
            </button>
          ) : (
            <div className="hb-omni-shortcuts">
              {OMNIBAR_SHORTCUTS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className="hb-shortcut-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setOmnibar(s.seed);
                    omniRef.current?.focus();
                  }}
                >
                  {s.label}
                </button>
              ))}
              <span className="hb-omni-kbd" aria-hidden="true">
                ⌘K
              </span>
            </div>
          )}
        </div>

        {showSearchDropdown && (
          <div className="hb-dropdown" role="listbox" aria-label="Workspace matches">
            {searchHits.length === 0 ? (
              <div className="hb-empty" style={{ padding: "10px 14px" }}>
                No matches for “{omnibar.trim()}” — prefix with /todo, /til, /scratch, or $ to capture.
              </div>
            ) : (
              searchHits.map((hit, idx) => (
                <button
                  key={hit.id}
                  type="button"
                  role="option"
                  aria-selected={idx === selectedHitIdx}
                  data-active={idx === selectedHitIdx}
                  className="hb-drop-row"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setSelectedHitIdx(idx)}
                  onClick={() => openSearchHit(hit)}
                >
                  <span style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {hit.title}
                  </span>
                  <span className="hb-mono" style={{ fontSize: 10.5, color: "var(--hb-ink-muted)", flexShrink: 0 }}>
                    {hit.meta}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Unified 2×2 Shared-Hairline Bento Grid */}
      <div className="hb-grid">
        {/* QUADRANT 1: TODAY */}
        <section className="hb-quad hb-quad--today" aria-label="Today's agenda">
          <div className="hb-qhead">
            <h2 className="hb-qhead-title">Today</h2>
            <div className="hb-qhead-right">
              <span className="hb-qhead-stat">
                {budget.total}m / {budget.cap}m
              </span>
              <Link href="/todos" className="hb-qhead-link">
                <span>/todos</span>
                <ArrowUpRight size={11} />
              </Link>
            </div>
          </div>

          <div className="hb-qbody">
            <div>
              <div className="hb-budget-meta">
                <span>ENERGY BUDGET</span>
                <span>
                  DEEP {budget.deep}m · SHALLOW {budget.shallow}m · RITUAL {budget.ritual}m
                </span>
              </div>
              <div className="hb-budget-track" aria-label={`Planned ${budget.total} of ${budget.cap} minutes`}>
                <div className="hb-budget-seg hb-budget-seg--deep" style={{ width: `${budget.deepPct}%` }} />
                <div className="hb-budget-seg hb-budget-seg--shallow" style={{ width: `${budget.shallowPct}%` }} />
                <div className="hb-budget-seg hb-budget-seg--errand" style={{ width: `${budget.errandPct}%` }} />
                <div className="hb-budget-seg hb-budget-seg--ritual" style={{ width: `${budget.ritualPct}%` }} />
              </div>
            </div>

            <div className="hb-todo-list">
              {todos.length === 0 ? (
                <p className="hb-empty">
                  Clear slate today — capture a task below or check off a daily ritual.
                </p>
              ) : (
                todos.slice(0, 5).map((item) => {
                  const done = item.state === "DONE";
                  return (
                    <div key={item.id} className="hb-todo-row">
                      <div className="hb-todo-left">
                        <button
                          type="button"
                          className="hb-check"
                          data-done={done}
                          aria-label={done ? `Reopen ${item.title}` : `Complete ${item.title}`}
                          onClick={() => void toggleTodo(item, false)}
                        >
                          {done ? <Check size={11} strokeWidth={3} /> : null}
                        </button>
                        <span className="hb-todo-text" data-done={done}>
                          {item.title}
                        </span>
                      </div>
                      <div className="hb-todo-right">
                        {item.isOverdue && !done && <span className="hb-overdue-tag">Overdue</span>}
                        <span className="hb-energy-dot" data-energy={item.energy} title={item.energy.toLowerCase()} />
                        <span className="hb-mono" style={{ fontSize: 11, color: "var(--hb-ink-muted)" }}>
                          {item.estimatedMinutes}m
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div>
            {rituals.length > 0 && (
              <div className="hb-ritual-strip" aria-label="Daily rituals">
                {rituals.map((r) => {
                  const done = r.state === "DONE";
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className="hb-ritual-stamp"
                      data-done={done}
                      onClick={() => void toggleTodo(r, true)}
                    >
                      <span className="hb-check" data-done={done} style={{ width: 13, height: 13, pointerEvents: "none" }}>
                        {done ? <Check size={9} strokeWidth={3} /> : null}
                      </span>
                      <span>{r.title}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <form
              className="hb-qfoot"
              onSubmit={(e) => {
                e.preventDefault();
                void addTodoFromText(todoDraft, () => setTodoDraft(""), setTodoAdding);
              }}
            >
              <input
                type="text"
                className="hb-qfoot-input"
                value={todoDraft}
                placeholder="+ Add task to Today (~15m)…"
                onChange={(e) => setTodoDraft(e.target.value)}
              />
              <button
                type="submit"
                className="hb-btn-sharp hb-btn-sharp--flush"
                disabled={todoAdding || !todoDraft.trim()}
              >
                Add
              </button>
            </form>
          </div>
        </section>

        {/* QUADRANT 2: READING & RECALL */}
        <section className="hb-quad" aria-label="Reading and spaced recall">
          <div className="hb-qhead hb-qhead--cyan">
            <h2 className="hb-qhead-title">Reading &amp; Recall</h2>
            <div className="hb-qhead-right">
              <span className="hb-qhead-stat">{books.length} reading</span>
              <Link href="/marginalia" className="hb-qhead-link">
                <span>/marginalia</span>
                <ArrowUpRight size={11} />
              </Link>
            </div>
          </div>

          <div className="hb-qbody">
            {books.length === 0 ? (
              <p className="hb-empty">
                No active books — start one in Marginalia to step chapters here.
              </p>
            ) : (
              <div className="hb-book-list">
                {books.slice(0, 2).map((book) => {
                  const pct = Math.min(100, Math.round((book.currentChapter / book.totalChapters) * 100));
                  return (
                    <div key={book.id} className="hb-book-row">
                      <div className="hb-book-left">
                        <BookCoverThumb book={book} />
                        <div className="hb-book-meta">
                          <div className="hb-book-title">{book.title}</div>
                          <div className="hb-book-progress">
                            <div className="hb-book-bar">
                              <div className="hb-book-bar-fill" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="hb-mono" style={{ fontSize: 11, color: "var(--hb-ink-muted)" }}>
                              Ch {book.currentChapter}/{book.totalChapters} · {pct}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="hb-stepper" aria-label={`Chapter stepper for ${book.title}`}>
                        <button
                          type="button"
                          aria-label="Previous chapter"
                          disabled={book.currentChapter <= 0}
                          onClick={() => void stepBookChapter(book, -1)}
                        >
                          <Minus size={12} />
                        </button>
                        <span>{book.currentChapter}</span>
                        <button
                          type="button"
                          aria-label="Next chapter"
                          disabled={book.currentChapter >= book.totalChapters}
                          onClick={() => void stepBookChapter(book, 1)}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="hb-recall-plate">
            <div className="hb-recall-top">
              <span className="hb-recall-label">Spaced Recall</span>
              {recall && (
                <span className="hb-conf-squares" aria-label={`Confidence ${recall.confidence}%`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <i key={i} data-on={i < Math.round(recall.confidence / 20)} />
                  ))}
                </span>
              )}
            </div>

            {!recall ? (
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--hb-recall-muted)" }}>
                All caught up — no TIL card due right now.
              </p>
            ) : recallRated ? (
              <div className="hb-mono" style={{ fontSize: 12, color: "var(--hb-recall-accent)" }}>
                RATED {recallRated.toUpperCase()} — NEXT REVIEW SCHEDULED.
              </div>
            ) : (
              <>
                <p className="hb-recall-copy">{recall.text}</p>
                <div className="hb-recall-btns">
                  <button
                    type="button"
                    className="hb-recall-btn"
                    disabled={recallBusy}
                    onClick={() => void rateRecall("FORGOT", "Forgot")}
                  >
                    1 · Forgot
                  </button>
                  <button
                    type="button"
                    className="hb-recall-btn"
                    disabled={recallBusy}
                    onClick={() => void rateRecall("FUZZY", "Fuzzy")}
                  >
                    2 · Fuzzy
                  </button>
                  <button
                    type="button"
                    className="hb-recall-btn"
                    disabled={recallBusy}
                    onClick={() => void rateRecall("GOT_IT", "Got it")}
                  >
                    3 · Got it
                  </button>
                </div>
              </>
            )}
          </div>
        </section>

        {/* QUADRANT 3: MONEY PULSE */}
        <section className="hb-quad hb-quad--money" aria-label="Money pulse and quick spend">
          <div className="hb-qhead hb-qhead--gold">
            <h2 className="hb-qhead-title">Money Pulse</h2>
            <div className="hb-qhead-right">
              <span className="hb-qhead-stat">{monthSpendRatio}% used</span>
              <Link href="/ledger" className="hb-qhead-link">
                <span>/ledger</span>
                <ArrowUpRight size={11} />
              </Link>
            </div>
          </div>

          <div className="hb-qbody">
            <div className="hb-money-top">
              {money.discretionaryPool > 0 ? (
                <div>
                  <div className="hb-money-hero-val" data-over={money.isOverBudgetToday}>
                    {formatCurrencyShort(Math.max(0, money.safeToSpendToday), money.currency)}
                  </div>
                  <div className="hb-money-hero-lbl">
                    {money.isOverBudgetToday ? "Over daily pace" : "Safe to spend today"}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="hb-money-hero-val">
                    {formatCurrencyShort(money.totalSpentThisMonth, money.currency)}
                  </div>
                  <div className="hb-money-hero-lbl">Spent this month</div>
                </div>
              )}

              <div className="hb-money-right">
                <div>{formatCurrencyShort(money.spentToday, money.currency)} today</div>
                <div>
                  {formatCurrencyShort(money.totalSpentThisMonth, money.currency)} /{" "}
                  {formatCurrencyShort(money.discretionaryPool, money.currency)} pool
                </div>
              </div>
            </div>

            <div className="hb-pace-track" aria-label={`Monthly discretionary spend ${monthSpendRatio}%`}>
              <div className="hb-pace-fill" style={{ width: `${monthSpendRatio}%` }} />
            </div>

            {money.nextRenewal && (
              <div className="hb-renewal-line">
                <span style={{ color: "var(--hb-ink-muted)" }}>
                  Next renewal: <strong style={{ color: "var(--ink)" }}>{money.nextRenewal.name}</strong>
                </span>
                <span className="hb-mono" style={{ fontSize: 11.5 }}>
                  {formatCurrencyShort(money.nextRenewal.amount, money.nextRenewal.currency)} ·{" "}
                  {money.nextRenewal.daysUntil === 0 ? "today" : `in ${money.nextRenewal.daysUntil}d`}
                </span>
              </div>
            )}

            <div>
              {money.recentExpenses.length === 0 ? (
                <p className="hb-empty">No expenses logged yet this month.</p>
              ) : (
                money.recentExpenses.slice(0, 3).map((exp) => (
                  <div key={exp.id} className="hb-expense-row">
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {exp.note}
                    </span>
                    <span className="hb-mono" style={{ fontSize: 12, flexShrink: 0 }}>
                      {formatCurrencyShort(exp.amount, exp.currency)}
                      <span style={{ color: "var(--hb-ink-muted)", marginLeft: 8, fontSize: 10.5 }}>
                        {exp.date === initialData.todayIso ? "TODAY" : exp.date.slice(5)}
                      </span>
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <form
            className="hb-qfoot"
            onSubmit={(e) => {
              e.preventDefault();
              void addExpenseFromText(expenseDraft, () => setExpenseDraft(""), setExpenseAdding);
            }}
          >
            <input
              type="text"
              className="hb-qfoot-input"
              value={expenseDraft}
              placeholder="Quick log spend: 14 coffee…"
              onChange={(e) => setExpenseDraft(e.target.value)}
            />
            <button
              type="submit"
              className="hb-btn-sharp hb-btn-sharp--flush"
              disabled={expenseAdding || !expenseDraft.trim()}
            >
              Log
            </button>
          </form>
        </section>

        {/* QUADRANT 4: SCRATCH & RESUME */}
        <section className="hb-quad hb-quad--scratch" aria-label="Scratchpad and resume">
          <div className="hb-qhead hb-qhead--iris">
            <h2 className="hb-qhead-title">Scratch &amp; Resume</h2>
            <div className="hb-qhead-right">
              <Link href="/scratch" className="hb-qhead-link">
                <span>/scratch</span>
                <ArrowUpRight size={11} />
              </Link>
            </div>
          </div>

          <div className="hb-qbody">
            <textarea
              className="hb-scratch-pad"
              rows={2}
              value={scratchDraft}
              placeholder="Write a quick note, snippet, or reminder…"
              onChange={(e) => setScratchDraft(e.target.value)}
            />

            <div className="hb-scratch-tools">
              <span className="hb-mono" style={{ fontSize: 10, color: "var(--hb-ink-muted)", letterSpacing: "0.06em" }}>
                RECENT SCRAPS
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="hb-btn-sharp"
                  disabled={scratchBusy || !scratchDraft.trim()}
                  onClick={() => {
                    const line = scratchDraft.trim().split("\n")[0]?.replace(/^[-*]\s*/, "");
                    if (line) void addTodoFromText(line, () => setScratchDraft(""), setScratchBusy);
                  }}
                >
                  → Todo
                </button>
                <button
                  type="button"
                  className="hb-btn-sharp"
                  style={{ background: "var(--hb-plate-mint)" }}
                  disabled={scratchBusy || !scratchDraft.trim()}
                  onClick={() => void addScrapFromText(scratchDraft, () => setScratchDraft(""), setScratchBusy)}
                >
                  Pin
                </button>
              </div>
            </div>

            <div>
              {scraps.length === 0 ? (
                <p className="hb-empty">No recent scraps yet.</p>
              ) : (
                scraps.slice(0, 2).map((scrap) => {
                  const preview = parseScrapPreview(scrap.content);
                  return (
                    <div key={scrap.id} className="hb-scrap-row">
                      {preview.imageUrl ? (
                        <ScrapThumb imageUrl={preview.imageUrl} />
                      ) : (
                        <Pin size={12} style={{ color: "var(--hb-mint)", flexShrink: 0 }} />
                      )}
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {preview.text}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="hb-resume-band">
            <div className="hb-resume-lbl">Pick up where you left off</div>
            {resume.length === 0 ? (
              <p className="hb-empty" style={{ padding: "2px 0" }}>
                Save an article or repo in Library to resume here.
              </p>
            ) : (
              resume.slice(0, 2).map((item) =>
                item.isExternal ? (
                  <a
                    key={item.id}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="hb-resume-row"
                    onClick={() => {
                      fetch(`/api/bookmarks/${item.id}/use`, {
                        method: "POST",
                        credentials: "include",
                      }).catch(() => {});
                    }}
                  >
                    <span style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {item.title}
                    </span>
                    <span className="hb-mono" style={{ fontSize: 10, color: "var(--hb-ink-muted)", flexShrink: 0 }}>
                      {item.meta}
                    </span>
                  </a>
                ) : (
                  <Link key={item.id} href={item.href} className="hb-resume-row">
                    <span style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {item.title}
                    </span>
                    <span className="hb-mono" style={{ fontSize: 10, color: "var(--hb-ink-muted)", flexShrink: 0 }}>
                      {item.meta}
                    </span>
                  </Link>
                ),
              )
            )}
          </div>
        </section>
      </div>

      {/* Sunday Gazette Modal */}
      {gazette && (
        <HomeSundayGazetteModal
          isOpen={isGazetteOpen}
          onClose={() => setIsGazetteOpen(false)}
          issue={gazette}
        />
      )}

      {toast && (
        <div className="hb-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
