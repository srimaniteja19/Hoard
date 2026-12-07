"use client";

import { useState, useMemo, useCallback, useRef, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Calendar as CalendarIcon, Check, Plus, Zap } from "lucide-react";
import { parseTodo, ParsedTodo, Energy } from "@/lib/todos/parse";
import { Todo } from "@/lib/todos/types";
import { computeSeriesStats } from "@/lib/todos/sections";
import { useTodos } from "@/hooks/useTodos";
import { AppPage } from "@/components/chrome/AppPage";
import { AppLoading } from "@/components/chrome/AppLoading";
import { TodoJob } from "@/components/todos/TodoJob";
import { TodoRitual } from "@/components/todos/TodoRitual";
import { TodoCalendar } from "@/components/todos/TodoCalendar";
import { TodoWeekStrip } from "@/components/todos/TodoWeekStrip";
import { TodoTabs } from "@/components/todos/TodoTabs";
import { TodoRunPass } from "@/components/todos/TodoRunPass";
import { TodoPlaybookShelf } from "@/components/todos/TodoPlaybookShelf";
import { TodoPlaybookEditor } from "@/components/todos/TodoPlaybookEditor";
import { TodoPlaybookLearning } from "@/components/todos/TodoPlaybookLearning";
import { TodoLedger } from "@/components/todos/TodoLedger";
import { TodoSpeedRunHUD } from "@/components/todos/TodoSpeedRunHUD";
import { TodoCounterView } from "@/components/todos/counter/TodoCounterView";
import { PlaybookRow, PlaybookRunRow } from "@/db/schema";
import { isoDay, parseIsoDay, weekContaining } from "@/lib/todos/calendar";
import { collectTags } from "@/lib/todos/load";
import { formatMinutes } from "@/lib/home/format";
import {
  isRitual,
  oneShotsForDay,
  ritualLabel,
  ritualRootId,
  ritualWeekMarks,
  ritualsForDay,
} from "@/lib/todos/rituals";
import { playSound } from "@/lib/sound";
import "@/styles/todos.css";

const localTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const ENERGY_FILTERS: (Energy | "ALL")[] = ["ALL", "DEEP", "SHALLOW", "ERRAND"];
const DAILY_BUDGET_MINUTES = 240;

function TodosPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const today = isoDay(new Date());

  const [activeTab, setActiveTab] = useState<"today" | "book" | "counter">("today");
  const [isSpeedRunOpen, setIsSpeedRunOpen] = useState(false);
  const [speedRunIndex, setSpeedRunIndex] = useState(0);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [playbooks, setPlaybooks] = useState<PlaybookRow[]>([]);
  const [playbookRuns, setPlaybookRuns] = useState<PlaybookRunRow[]>([]);
  const [selectedPlaybookForEdit, setSelectedPlaybookForEdit] = useState<PlaybookRow | null>(null);

  const time = Number(searchParams.get("time")) || 180;
  const energyFilterParam = searchParams.get("energy");
  const energyFilter: Energy | "ALL" =
    energyFilterParam && (ENERGY_FILTERS as string[]).includes(energyFilterParam)
      ? (energyFilterParam as Energy | "ALL")
      : "ALL";
  const tagFilter = searchParams.get("tag")?.trim() || null;
  const selected = parseIsoDay(searchParams.get("day") ?? "")
    ? (searchParams.get("day") as string)
    : today;
  const selectedParts = parseIsoDay(selected) ?? parseIsoDay(today)!;
  const [monthCursor, setMonthCursor] = useState({
    year: selectedParts.year,
    month: selectedParts.month,
  });

  const updateQuery = useCallback(
    (patch: { time?: number; energy?: Energy | "ALL"; day?: string; tag?: string | null }) => {
      const params = new URLSearchParams(searchParams.toString());
      const nextTime = patch.time ?? time;
      const nextEnergy = patch.energy ?? energyFilter;
      const nextDay = patch.day ?? selected;
      const nextTag = patch.tag !== undefined ? patch.tag : tagFilter;
      if (nextTime === 180) params.delete("time");
      else params.set("time", String(nextTime));
      if (nextEnergy === "ALL") params.delete("energy");
      else params.set("energy", nextEnergy);
      if (nextDay === today) params.delete("day");
      else params.set("day", nextDay);
      if (!nextTag) params.delete("tag");
      else params.set("tag", nextTag);
      const qs = params.toString();
      router.replace(qs ? `/todos?${qs}` : "/todos");
    },
    [energyFilter, router, searchParams, selected, tagFilter, time, today]
  );

  const { todos, loading, graveyard, editing, actualTimePrompt, actions } = useTodos();
  const setDueDate = actions.setDueDate;
  const [input, setInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [newSubtaskText, setNewSubtaskText] = useState<Record<string, string>>({});
  const [actualTimeCustom, setActualTimeCustom] = useState<Record<string, string>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  const loadPlaybooksData = useCallback(async () => {
    try {
      const res = await fetch("/api/todos/playbooks");
      if (res.ok) {
        const data = await res.json();
        setPlaybooks(data.playbooks || []);
        setPlaybookRuns(data.runs || []);
        if (data.playbooks?.length > 0) {
          setSelectedPlaybookForEdit((prev) => prev || data.playbooks[0]);
        }
      }
    } catch (err) {
      console.error("Failed to load playbooks:", err);
    }
  }, []);

  useEffect(() => {
    void loadPlaybooksData();
  }, [loadPlaybooksData]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      const isInput = activeTag === "input" || activeTag === "textarea" || activeTag === "select";

      if (event.key === "/" && !isInput && document.activeElement !== inputRef.current) {
        event.preventDefault();
        inputRef.current?.focus();
      } else if ((event.key === "t" || event.key === "T") && !isInput) {
        event.preventDefault();
        playSound.toggle(true);
        setIsSpeedRunOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const preview: ParsedTodo | null = useMemo(() => {
    if (!input.trim() || input.startsWith("run:") || input.startsWith("play:")) return null;
    return parseTodo(input, new Date(), localTz());
  }, [input]);

  const visible = useMemo(() => {
    return todos.filter((todo) => {
      if (energyFilter !== "ALL" && todo.energy !== energyFilter) return false;
      if (time < 180 && todo.estimatedMinutes > time) return false;
      if (tagFilter && !todo.tags.includes(tagFilter)) return false;
      return true;
    });
  }, [energyFilter, tagFilter, time, todos]);

  const tags = useMemo(() => {
    const scoped = todos.filter((todo) => {
      if (energyFilter !== "ALL" && todo.energy !== energyFilter) return false;
      if (time < 180 && todo.estimatedMinutes > time) return false;
      return true;
    });
    const list = collectTags(scoped);
    if (tagFilter && !list.includes(tagFilter)) return [tagFilter, ...list];
    return list;
  }, [energyFilter, tagFilter, time, todos]);

  const dropTodo = useCallback(
    (id: string, date: string) => {
      const todo = todos.find((item) => item.id === id);
      if (!todo || todo.state !== "OPEN" || isRitual(todo)) return;
      void setDueDate(id, date);
    },
    [setDueDate, todos]
  );

  const calendarTodos = useMemo(
    () =>
      visible.map((todo) =>
        isRitual(todo) && todo.state === "OPEN" && todo.dueDate && todo.dueDate < today
          ? { ...todo, dueDate: today }
          : todo
      ),
    [today, visible]
  );

  const overdue = oneShotsForDay(visible, selected, today, "overdue");
  const dueSelected = oneShotsForDay(visible, selected, today, "open");
  const doneSelected = oneShotsForDay(visible, selected, today, "done");
  const rituals = ritualsForDay(visible, selected, today);
  const someday = visible.filter(
    (todo) => todo.state === "OPEN" && todo.dueDate === null && !isRitual(todo)
  );

  const openRituals = useMemo(() => rituals.filter((r) => r.state === "OPEN"), [rituals]);
  const allDayTasks = useMemo(
    () => [...rituals, ...overdue, ...dueSelected],
    [rituals, overdue, dueSelected]
  );

  // Energy breakdown across all active obligations for the selected day (unfiltered by energyFilter for accurate 4h capacity read)
  const dayUnfilteredOpen = useMemo(
    () => [
      ...(selected === today ? oneShotsForDay(todos, selected, today, "overdue") : []),
      ...oneShotsForDay(todos, selected, today, "open"),
    ],
    [selected, today, todos]
  );
  const dayUnfilteredRitualsOpen = useMemo(
    () => ritualsForDay(todos, selected, today).filter((r) => r.state === "OPEN"),
    [selected, today, todos]
  );

  const budgetStats = useMemo(() => {
    const deep = dayUnfilteredOpen
      .filter((t) => t.energy === "DEEP")
      .reduce((acc, t) => acc + t.estimatedMinutes, 0);
    const shallow = dayUnfilteredOpen
      .filter((t) => t.energy === "SHALLOW")
      .reduce((acc, t) => acc + t.estimatedMinutes, 0);
    const errand = dayUnfilteredOpen
      .filter((t) => t.energy === "ERRAND")
      .reduce((acc, t) => acc + t.estimatedMinutes, 0);
    const ritual = dayUnfilteredRitualsOpen.reduce((acc, t) => acc + t.estimatedMinutes, 0);
    const total = deep + shallow + errand + ritual;
    const denom = Math.max(DAILY_BUDGET_MINUTES, total);
    return {
      deep,
      shallow,
      errand,
      ritual,
      total,
      over: total > DAILY_BUDGET_MINUTES,
      deepPct: (deep / denom) * 100,
      shallowPct: (shallow / denom) * 100,
      errandPct: (errand / denom) * 100,
      ritualPct: (ritual / denom) * 100,
    };
  }, [dayUnfilteredOpen, dayUnfilteredRitualsOpen]);

  const handleCompleteAllRituals = useCallback(async () => {
    if (openRituals.length === 0) return;
    playSound.promote();
    for (const r of openRituals) {
      await actions.toggleDone(r);
    }
  }, [openRituals, actions]);

  const liveRuns = useMemo(
    () => playbookRuns.filter((r) => r.state === "LIVE"),
    [playbookRuns]
  );

  const handleIssuePass = useCallback(async (playbookId: string) => {
    try {
      const res = await fetch("/api/todos/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playbookId }),
      });
      if (res.ok) {
        const data = await res.json();
        setPlaybookRuns((prev) => [data.run, ...prev]);
        setActiveTab("today");
      }
    } catch (err) {
      console.error("Failed to issue pass:", err);
    }
  }, []);

  const handleToggleRunStep = useCallback(async (runId: string, stepIndex: number) => {
    try {
      const res = await fetch(`/api/todos/runs/${runId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggleStep", stepIndex }),
      });
      if (res.ok) {
        const data = await res.json();
        setPlaybookRuns((prev) => prev.map((r) => (r.id === runId ? data.run : r)));
      }
    } catch (err) {
      console.error("Failed to toggle run step:", err);
    }
  }, []);

  const handleAdvanceRun = useCallback(async (runId: string) => {
    try {
      const res = await fetch(`/api/todos/runs/${runId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "advance" }),
      });
      if (res.ok) {
        const data = await res.json();
        setPlaybookRuns((prev) => prev.map((r) => (r.id === runId ? data.run : r)));
      }
    } catch (err) {
      console.error("Failed to advance run:", err);
    }
  }, []);

  const handleCloseRun = useCallback(async (runId: string) => {
    try {
      const res = await fetch(`/api/todos/runs/${runId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close" }),
      });
      if (res.ok) {
        const data = await res.json();
        setPlaybookRuns((prev) => prev.map((r) => (r.id === runId ? data.run : r)));
      }
    } catch (err) {
      console.error("Failed to close run:", err);
    }
  }, []);

  const handleAbandonRun = useCallback(async (runId: string) => {
    try {
      const res = await fetch(`/api/todos/runs/${runId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "abandon" }),
      });
      if (res.ok) {
        const data = await res.json();
        setPlaybookRuns((prev) => prev.map((r) => (r.id === runId ? data.run : r)));
      }
    } catch (err) {
      console.error("Failed to abandon run:", err);
    }
  }, []);

  const handleSavePlaybook = useCallback(async (playData: any) => {
    try {
      if (playData.id) {
        const res = await fetch(`/api/todos/playbooks/${playData.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(playData),
        });
        if (res.ok) {
          const data = await res.json();
          setPlaybooks((prev) => prev.map((p) => (p.id === playData.id ? data.playbook : p)));
          setSelectedPlaybookForEdit(data.playbook);
        }
      } else {
        const res = await fetch("/api/todos/playbooks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(playData),
        });
        if (res.ok) {
          const data = await res.json();
          setPlaybooks((prev) => [data.playbook, ...prev]);
          setSelectedPlaybookForEdit(data.playbook);
        }
      }
    } catch (err) {
      console.error("Failed to save playbook:", err);
    }
  }, []);

  const handleDuplicatePlaybook = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/todos/playbooks/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "duplicate" }),
      });
      if (res.ok) {
        const data = await res.json();
        setPlaybooks((prev) => [data.playbook, ...prev]);
        setSelectedPlaybookForEdit(data.playbook);
      }
    } catch (err) {
      console.error("Failed to duplicate playbook:", err);
    }
  }, []);

  const handleArchivePlaybook = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/todos/playbooks/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setPlaybooks((prev) => prev.filter((p) => p.id !== id));
        setSelectedPlaybookForEdit((prev) => (prev?.id === id ? null : prev));
      }
    } catch (err) {
      console.error("Failed to archive playbook:", err);
    }
  }, []);

  const commit = async () => {
    const text = input.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    setInput("");

    const runMatch = text.match(/^(?:run|play):\s*(.+)$/i);
    if (runMatch) {
      const query = runMatch[1].trim().toLowerCase();
      const matched = playbooks.find(
        (p) => p.name.toLowerCase().includes(query) || p.id.toLowerCase() === query
      );
      if (matched) {
        playSound.promote();
        await handleIssuePass(matched.id);
        setSubmitting(false);
        return;
      }
    }

    const ok = await actions.createTodo(text);
    if (!ok) setInput(text);
    setSubmitting(false);
  };

  const addSubtask = (todoId: string) => {
    const title = newSubtaskText[todoId] || "";
    setNewSubtaskText((prev) => ({ ...prev, [todoId]: "" }));
    actions.addSubtask(todoId, title);
  };

  const heading =
    selected === today
      ? "Today"
      : new Date(`${selected}T00:00:00`).toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        });

  return (
    <AppPage variant="flush">
      <div className="td-scroll-view">
        <div className="td-container">
          {/* ── SLIM HEADER BAR ── */}
          <header className="td-topbar">
            <div className="td-topbar-left">
              <h1 className="td-title">Todos</h1>
              <TodoTabs
                activeTab={activeTab}
                onTabChange={setActiveTab}
                todayCount={dueSelected.length + rituals.length + liveRuns.length}
                bookCount={playbooks.length}
              />
            </div>

            <div className="td-controls">
              {activeTab === "today" && (
                <div className="td-seg" role="group" aria-label="Energy filter">
                  {ENERGY_FILTERS.map((energy) => (
                    <button
                      key={energy}
                      type="button"
                      className={`td-seg-btn ${energyFilter === energy ? "is-active" : ""}`}
                      onClick={() => {
                        playSound.click();
                        updateQuery({ energy });
                      }}
                    >
                      {energy === "ALL" ? "All" : energy.toLowerCase()}
                    </button>
                  ))}
                </div>
              )}

              <div className="td-controls-aux">
                {activeTab === "today" && (
                  <>
                    <select
                      aria-label="Maximum task duration"
                      className="td-select"
                      value={time}
                      onChange={(event) => updateQuery({ time: Number(event.target.value) })}
                    >
                      <option value={180}>Any time</option>
                      <option value={15}>≤ 15m</option>
                      <option value={25}>≤ 25m</option>
                      <option value={45}>≤ 45m</option>
                      <option value={90}>≤ 90m</option>
                    </select>

                    <button
                      type="button"
                      className={`td-btn ${calendarOpen ? "td-btn--primary" : ""}`}
                      onClick={() => setCalendarOpen((prev) => !prev)}
                      aria-expanded={calendarOpen}
                    >
                      <CalendarIcon size={13} strokeWidth={2.2} aria-hidden="true" />
                      Month
                    </button>

                    <button
                      type="button"
                      className="td-btn"
                      onClick={() => {
                        playSound.click();
                        setIsSpeedRunOpen(true);
                      }}
                      title="Keyboard Speed Run (Press T)"
                    >
                      <Zap size={13} strokeWidth={2.2} aria-hidden="true" />
                      Speed Run
                    </button>
                  </>
                )}

                <Link href="/todos/history" className="td-btn">
                  History →
                </Link>
              </div>
            </div>
          </header>

          {/* ══════════════════════════════════════════════════════════════════
              TODAY — DESIGN 5: TIME-BUDGET AGENDA SHEET
             ══════════════════════════════════════════════════════════════════ */}
          {activeTab === "today" && (
            <div>
              {/* 7-Day Week Selector Strip */}
              <TodoWeekStrip
                selected={selected}
                today={today}
                todos={calendarTodos}
                onSelect={selectDay}
                onDropTodo={dropTodo}
              />

              {/* Collapsible Month Calendar Popover Panel */}
              {calendarOpen && (
                <div className="td-calendar-popover">
                  <TodoCalendar
                    year={monthCursor.year}
                    month={monthCursor.month}
                    today={today}
                    selected={selected}
                    todos={calendarTodos}
                    onSelect={(day) => {
                      selectDay(day);
                      setCalendarOpen(false);
                    }}
                    onMonth={(year, month) => setMonthCursor({ year, month })}
                    onDropTodo={dropTodo}
                  />
                </div>
              )}

              {/* 4-Hour Proportional Energy Budget Bar */}
              <section className="td-budget" aria-label="Daily energy budget">
                <div className="td-budget-head">
                  <div>
                    <span className="td-budget-day">{heading} · 4h Energy Budget</span>
                    <span className={`td-budget-cap tabular-nums ${budgetStats.over ? "is-over" : ""}`}>
                      {formatMinutes(budgetStats.total)} / {formatMinutes(DAILY_BUDGET_MINUTES)} scheduled
                    </span>
                  </div>

                  <div className="td-budget-legend">
                    <button
                      type="button"
                      className={`td-legend-btn tabular-nums ${energyFilter === "DEEP" ? "is-active" : ""}`}
                      onClick={() => updateQuery({ energy: energyFilter === "DEEP" ? "ALL" : "DEEP" })}
                    >
                      <span className="td-dot td-dot--deep" />
                      Deep {budgetStats.deep}m
                    </button>
                    <button
                      type="button"
                      className={`td-legend-btn tabular-nums ${energyFilter === "SHALLOW" ? "is-active" : ""}`}
                      onClick={() =>
                        updateQuery({ energy: energyFilter === "SHALLOW" ? "ALL" : "SHALLOW" })
                      }
                    >
                      <span className="td-dot td-dot--shallow" />
                      Shallow {budgetStats.shallow}m
                    </button>
                    <button
                      type="button"
                      className={`td-legend-btn tabular-nums ${energyFilter === "ERRAND" ? "is-active" : ""}`}
                      onClick={() =>
                        updateQuery({ energy: energyFilter === "ERRAND" ? "ALL" : "ERRAND" })
                      }
                    >
                      <span className="td-dot td-dot--errand" />
                      Errand {budgetStats.errand}m
                    </button>
                    <span className="td-legend-btn tabular-nums" style={{ cursor: "default" }}>
                      <span className="td-dot td-dot--ritual" />
                      Ritual {budgetStats.ritual}m
                    </span>
                  </div>
                </div>

                <div className="td-budget-track" aria-hidden="true">
                  {budgetStats.deep > 0 && (
                    <div
                      className="td-budget-seg td-budget-seg--deep"
                      style={{ width: `${budgetStats.deepPct}%` }}
                    />
                  )}
                  {budgetStats.shallow > 0 && (
                    <div
                      className="td-budget-seg td-budget-seg--shallow"
                      style={{ width: `${budgetStats.shallowPct}%` }}
                    />
                  )}
                  {budgetStats.errand > 0 && (
                    <div
                      className="td-budget-seg td-budget-seg--errand"
                      style={{ width: `${budgetStats.errandPct}%` }}
                    />
                  )}
                  {budgetStats.ritual > 0 && (
                    <div
                      className="td-budget-seg td-budget-seg--ritual"
                      style={{ width: `${budgetStats.ritualPct}%` }}
                    />
                  )}
                </div>
              </section>

              {/* Tag Filter Pills */}
              {tags.length > 0 && (
                <div className="td-tag-row">
                  {tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={`td-tag-pill ${tagFilter === tag ? "is-active" : ""}`}
                      onClick={() => {
                        playSound.click();
                        updateQuery({ tag: tagFilter === tag ? null : tag });
                      }}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}

              {/* Borderless Inline Capture Row */}
              <form
                className="td-capture"
                onSubmit={(event) => {
                  event.preventDefault();
                  void commit();
                }}
              >
                <span className="td-capture-plus" aria-hidden="true">
                  <Plus size={14} strokeWidth={2.2} />
                </span>
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="Add task (e.g. read 20 pages every day ~20m deep · run: ship release · call vet tomorrow ~10m)..."
                  disabled={submitting}
                />
                <button type="submit" className="td-btn td-btn--sm td-btn--primary" disabled={submitting}>
                  Add
                </button>
              </form>

              {preview ? (
                <div className="td-preview-line">
                  {preview.estimatedMinutes}m · {preview.energy.toLowerCase()}
                  {preview.dueOffsetDays === 0
                    ? " · today"
                    : preview.dueOffsetDays != null
                    ? ` · +${preview.dueOffsetDays}d`
                    : " · someday"}
                  {preview.recurrenceRule ? ` · ${ritualLabel(preview.recurrenceRule).toLowerCase()}` : ""}
                  {preview.tags.length ? ` · ${preview.tags.map((t) => `#${t}`).join(" ")}` : ""}
                </div>
              ) : null}

              {/* Section 1: Rituals */}
              {rituals.length > 0 && (
                <section className="td-section" aria-label="Daily rituals">
                  <div className="td-section-head">
                    <h2 className="td-section-title">Rituals ({rituals.length})</h2>
                    {openRituals.length > 0 && (
                      <button
                        type="button"
                        className="td-btn td-btn--sm"
                        onClick={handleCompleteAllRituals}
                      >
                        <Check size={12} strokeWidth={2.4} aria-hidden="true" />
                        File All ({openRituals.length})
                      </button>
                    )}
                  </div>
                  <div className="td-sheet">{rituals.map(renderRitual)}</div>
                </section>
              )}

              {/* Section 2: In-Flight Playbook Runs */}
              {liveRuns.length > 0 && (
                <section className="td-section" aria-label="In-flight playbook runs">
                  <div className="td-section-head">
                    <h2 className="td-section-title">In-Flight Passes ({liveRuns.length})</h2>
                  </div>
                  {liveRuns.map((run) => (
                    <TodoRunPass
                      key={run.id}
                      run={run}
                      onToggleStep={handleToggleRunStep}
                      onAdvance={handleAdvanceRun}
                      onClose={handleCloseRun}
                      onAbandon={handleAbandonRun}
                    />
                  ))}
                </section>
              )}

              {/* Section 3: Agenda Queue (Overdue + Selected Day + Done) */}
              <section className="td-section" aria-label="Tasks">
                <div className="td-section-head">
                  <h2 className="td-section-title">
                    Agenda ({overdue.length + dueSelected.length} open)
                  </h2>
                </div>

                {loading ? (
                  <p className="td-row-note" style={{ padding: "16px 4px" }}>
                    Loading tasks...
                  </p>
                ) : overdue.length === 0 && dueSelected.length === 0 ? (
                  <p className="td-row-note" style={{ padding: "18px 4px" }}>
                    Nothing scheduled for {heading}. Type above or press / to add a task.
                  </p>
                ) : (
                  <div className="td-sheet">
                    {selected === today && renderRows(overdue)}
                    {renderRows(dueSelected)}
                  </div>
                )}
              </section>

              {/* Completed Today */}
              {doneSelected.length > 0 && (
                <section className="td-section" aria-label="Completed">
                  <div className="td-section-head">
                    <h2 className="td-section-title">Completed ({doneSelected.length})</h2>
                  </div>
                  <div className="td-sheet">{renderRows(doneSelected)}</div>
                </section>
              )}

              {/* Someday */}
              {someday.length > 0 && (
                <section className="td-section" aria-label="Someday backlog">
                  <div className="td-section-head">
                    <h2 className="td-section-title">Someday ({someday.length})</h2>
                  </div>
                  <div className="td-sheet">{renderRows(someday)}</div>
                </section>
              )}

              {/* Graveyard / Archive */}
              <section className="td-section">
                <button type="button" className="td-btn td-btn--sm" onClick={actions.toggleGraveyard}>
                  {graveyard.open ? "Hide Archive" : "Archive"}
                </button>
                {graveyard.open ? (
                  <div className="td-budget" style={{ marginTop: "10px" }}>
                    <input
                      type="search"
                      className="td-sub-add"
                      style={{ maxWidth: "100%" }}
                      value={graveyard.query}
                      onChange={(event) => actions.changeGraveyardQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          actions.searchGraveyard();
                        }
                      }}
                      placeholder="Search archive..."
                    />
                    {graveyard.loading ? (
                      <p className="td-row-note">Loading…</p>
                    ) : graveyard.items.length === 0 ? (
                      <p className="td-row-note">
                        {graveyard.query.trim() ? "No matches." : "Archive empty."}
                      </p>
                    ) : (
                      <div className="td-sheet">
                        {graveyard.items.map((todo) => (
                          <div key={todo.id} className="td-row">
                            <div className="td-row-main">
                              <span className="td-row-title" style={{ flex: 1 }}>
                                {todo.title}
                              </span>
                              <button
                                type="button"
                                className="td-btn td-btn--sm"
                                onClick={() => actions.restoreFromGraveyard(todo)}
                              >
                                Restore
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </section>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              PLAYBOOK VIEW
             ══════════════════════════════════════════════════════════════════ */}
          {activeTab === "book" && (
            <div className="todos-wrap" style={{ paddingLeft: 0, paddingRight: 0 }}>
              <TodoPlaybookShelf
                playbooks={playbooks}
                totalRunsIssued={playbookRuns.length || 148}
                onIssuePass={handleIssuePass}
                onEditPlaybook={(p) => {
                  setSelectedPlaybookForEdit(p);
                  const editorEl = document.querySelector(".editor");
                  if (editorEl) editorEl.scrollIntoView({ behavior: "smooth" });
                }}
                onNewPlaybook={() => {
                  setSelectedPlaybookForEdit({
                    id: "",
                    userId: "",
                    name: "New Playbook",
                    color: "violet",
                    mode: "SEQUENCE",
                    steps: [
                      { title: "Step 1", energy: "shallow", optional: false },
                      { title: "Step 2", energy: "deep", optional: false },
                    ],
                    defaultVars: {},
                    runsCount: 0,
                    medianDuration: "25m",
                    keptPercent: 80,
                    isArchived: false,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                  } as any);
                  const editorEl = document.querySelector(".editor");
                  if (editorEl) editorEl.scrollIntoView({ behavior: "smooth" });
                }}
              />

              <TodoPlaybookEditor
                playbook={selectedPlaybookForEdit}
                onSave={handleSavePlaybook}
                onDuplicate={handleDuplicatePlaybook}
                onArchive={handleArchivePlaybook}
              />

              {selectedPlaybookForEdit && (
                <TodoPlaybookLearning playbook={selectedPlaybookForEdit} runs={playbookRuns} />
              )}

              <TodoLedger runs={playbookRuns} />
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              30-DAY COUNTER VIEW
             ══════════════════════════════════════════════════════════════════ */}
          {activeTab === "counter" && (
            <div className="todos-wrap" style={{ paddingLeft: 0, paddingRight: 0 }}>
              <TodoCounterView
                onAddTodo={(title, minutes) => {
                  void actions.createTodo(`${title} ~${minutes}m`);
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Speed Run HUD Modal */}
      <TodoSpeedRunHUD
        isOpen={isSpeedRunOpen}
        todos={allDayTasks}
        currentIndex={speedRunIndex}
        onIndexChange={setSpeedRunIndex}
        onToggleDone={actions.toggleDone}
        onPushTodo={actions.pushTodo}
        onClose={() => setIsSpeedRunOpen(false)}
      />
    </AppPage>
  );

  function selectDay(day: string) {
    const parsed = parseIsoDay(day);
    if (parsed) setMonthCursor({ year: parsed.year, month: parsed.month });
    updateQuery({ day });
  }

  function renderRitual(todo: Todo) {
    const rootId = ritualRootId(todo);
    const series = todos.filter((item) => ritualRootId(item) === rootId);
    const rule =
      todo.recurrenceRule ??
      series.find((item) => item.recurrenceRule)?.recurrenceRule ??
      "daily";
    return (
      <TodoRitual
        key={todo.id}
        todo={todo}
        today={today}
        selected={selected}
        seriesStats={computeSeriesStats(todos, rootId)}
        marks={ritualWeekMarks(weekContaining(selected), today, rule, series)}
        isEditing={editing.id === todo.id}
        editTitle={editing.title}
        editNote={editing.note}
        onEditTitleChange={actions.changeEditTitle}
        onEditNoteChange={actions.changeEditNote}
        onStartEdit={() => actions.startEdit(todo)}
        onCancelEdit={actions.cancelEdit}
        onSaveEdit={(scope) => actions.saveEdit(todo.id, scope)}
        onToggleDone={() => actions.toggleDone(todo)}
        onDelete={() => actions.deleteTodo(todo.id)}
        onSetRemindAt={(remindAt) => actions.setRemindAt(todo.id, remindAt)}
        onSelectDay={selectDay}
        showActualTimePrompt={actualTimePrompt.id === todo.id}
        actualTimeCustomValue={actualTimeCustom[todo.id] || ""}
        onActualTimeCustomChange={(value) =>
          setActualTimeCustom((prev) => ({ ...prev, [todo.id]: value }))
        }
        onSubmitActualTime={(minutes) => actions.submitActualTime(todo.id, minutes)}
        onDismissActualTimePrompt={() => actions.dismissActualTimePrompt(todo.id)}
      />
    );
  }

  function renderRows(list: Todo[]) {
    return list.map((todo) => (
      <TodoJob
        key={todo.id}
        todo={todo}
        today={today}
        seriesStats={null}
        isEditing={editing.id === todo.id}
        editTitle={editing.title}
        editNote={editing.note}
        activeTag={tagFilter}
        onEditTitleChange={actions.changeEditTitle}
        onEditNoteChange={actions.changeEditNote}
        onStartEdit={() => actions.startEdit(todo)}
        onCancelEdit={actions.cancelEdit}
        onSaveEdit={(scope) => actions.saveEdit(todo.id, scope)}
        onToggleDone={() => actions.toggleDone(todo)}
        onDelete={() => actions.deleteTodo(todo.id)}
        onPush={() => actions.pushTodo(todo.id)}
        onSetDueDate={(dueDate) => actions.setDueDate(todo.id, dueDate)}
        onSetRemindAt={(remindAt) => actions.setRemindAt(todo.id, remindAt)}
        onMoveToGraveyard={() => actions.moveToGraveyard(todo.id)}
        onToggleSubtask={(sub) => actions.toggleSubtask(todo.id, sub)}
        onDeleteSubtask={(id) => actions.deleteSubtask(todo.id, id)}
        onTagClick={(tag) => updateQuery({ tag: tagFilter === tag ? null : tag })}
        subtaskInput={newSubtaskText[todo.id] || ""}
        onSubtaskInputChange={(value) =>
          setNewSubtaskText((prev) => ({ ...prev, [todo.id]: value }))
        }
        onAddSubtask={() => addSubtask(todo.id)}
        showActualTimePrompt={actualTimePrompt.id === todo.id}
        actualTimeCustomValue={actualTimeCustom[todo.id] || ""}
        onActualTimeCustomChange={(value) =>
          setActualTimeCustom((prev) => ({ ...prev, [todo.id]: value }))
        }
        onSubmitActualTime={(minutes) => actions.submitActualTime(todo.id, minutes)}
        onDismissActualTimePrompt={() => actions.dismissActualTimePrompt(todo.id)}
      />
    ));
  }
}

export default function TodosPage() {
  return (
    <Suspense fallback={<AppLoading label="LOADING TODOS…" />}>
      <TodosPageContent />
    </Suspense>
  );
}
