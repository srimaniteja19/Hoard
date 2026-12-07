"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Trash2, X } from "lucide-react";
import { Todo } from "@/lib/todos/types";
import { SeriesStats } from "@/lib/todos/sections";
import { localTimeValue, remindIsoFromLocal } from "@/lib/todos/remind";
import { ritualLabel, type RitualMark } from "@/lib/todos/rituals";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function TodoRitual({
  todo,
  today,
  selected,
  seriesStats,
  marks,
  isEditing,
  editTitle,
  editNote,
  onEditTitleChange,
  onEditNoteChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleDone,
  onDelete,
  onSetRemindAt,
  onSelectDay,
  showActualTimePrompt,
  actualTimeCustomValue,
  onActualTimeCustomChange,
  onSubmitActualTime,
  onDismissActualTimePrompt,
}: {
  todo: Todo;
  today: string;
  selected: string;
  seriesStats: SeriesStats | null;
  marks: Array<{ date: string; mark: RitualMark }>;
  isEditing: boolean;
  editTitle: string;
  editNote: string;
  onEditTitleChange: (v: string) => void;
  onEditNoteChange: (v: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (scope: "one" | "future") => void;
  onToggleDone: () => void;
  onDelete: () => void;
  onSetRemindAt: (remindAt: string | null) => void;
  onSelectDay: (date: string) => void;
  showActualTimePrompt: boolean;
  actualTimeCustomValue: string;
  onActualTimeCustomChange: (v: string) => void;
  onSubmitActualTime: (minutes: number) => void;
  onDismissActualTimePrompt: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const done = todo.state === "DONE";
  const upcoming = !done && selected > today;
  const run = seriesStats?.run ?? 0;

  return (
    <article className={`td-row ${done ? "is-done" : ""} ${expanded || showActualTimePrompt ? "is-expanded" : ""}`}>
      <div className="td-row-main">
        <button
          type="button"
          className={`td-check ${done ? "is-on" : ""}`}
          role="checkbox"
          aria-checked={done}
          aria-label={
            upcoming
              ? `${todo.title} is due ${selected}. Check it off on that day.`
              : done
              ? `Reopen ${todo.title}`
              : `Complete ${todo.title}`
          }
          disabled={upcoming}
          onClick={onToggleDone}
        >
          {done ? <Check size={12} strokeWidth={2.6} aria-hidden="true" /> : null}
        </button>

        <span className="td-dot td-dot--ritual" title="Ritual" aria-hidden="true" />

        <div className="td-row-content">
          {isEditing ? (
            <div className="td-row-edit">
              <input
                type="text"
                value={editTitle}
                onChange={(event) => onEditTitleChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    onSaveEdit("future");
                  } else if (event.key === "Escape") {
                    onCancelEdit();
                  }
                }}
                autoFocus
              />
              <input
                type="text"
                value={editNote}
                placeholder="One-line note"
                onChange={(event) => onEditNoteChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    onSaveEdit("future");
                  } else if (event.key === "Escape") {
                    onCancelEdit();
                  }
                }}
              />
              <button type="button" className="td-btn td-btn--sm td-btn--primary" onClick={() => onSaveEdit("future")}>
                Save
              </button>
              <button type="button" className="td-btn td-btn--sm" onClick={onCancelEdit}>
                Cancel
              </button>
            </div>
          ) : (
            <>
              <p
                className="td-row-title"
                tabIndex={0}
                onClick={onStartEdit}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onStartEdit();
                  }
                }}
              >
                {todo.title}
              </p>
              <span className="td-row-badge tabular-nums">
                {ritualLabel(todo.recurrenceRule)} · {run}d run
              </span>
            </>
          )}
        </div>

        <div className="td-row-meta">
          <div className="td-ritual-dots" role="navigation" aria-label="This week's loop">
            {marks.map((cell, index) => (
              <button
                key={cell.date}
                type="button"
                className={`td-ritual-dot ${
                  cell.mark === "done" ? "is-done" : cell.mark === "miss" ? "is-miss" : ""
                } ${cell.date === selected ? "is-on" : ""}`}
                onClick={() => onSelectDay(cell.date)}
                aria-label={cell.date}
                aria-current={cell.date === today ? "date" : undefined}
                disabled={cell.mark === "off"}
                title={cell.date}
              >
                {WEEKDAYS[index]}
              </button>
            ))}
          </div>

          <div className="td-row-actions">
            <button
              type="button"
              className="td-row-act-btn"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              title="Reminder & remove"
            >
              {expanded ? (
                <ChevronDown size={11} strokeWidth={2.2} />
              ) : (
                <ChevronRight size={11} strokeWidth={2.2} />
              )}
            </button>
          </div>

          <span className="td-row-mins tabular-nums">{todo.estimatedMinutes}m</span>
        </div>
      </div>

      {(showActualTimePrompt || expanded) && (
        <div className="td-row-drawer">
          {showActualTimePrompt ? (
            <div className="td-prompt-bar">
              <span>How long? (est. {todo.estimatedMinutes}m)</span>
              <button
                type="button"
                className="td-btn td-btn--sm"
                onClick={() => onSubmitActualTime(Math.max(1, Math.round(todo.estimatedMinutes / 2)))}
              >
                Half
              </button>
              <button
                type="button"
                className="td-btn td-btn--sm"
                onClick={() => onSubmitActualTime(todo.estimatedMinutes)}
              >
                Same
              </button>
              <button
                type="button"
                className="td-btn td-btn--sm"
                onClick={() => onSubmitActualTime(todo.estimatedMinutes * 2)}
              >
                Double
              </button>
              <input
                type="number"
                min={1}
                placeholder="min"
                value={actualTimeCustomValue}
                onChange={(event) => onActualTimeCustomChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    onSubmitActualTime(Number(actualTimeCustomValue));
                  }
                }}
              />
              <button type="button" className="td-row-act-btn" onClick={onDismissActualTimePrompt} aria-label="Dismiss">
                <X size={11} strokeWidth={2.2} />
              </button>
            </div>
          ) : null}

          {expanded && (
            <div className="td-row-controls">
              <label>
                Remind{" "}
                <input
                  type="time"
                  value={localTimeValue(todo.remindAt)}
                  onChange={(event) =>
                    onSetRemindAt(
                      event.target.value ? remindIsoFromLocal(todo.dueDate ?? today, event.target.value) : null
                    )
                  }
                />
              </label>
              {todo.state === "OPEN" ? (
                <button type="button" className="td-row-act-btn" onClick={onDelete}>
                  <Trash2 size={11} strokeWidth={2.2} aria-hidden="true" />
                  Drop Ritual
                </button>
              ) : null}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
