"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckSquare,
  CornerDownLeft,
  Minus,
  Newspaper,
  PenLine,
  Pin,
  Plus,
  Search,
  Sparkles,
  Wallet,
} from "lucide-react";
import type { OmniGazetteIssue } from "@/lib/gazette/omniGazette";
import { HomeSundayGazetteModal } from "@/components/home/HomeSundayGazetteModal";
import { buildCaptureRequest, canCommitCapture, routeCapture } from "@/lib/home/routeCapture";
import {
  computeEnergyBudget,
  detectOmnibarIntent,
  formatCurrencyShort,
  parseQuickExpense,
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

const STARTERS = [
  { label: "/todo", seed: "/todo " },
  { label: "$ spend", seed: "$" },
  { label: "/til", seed: "/til " },
  { label: "/scratch", seed: "/scratch " },
  { label: "https://", seed: "https://" },
];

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
  const [recall, setRecall] = useState(initialData.recall);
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

  // Global Cmd/Ctrl+K shortcut to focus omnibar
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

  // Lazy-load bookmark catalog when searching in omnibar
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

  const searchHits = useMemo(() => {
    const q = omnibar.trim().toLowerCase();
    if (!q || intent.kind !== "search") return [];
    const hits: Array<{ id: string; title: string; meta: string; kind: "bookmark" | "todo" | "book"; url?: string; numericId?: number }> = [];

    for (const t of todos) {
      if (t.title.toLowerCase().includes(q)) {
        hits.push({ id: `todo-${t.id}`, title: t.title, meta: `TODO · ${t.estimatedMinutes}M`, kind: "todo" });
      }
      if (hits.length >= 3) break;
    }
    for (const b of books) {
      if (b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)) {
        hits.push({ id: `book-${b.id}`, title: b.title, meta: `BOOK · CH ${b.currentChapter}/${b.totalChapters}`, kind: "book" });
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

  // ─── Actions ────────────────────────────────────────────────────────────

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
      setScraps((prev) => [
        {
          id: created.id ?? `scrap-${Date.now()}`,
          content: created.content ?? content,
          createdAt: created.createdAt ?? new Date().toISOString(),
          status: created.status ?? "raw",
        },
        ...prev,
      ].slice(0, 4));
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
          setResume((prev) => [
            {
              id: Date.now(),
              title: raw.replace(/^https?:\/\//i, "").slice(0, 48),
              meta: "LIBRARY · JUST SAVED",
              href: raw,
              isExternal: true,
            },
            ...prev,
          ].slice(0, 3));
        }
        router.refresh();
      } catch {
        notify("Network error saving capture");
      } finally {
        setOmniBusy(false);
      }
      return;
    }

    // Search submit: open active hit
    const hit = searchHits[selectedHitIdx];
    if (hit) {
      openSearchHit(hit);
    }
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

  // Keyboard shortcuts 1/2/3 for spaced recall when not typing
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

  return (
    <div className="hb-shell">
      {/* Minimal Mint Workspace Header */}
      <header className="hb-head">
        <div className="hb-head-left">
          <h1 className="hb-title">{initialData.dateLabel}</h1>
          <span className="hb-live-pill">
            <span className="hb-live-dot" aria-hidden="true" />
            <span>{budget.openCount} open</span>
            {tilStreak > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{tilStreak}d TIL streak</span>
              </>
            )}
          </span>
        </div>

        <div className="hb-head-actions">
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
        </div>
      </header>

      {/* Slim Luminous Smart Omnibar */}
      <div className="hb-omni-wrap">
        <div className="hb-omni">
          <span className="hb-omni-icon" aria-hidden="true">
            <Search size={15} />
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
          <span className="hb-intent-badge" data-kind={intent.kind}>
            {intent.route}
          </span>
          {omnibar.trim() ? (
            <button
              type="button"
              className="hb-omni-run"
              disabled={omniBusy}
              onClick={() => void handleOmnibarSubmit()}
            >
              <CornerDownLeft size={12} />
              <span>{intent.kind === "search" ? "Open" : "Save"}</span>
            </button>
          ) : (
            <span className="hb-omni-kbd" aria-hidden="true">
              ⌘K
            </span>
          )}
        </div>

        <div className="hb-starters">
          {STARTERS.map((s) => (
            <button
              key={s.label}
              type="button"
              className="hb-starter"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setOmnibar(s.seed);
                omniRef.current?.focus();
              }}
            >
              {s.label}
            </button>
          ))}
        </div>

        {showSearchDropdown && (
          <div className="hb-dropdown" role="listbox" aria-label="Workspace matches">
            {searchHits.length === 0 ? (
              <div className="hb-empty" style={{ padding: "8px 10px" }}>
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
                  <span className="hb-drop-title">{hit.title}</span>
                  <span className="hb-drop-meta">{hit.meta}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Balanced 2×2 Mint-Infused Bento Grid */}
      <div className="hb-grid">
        {/* TILE 1: TODAY (/todos) */}
        <section className="hb-tile hb-tile--today" aria-label="Today's tasks and rituals">
          <div className="space-y-3" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="hb-tile-head">
              <div className="hb-tile-title-group">
                <span className="hb-tile-badge" aria-hidden="true">
                  <CheckSquare size={14} />
                </span>
                <h2 className="hb-tile-title">Today</h2>
              </div>
              <Link href="/todos" className="hb-tile-route">
                <span>/todos</span>
                <ArrowUpRight size={11} />
              </Link>
            </div>

            {/* 4-Hour Energy Budget */}
            <div>
              <div className="hb-budget-head">
                <span>ENERGY BUDGET</span>
                <span>
                  {budget.total}m / {budget.cap}m
                  {budget.overBy > 0 ? ` (+${budget.overBy}m)` : ""}
                </span>
              </div>
              <div className="hb-budget-track" aria-label={`Planned ${budget.total} of ${budget.cap} minutes`}>
                <div className="hb-budget-seg hb-budget-seg--deep" style={{ width: `${budget.deepPct}%` }} title={`Deep ${budget.deep}m`} />
                <div className="hb-budget-seg hb-budget-seg--shallow" style={{ width: `${budget.shallowPct}%` }} title={`Shallow ${budget.shallow}m`} />
                <div className="hb-budget-seg hb-budget-seg--errand" style={{ width: `${budget.errandPct}%` }} title={`Errand ${budget.errand}m`} />
                <div className="hb-budget-seg hb-budget-seg--ritual" style={{ width: `${budget.ritualPct}%` }} title={`Ritual ${budget.ritual}m`} />
              </div>
            </div>

            {/* Checkable Tasks */}
            <div className="hb-todo-list">
              {todos.length === 0 ? (
                <p className="hb-empty" style={{ margin: 0 }}>
                  Nothing due today — add a quick task below or enjoy the clear slate.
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
                          {done ? <Check size={11} strokeWidth={2.8} /> : null}
                        </button>
                        <span className="hb-todo-text" data-done={done}>
                          {item.title}
                        </span>
                      </div>
                      <div className="hb-todo-right">
                        {item.isOverdue && !done && <span className="hb-overdue-tag">Overdue</span>}
                        <span className="hb-energy-dot" data-energy={item.energy} title={item.energy.toLowerCase()} />
                        <span className="hb-mins">{item.estimatedMinutes}m</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {rituals.length > 0 && (
              <div className="hb-ritual-row" aria-label="Daily rituals">
                {rituals.map((r) => {
                  const done = r.state === "DONE";
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className="hb-ritual-pill"
                      data-done={done}
                      onClick={() => void toggleTodo(r, true)}
                    >
                      <span className="hb-ritual-box">
                        {done ? <Check size={9} strokeWidth={3} /> : null}
                      </span>
                      <span>{r.title}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <form
              className="hb-inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                void addTodoFromText(todoDraft, () => setTodoDraft(""), setTodoAdding);
              }}
            >
              <input
                type="text"
                className="hb-inline-input"
                value={todoDraft}
                placeholder="+ Add task to Today (~15m)…"
                onChange={(e) => setTodoDraft(e.target.value)}
              />
              <button
                type="submit"
                className="hb-btn-mini hb-btn-mini--mint"
                disabled={todoAdding || !todoDraft.trim()}
              >
                Add
              </button>
            </form>
          </div>
        </section>

        {/* TILE 2: READING & RECALL (/marginalia · /til) */}
        <section className="hb-tile hb-tile--reading" aria-label="Reading and spaced recall">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="hb-tile-head">
              <div className="hb-tile-title-group">
                <span className="hb-tile-badge" aria-hidden="true">
                  <BookOpen size={14} />
                </span>
                <h2 className="hb-tile-title">Reading &amp; Recall</h2>
              </div>
              <Link href="/marginalia" className="hb-tile-route">
                <span>/marginalia</span>
                <ArrowUpRight size={11} />
              </Link>
            </div>

            {books.length === 0 ? (
              <p className="hb-empty" style={{ margin: 0 }}>
                No active books yet — start one in Marginalia to track chapters here.
              </p>
            ) : (
              <div className="hb-book-list">
                {books.slice(0, 2).map((book) => {
                  const pct = Math.min(100, Math.round((book.currentChapter / book.totalChapters) * 100));
                  const thumb = book.customCoverUrl || book.coverUrl;
                  return (
                    <div key={book.id} className="hb-book-row">
                      <div className="hb-book-left">
                        <div
                          className="hb-book-cover"
                          style={{
                            background: `color-mix(in srgb, ${book.accentColor} 22%, var(--paper))`,
                            color: "var(--ink)",
                          }}
                        >
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thumb} alt={book.title} />
                          ) : (
                            book.initial
                          )}
                        </div>
                        <div className="hb-book-meta">
                          <div className="hb-book-title">{book.title}</div>
                          <div className="hb-book-progress-row">
                            <div className="hb-book-ch-bar">
                              <div className="hb-book-ch-fill" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="hb-mono" style={{ fontSize: 11, color: "var(--hb-muted)" }}>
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

          <div className="hb-recall-box">
            <div className="hb-recall-head">
              <span className="hb-recall-kicker">
                <Sparkles size={11} />
                <span>Spaced Recall</span>
              </span>
              {recall && (
                <span className="hb-conf-dots" aria-label={`Confidence ${recall.confidence}%`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <i key={i} data-on={i < Math.round(recall.confidence / 20)} />
                  ))}
                </span>
              )}
            </div>

            {!recall ? (
              <p className="hb-empty" style={{ margin: 0, padding: "4px 0" }}>
                All caught up — no TIL card due right now.
              </p>
            ) : recallRated ? (
              <div className="hb-mono" style={{ fontSize: 12, color: "var(--hb-mint)" }}>
                Rated {recallRated} — next review scheduled.
              </div>
            ) : (
              <>
                <p className="hb-recall-body">{recall.text}</p>
                <div className="hb-recall-actions">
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

        {/* TILE 3: MONEY PULSE (/ledger) */}
        <section className="hb-tile hb-tile--money" aria-label="Money pulse and quick spend">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="hb-tile-head">
              <div className="hb-tile-title-group">
                <span className="hb-tile-badge" aria-hidden="true">
                  <Wallet size={14} />
                </span>
                <h2 className="hb-tile-title">Money Pulse</h2>
              </div>
              <Link href="/ledger" className="hb-tile-route">
                <span>/ledger</span>
                <ArrowUpRight size={11} />
              </Link>
            </div>

            <div className="hb-money-hero">
              <div>
                <div className="hb-money-figure">
                  {formatCurrencyShort(money.totalSpentThisMonth, money.currency)}
                </div>
                <div className="hb-money-sub">
                  {money.discretionaryPool > 0
                    ? `of ${formatCurrencyShort(money.discretionaryPool, money.currency)} monthly pool (${monthSpendRatio}%)`
                    : `${formatCurrencyShort(money.spentToday, money.currency)} spent today`}
                </div>
              </div>

              <div className="hb-safe-pill" data-over={money.isOverBudgetToday}>
                <span className="hb-safe-val">
                  {formatCurrencyShort(Math.max(0, money.safeToSpendToday), money.currency)}
                </span>
                <span className="hb-safe-lbl">
                  {money.isOverBudgetToday ? "Over today" : "Safe today"}
                </span>
              </div>
            </div>

            <div className="hb-pace-bar" aria-label={`Monthly discretionary spend ${monthSpendRatio}%`}>
              <div className="hb-pace-fill" style={{ width: `${monthSpendRatio}%` }} />
            </div>

            {money.nextRenewal && (
              <div className="hb-renewal-strip">
                <span style={{ color: "var(--hb-muted)" }}>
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
                <p className="hb-empty" style={{ margin: 0 }}>
                  No expenses logged yet this month.
                </p>
              ) : (
                money.recentExpenses.slice(0, 2).map((exp) => (
                  <div key={exp.id} className="hb-expense-row">
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {exp.note}
                    </span>
                    <span className="hb-mono" style={{ fontSize: 12, flexShrink: 0 }}>
                      {formatCurrencyShort(exp.amount, exp.currency)}
                      <span style={{ color: "var(--hb-muted)", marginLeft: 6, fontSize: 10.5 }}>
                        {exp.date === initialData.todayIso ? "Today" : exp.date.slice(5)}
                      </span>
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <form
            className="hb-inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              void addExpenseFromText(expenseDraft, () => setExpenseDraft(""), setExpenseAdding);
            }}
          >
            <input
              type="text"
              className="hb-inline-input"
              value={expenseDraft}
              placeholder="Quick log spend: 14 coffee"
              onChange={(e) => setExpenseDraft(e.target.value)}
            />
            <button
              type="submit"
              className="hb-btn-mini hb-btn-mini--mint"
              disabled={expenseAdding || !expenseDraft.trim()}
            >
              Log
            </button>
          </form>
        </section>

        {/* TILE 4: SCRATCH & RESUME (/scratch · /library) */}
        <section className="hb-tile hb-tile--scratch" aria-label="Scratchpad and resume">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="hb-tile-head">
              <div className="hb-tile-title-group">
                <span className="hb-tile-badge" aria-hidden="true">
                  <PenLine size={14} />
                </span>
                <h2 className="hb-tile-title">Scratch &amp; Resume</h2>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  type="button"
                  className="hb-btn-mini"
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
                  className="hb-btn-mini hb-btn-mini--mint"
                  disabled={scratchBusy || !scratchDraft.trim()}
                  onClick={() => void addScrapFromText(scratchDraft, () => setScratchDraft(""), setScratchBusy)}
                >
                  Pin
                </button>
                <Link href="/scratch" className="hb-tile-route">
                  <span>/scratch</span>
                  <ArrowUpRight size={11} />
                </Link>
              </div>
            </div>

            <textarea
              className="hb-scratch-pad"
              rows={3}
              value={scratchDraft}
              placeholder="Jot a fleeting thought, snippet, or reminder… Pin to Scratch or push first line → Todo."
              onChange={(e) => setScratchDraft(e.target.value)}
            />

            {scraps.slice(0, 2).map((scrap) => (
              <div key={scrap.id} className="hb-scrap-chip">
                <Pin size={11} style={{ color: "var(--hb-mint)", flexShrink: 0 }} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {scrap.content}
                </span>
              </div>
            ))}
          </div>

          <div style={{ paddingTop: 10, borderTop: "1px solid var(--hb-border)" }}>
            <div
              className="hb-mono"
              style={{
                fontSize: 10,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "var(--hb-muted)",
                marginBottom: 4,
              }}
            >
              Pick up where you left off
            </div>
            {resume.length === 0 ? (
              <p className="hb-empty" style={{ margin: 0, padding: "4px 0" }}>
                Save an article or repo in Library to resume here.
              </p>
            ) : (
              <div className="hb-resume-list">
                {resume.slice(0, 2).map((item) =>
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
                      <span style={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {item.title}
                      </span>
                      <span className="hb-mono" style={{ fontSize: 10, color: "var(--hb-muted)", flexShrink: 0 }}>
                        {item.meta}
                      </span>
                    </a>
                  ) : (
                    <Link key={item.id} href={item.href} className="hb-resume-row">
                      <span style={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {item.title}
                      </span>
                      <span className="hb-mono" style={{ fontSize: 10, color: "var(--hb-muted)", flexShrink: 0 }}>
                        {item.meta}
                      </span>
                    </Link>
                  ),
                )}
              </div>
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
          <span className="hb-live-dot" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
