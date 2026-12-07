"use client";

import React from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { PlaybookRunRow, PlaybookRunStep } from "@/db/schema";
import { isStepLocked } from "@/lib/todos/playbooks";
import { playSound } from "@/lib/sound";

interface TodoRunPassProps {
  run: PlaybookRunRow;
  onToggleStep: (runId: string, stepIndex: number) => void;
  onAdvance: (runId: string) => void;
  onClose: (runId: string) => void;
  onAbandon: (runId: string) => void;
}

export const TodoRunPass: React.FC<TodoRunPassProps> = ({
  run,
  onToggleStep,
  onAdvance,
  onClose,
  onAbandon,
}) => {
  const steps = (run.steps || []) as PlaybookRunStep[];
  const total = steps.length;
  const doneList = steps.map((s) => !!s.done);
  const doneCount = doneList.filter(Boolean).length;
  const nextIncomplete = doneList.indexOf(false);
  const isAllDone = doneCount === total;

  const renderVarText = (text: string) => {
    const parts = text.split(/(<var>.*?<\/var>|\{\{.*?\}\})/g);
    return parts.map((part, i) => {
      if (part.startsWith("<var>") && part.endsWith("</var>")) {
        return <var key={i}>{part.replace(/<\/?var>/g, "")}</var>;
      }
      if (part.startsWith("{{") && part.endsWith("}}")) {
        const k = part.slice(2, -2);
        return <var key={i}>{run.vars?.[k] || k}</var>;
      }
      return part;
    });
  };

  return (
    <div className="td-run-strip">
      <div className="td-run-top">
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <span className="td-tag-pill tabular-nums">
            Run #{run.runNumber} · {doneCount}/{total}
          </span>
          <span style={{ fontWeight: 700, fontSize: "13.5px" }}>{renderVarText(run.title)}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <button
            type="button"
            className="td-btn td-btn--sm td-btn--primary"
            onClick={() => {
              playSound.click();
              if (isAllDone) {
                playSound.promote();
                onClose(run.id);
              } else {
                onAdvance(run.id);
              }
            }}
          >
            {isAllDone ? (
              <>
                <Check size={12} strokeWidth={2.4} aria-hidden="true" />
                Close Run
              </>
            ) : (
              <>
                Next Step
                <ArrowRight size={12} strokeWidth={2.2} aria-hidden="true" />
              </>
            )}
          </button>

          <button
            type="button"
            className="td-row-act-btn"
            onClick={() => {
              playSound.bury();
              onAbandon(run.id);
            }}
            title="Abandon run"
            aria-label="Abandon run"
          >
            <X size={11} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div className="td-run-steps">
        {steps.map((step, idx) => {
          const isDone = doneList[idx];
          const isLocked = isStepLocked(run.mode, idx, doneList);
          const isNow = idx === nextIncomplete;

          return (
            <button
              key={idx}
              type="button"
              disabled={isLocked}
              className={`td-run-step-chip ${
                isDone ? "is-done" : isNow ? "is-now" : isLocked ? "is-locked" : ""
              }`}
              onClick={() => {
                if (!isLocked) {
                  playSound.pop();
                  onToggleStep(run.id, idx);
                }
              }}
              title={isLocked ? "Locked until previous steps complete" : step.title}
            >
              <span className="tabular-nums">{String(idx + 1).padStart(2, "0")}</span>
              <span>{renderVarText(step.title)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
