"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Trash2, X } from "lucide-react";
import { Todo, Subtask } from "@/lib/todos/types";
import { SeriesStats } from "@/lib/todos/sections";
import { deriveTodoFlags } from "@/lib/todos/rowState";
import { localTimeValue, remindIsoFromLocal } from "@/lib/todos/remind";

export function TodoJob({
  todo,
  today,
  seriesStats,
  isEditing,
  editTitle,
  editNote,
  activeTag,
  onEditTitleChange,
  onEditNoteChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleDone,
  onDelete,
  onPush,
  onSetDueDate,
  onSetRemindAt,
  onMoveToGraveyard,
  onToggleSubtask,
  onDeleteSubtask,
  onTagClick,
  subtaskInput,
  onSubtaskInputChange,
  onAddSubtask,
  showActualTimePrompt,
  actualTimeCustomValue,
  onActualTimeCustomChange,
  onSubmitActualTime,
  onDismissActualTimePrompt,
}: {
  todo: Todo;
  today: string;
  seriesStats: SeriesStats | null;
  isEditing: boolean;
  editTitle: string;
  editNote: string;
  activeTag: string | null;
  onEditTitleChange: (v: string) => void;
  onEditNoteChange: (v: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (scope: "one" | "future") => void;
  onToggleDone: () => void;
  onDelete: () => void;
  onPush: () => void;
  onSetDueDate: (dueDate: string | null) => void;
  onSetRemindAt: (remindAt: string | null) => void;
  onMoveToGraveyard: () => void;
  onToggleSubtask: (s: Subtask) => void;
  onDeleteSubtask: (subtaskId: string) => void;
  onTagClick: (tag: string) => void;
  subtaskInput: string;
  onSubtaskInputChange: (v: string) => void;
  onAddSubtask: () => void;
  showActualTimePrompt: boolean;
  actualTimeCustomValue: string;
  onActualTimeCustomChange: (v: string) => void;
  onSubmitActualTime: (minutes: number) => void;
  onDismissActualTimePrompt: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { isStale, isOverdue, daysOverdue, offerGraveyard } = deriveTodoFlags(todo, today);
  const done = todo.state === "DONE";
  const energyClass =
    todo.energy === "DEEP"
      ? "td-dot--deep"
      : todo.energy === "ERRAND"
      ? "td-dot--errand"
      : "td-dot--shallow";

  const showDrawer = expanded || isEditing || showActualTimePrompt || offerGraveyard;
  const doneSubtasks = todo.subtasks.filter((s) => s.done).length;

  return (
    <article
      className={`td-row ${done ? "is-done" : ""} ${showDrawer ? "is-expanded" : ""}`}
      draggable={todo.state === "OPEN"}
      onDragStart={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("input, select, textarea, button")) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.setData("text/plain", todo.id);
        event.dataTransfer.effectAllowed = "move";
      }}
    >
      <div className="td-row-main">
        <button
          type="button"
          className={`td-check ${done ? "is-on" : ""}`}
          role="checkbox"
          aria-checked={done}
          aria-label={done ? `Reopen ${todo.title}` : `Complete ${todo.title}`}
          onClick={onToggleDone}
        >
          {done ? <Check size={12} strokeWidth={2.6} aria-hidden="true" /> : null}
        </button>

        <span className={`td-dot ${energyClass}`} title={todo.energy} aria-hidden="true" />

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
                    onSaveEdit("one");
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
                    onSaveEdit("one");
                  } else if (event.key === "Escape") {
                    onCancelEdit();
                  }
                }}
              />
              {seriesStats ? (
                <>
                  <button type="button" className="td-btn td-btn--sm" onClick={() => onSaveEdit("one")}>
                    This one
                  </button>
                  <button type="button" className="td-btn td-btn--sm" onClick={() => onSaveEdit("future")}>
                    Future too
                  </button>
                </>
              ) : (
                <button type="button" className="td-btn td-btn--sm td-btn--primary" onClick={() => onSaveEdit("one")}>
                  Save
                </button>
              )}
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
              {todo.note ? <span className="td-row-note">{todo.note}</span> : null}
              {isOverdue ? (
                <span className="td-row-badge td-row-badge--alert tabular-nums">{daysOverdue}d late</span>
              ) : null}
              {isStale ? (
                <span className="td-row-badge tabular-nums">{todo.rolloverCount}x moved</span>
              ) : null}
              {todo.subtasks.length > 0 ? (
                <span className="td-row-badge tabular-nums">
                  {doneSubtasks}/{todo.subtasks.length} steps
                </span>
              ) : null}
              {todo.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`td-tag-pill ${activeTag === tag ? "is-active" : ""}`}
                  onClick={() => onTagClick(tag)}
                >
                  #{tag}
                </button>
              ))}
            </>
          )}
        </div>

        <div className="td-row-meta">
          <div className="td-row-actions">
            {todo.state === "OPEN" ? (
              <button type="button" className="td-row-act-btn" onClick={onPush} title="Push to tomorrow">
                +1d
              </button>
            ) : null}
            <button
              type="button"
              className="td-row-act-btn"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              title="Toggle subtasks & scheduling"
            >
              {expanded ? (
                <ChevronDown size={11} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <ChevronRight size={11} strokeWidth={2.2} aria-hidden="true" />
              )}
              Steps
            </button>
          </div>

          <span className="td-row-mins tabular-nums">{todo.estimatedMinutes}m</span>
        </div>
      </div>

      {showDrawer ? (
        <div className="td-row-drawer">
          {offerGraveyard ? (
            <div className="td-prompt-bar">
              <span>Moved {todo.rolloverCount} times.</span>
              <button type="button" className="td-btn td-btn--sm" onClick={onMoveToGraveyard}>
                Archive
              </button>
            </div>
          ) : null}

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

          {todo.subtasks.length > 0 ? (
            <ul className="td-sub-list">
              {todo.subtasks.map((sub) => (
                <li key={sub.id} className="td-sub-item">
                  <button
                    type="button"
                    className={`td-check is-sm ${sub.done ? "is-on" : ""}`}
                    role="checkbox"
                    aria-checked={sub.done}
                    onClick={() => onToggleSubtask(sub)}
                  >
                    {sub.done ? <Check size={10} strokeWidth={2.6} aria-hidden="true" /> : null}
                  </button>
                  <span className={sub.done ? "is-done" : undefined}>{sub.title}</span>
                  <button
                    type="button"
                    className="td-row-act-btn"
                    onClick={() => onDeleteSubtask(sub.id)}
                    aria-label="Delete subtask"
                  >
                    <X size={10} strokeWidth={2.2} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {todo.state === "OPEN" ? (
            <input
              className="td-sub-add"
              type="text"
              value={subtaskInput}
              onChange={(event) => onSubtaskInputChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onAddSubtask();
                }
              }}
              placeholder="+ Add substep (Enter)"
            />
          ) : null}

          <div className="td-row-controls">
            <label>
              Due{" "}
              <input
                type="date"
                value={todo.dueDate ?? ""}
                onChange={(event) => onSetDueDate(event.target.value || null)}
              />
            </label>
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
            <button type="button" className="td-row-act-btn" onClick={onDelete}>
              <Trash2 size={11} strokeWidth={2.2} aria-hidden="true" />
              Drop
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
