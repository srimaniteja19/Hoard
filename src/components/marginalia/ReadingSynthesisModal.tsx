"use client";

import React, { useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  FileText,
  Loader2,
  RefreshCw,
  Repeat,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { BookRow } from "@/db/schema";
import { playSound } from "@/lib/sound";

interface SynthesisData {
  zineTitle: string;
  subtitle: string;
  thesisReframe: string;
  keyTakeaways: Array<{
    concept: string;
    synthesis: string;
    anchorQuote?: string;
  }>;
  evolutionOfThought: string;
  actionBlueprint: Array<{
    title: string;
    type: "HABIT" | "PLAYBOOK" | "ACTION_ITEM";
    description: string;
    frequency?: string;
  }>;
  markdownZine: string;
}

interface ReadingSynthesisModalProps {
  isOpen: boolean;
  book: BookRow;
  synthesis: SynthesisData | null;
  loading: boolean;
  onClose: () => void;
  onRefresh: () => void;
}

export const ReadingSynthesisModal: React.FC<ReadingSynthesisModalProps> = ({
  isOpen,
  book,
  synthesis,
  loading,
  onClose,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<"zine" | "blueprint" | "markdown">("zine");
  const [promotedTil, setPromotedTil] = useState(false);
  const [promotedTodos, setPromotedTodos] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handlePromoteToTil = async () => {
    if (!synthesis) return;
    try {
      playSound.click();
      const res = await fetch("/api/til", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${synthesis.zineTitle} (Reading Synthesis)`,
          content: synthesis.markdownZine,
          source: `Book: ${book.title} by ${book.author}`,
          tags: ["reading", "synthesis", "book-notes"],
        }),
      });
      if (res.ok) {
        setPromotedTil(true);
        playSound.fileIt();
      }
    } catch {
      // ignore
    }
  };

  const handleAddTodos = async () => {
    if (!synthesis || synthesis.actionBlueprint.length === 0) return;
    try {
      playSound.click();
      for (const item of synthesis.actionBlueprint) {
        await fetch("/api/todos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: `[${item.type}] ${item.title}`,
            notes: `${item.description} (From reading "${book.title}")`,
            recurrenceRule: item.frequency || null,
          }),
        });
      }
      setPromotedTodos(true);
      playSound.fileIt();
    } catch {
      // ignore
    }
  };

  const handleCopyMarkdown = () => {
    if (!synthesis) return;
    navigator.clipboard.writeText(synthesis.markdownZine);
    setCopied(true);
    playSound.click();
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="mg-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mg-modal mg-modal--wide" role="dialog" aria-modal="true" aria-label="Reading Synthesis Zine">
        <div className="mg-modal-head">
          <div className="mg-modal-title-group">
            <h2 className="mg-modal-title">{book.title}</h2>
            <span className="mg-modal-subtitle">Reading Synthesis &amp; Action Zine</span>
          </div>

          <div className="mg-field-group">
            <button
              type="button"
              className="mg-btn mg-btn--sm mg-btn--rev"
              onClick={() => {
                playSound.click();
                onRefresh();
              }}
            >
              <RefreshCw size={12} strokeWidth={2.2} aria-hidden="true" />
              Re-Synthesize
            </button>
            <button
              type="button"
              className="mg-btn mg-btn--sm mg-btn--rev-primary"
              onClick={onClose}
              aria-label="Close synthesis modal"
            >
              <X size={14} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        <div className="mg-modal-tabs">
          <button
            type="button"
            className={`mg-modal-tab ${activeTab === "zine" ? "is-active" : ""}`}
            onClick={() => setActiveTab("zine")}
          >
            <BookOpen size={12} strokeWidth={2.2} aria-hidden="true" />
            Zine Essay
          </button>
          <button
            type="button"
            className={`mg-modal-tab ${activeTab === "blueprint" ? "is-active" : ""}`}
            onClick={() => setActiveTab("blueprint")}
          >
            <Zap size={12} strokeWidth={2.2} aria-hidden="true" />
            Action Blueprint ({synthesis?.actionBlueprint.length || 0})
          </button>
          <button
            type="button"
            className={`mg-modal-tab ${activeTab === "markdown" ? "is-active" : ""}`}
            onClick={() => setActiveTab("markdown")}
          >
            <FileText size={12} strokeWidth={2.2} aria-hidden="true" />
            Raw Markdown
          </button>
        </div>

        <div className="mg-modal-body">
          {loading ? (
            <div className="mg-empty-box" style={{ margin: 0 }}>
              <Loader2 size={20} className="mg-spin" aria-hidden="true" />
              <h3 className="mg-empty-title" style={{ fontSize: "19px" }}>
                Synthesizing Marginalia
              </h3>
              <p className="mg-empty-copy">
                Distilling quotes, reflections, counter-arguments, and action steps into an editorial zine.
              </p>
            </div>
          ) : !synthesis ? (
            <div className="mg-empty-box" style={{ margin: 0 }}>
              <p className="mg-empty-copy">No synthesis generated yet.</p>
            </div>
          ) : activeTab === "zine" ? (
            <>
              <div>
                <h2 className="mg-studio-title" style={{ fontSize: "26px" }}>
                  {synthesis.zineTitle}
                </h2>
                <div className="mg-studio-author">{synthesis.subtitle}</div>
              </div>

              <section className="mg-panel">
                <span className="mg-label" style={{ marginBottom: 0 }}>
                  Core Thesis Reframe
                </span>
                <p className="mg-note-body" style={{ margin: 0 }}>
                  {synthesis.thesisReframe}
                </p>
              </section>

              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <span className="mg-label" style={{ marginBottom: 0 }}>
                  Conceptual Breakthroughs
                </span>
                {synthesis.keyTakeaways.map((takeaway, idx) => (
                  <div key={idx} className="mg-panel mg-panel--paper">
                    <div style={{ fontFamily: "var(--display)", fontSize: "16px", fontWeight: 800 }}>
                      {idx + 1}. {takeaway.concept}
                    </div>
                    <p className="mg-note-body" style={{ margin: 0 }}>
                      {takeaway.synthesis}
                    </p>
                    {takeaway.anchorQuote && (
                      <blockquote className="mg-quote-block" style={{ fontSize: "14.5px" }}>
                        &ldquo;{takeaway.anchorQuote}&rdquo;
                      </blockquote>
                    )}
                  </div>
                ))}
              </div>

              <section className="mg-panel">
                <span className="mg-label" style={{ marginBottom: 0 }}>
                  Evolution of Thought Across Chapters
                </span>
                <p className="mg-note-body" style={{ margin: 0 }}>
                  {synthesis.evolutionOfThought}
                </p>
              </section>
            </>
          ) : activeTab === "blueprint" ? (
            <>
              <div>
                <h2 className="mg-studio-title" style={{ fontSize: "22px" }}>
                  30-Day Implementation Blueprint
                </h2>
                <div className="mg-subribbon-meta">
                  Actionable playbooks, recurring rituals, and immediate todos from your notes.
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {synthesis.actionBlueprint.map((item, idx) => (
                  <div key={idx} className="mg-panel mg-panel--paper">
                    <div className="mg-field-group" style={{ alignItems: "flex-start" }}>
                      <span
                        className={`mg-cat-pill ${
                          item.type === "HABIT"
                            ? "mg-cat-pill--tactic"
                            : item.type === "PLAYBOOK"
                            ? "mg-cat-pill--historical"
                            : ""
                        }`}
                      >
                        {item.type}
                      </span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: "15px" }}>{item.title}</div>
                        <div className="mg-note-body" style={{ marginTop: "4px" }}>
                          {item.description}
                        </div>
                        {item.frequency && (
                          <div className="mg-subribbon-meta" style={{ marginTop: "6px" }}>
                            <Repeat size={11} strokeWidth={2.2} style={{ verticalAlign: "-1px", marginRight: "4px" }} aria-hidden="true" />
                            Frequency: {item.frequency}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <pre className="mg-code-pre" style={{ background: "var(--cream)", color: "var(--ink)" }}>
              {synthesis.markdownZine}
            </pre>
          )}
        </div>

        {synthesis && (
          <div className="mg-modal-foot">
            <button type="button" className="mg-btn mg-btn--sm" onClick={handleCopyMarkdown}>
              {copied ? (
                <Check size={12} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <Copy size={12} strokeWidth={2.2} aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy Markdown"}
            </button>

            <div className="mg-field-group">
              <button
                type="button"
                className={`mg-btn mg-btn--sm ${promotedTil ? "mg-btn--mint" : "mg-btn--primary"}`}
                onClick={handlePromoteToTil}
                disabled={promotedTil}
              >
                {promotedTil ? (
                  <Check size={12} strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <Sparkles size={12} strokeWidth={2.2} aria-hidden="true" />
                )}
                {promotedTil ? "Saved to TIL Codex" : "Promote to TIL Codex"}
              </button>

              <button
                type="button"
                className={`mg-btn mg-btn--sm ${promotedTodos ? "mg-btn--mint" : ""}`}
                onClick={handleAddTodos}
                disabled={promotedTodos || synthesis.actionBlueprint.length === 0}
              >
                {promotedTodos ? (
                  <Check size={12} strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <Zap size={12} strokeWidth={2.2} aria-hidden="true" />
                )}
                {promotedTodos ? "Actions Added to Todos" : "Add All Actions to Todos"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
