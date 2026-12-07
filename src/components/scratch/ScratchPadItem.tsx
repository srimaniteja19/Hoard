"use client";

import React, { useRef, useState } from "react";
import { Check, Copy, GitMerge, ImagePlus, Loader2, Pin, Trash2 } from "lucide-react";
import type { ScrapEntities, ScrapRow } from "@/db/schema";
import { extractTagsFromText, isHexColorTag } from "@/lib/scratch/parse";
import { uploadScrapImage } from "@/lib/scratch/image";
import { formatRelativeScrapAge } from "@/lib/scratch/shelfHealth";
import { ScratchMarkdown } from "./ScratchMarkdown";
import { playSound } from "@/lib/sound";

interface ScratchPadItemProps {
  scrap: ScrapRow;
  variant: "pinned" | "row";
  onSaveEdit: (id: string, patch: { content: string; notes: string }) => Promise<boolean>;
  onTogglePin: (id: string) => void;
  onPromoteTil: (id: string) => void;
  onPromoteTodo: (id: string) => void;
  onWeld: (id: string) => void;
  onBury: (id: string) => void;
  onTagClick: (tag: string) => void;
}

export const ScratchPadItem: React.FC<ScratchPadItemProps> = ({
  scrap,
  variant,
  onSaveEdit,
  onTogglePin,
  onPromoteTil,
  onPromoteTodo,
  onWeld,
  onBury,
  onTagClick,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [draftContent, setDraftContent] = useState(scrap.content);
  const [draftNotes, setDraftNotes] = useState(scrap.notes || "");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const ent = (scrap.entities || {}) as ScrapEntities;
  const isPinned = Boolean(ent.isPinned);
  const ageLabel = formatRelativeScrapAge(scrap.createdAt);

  const allTags = Array.from(
    new Set([
      ...(scrap.tags || []).map((t) => t.toLowerCase()).filter((t) => !isHexColorTag(t)),
      ...extractTagsFromText(`${scrap.content} ${scrap.notes || ""}`).map((t) =>
        t.replace(/^#/, "").toLowerCase(),
      ),
    ]),
  ).slice(0, 4);

  const handleToggleDrawer = () => {
    if (!expanded) {
      setDraftContent(scrap.content);
      setDraftNotes(scrap.notes || "");
    }
    setExpanded((v) => !v);
  };

  const handleSave = async () => {
    if (saving || !draftContent.trim()) return;
    setSaving(true);
    const ok = await onSaveEdit(scrap.id, {
      content: draftContent.trim(),
      notes: draftNotes,
    });
    setSaving(false);
    if (ok) setExpanded(false);
  };

  const handleCopy = () => {
    const text = scrap.notes ? `${scrap.content}\n\n${scrap.notes}` : scrap.content;
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const handleAttachImg = async (file: File) => {
    setUploadingImg(true);
    try {
      const asset = await uploadScrapImage(file);
      setDraftNotes((prev) => (prev.trim() ? `${prev.trim()}\n\n${asset.markdown}` : asset.markdown));
    } catch (err) {
      console.error("[ScratchPadItem] attach image failed", err);
    } finally {
      setUploadingImg(false);
    }
  };

  const notesFirstLine = (scrap.notes || "").trim().split("\n")[0] || "";
  const isPromotedTil = scrap.promotedTo === "til";
  const isPromotedTodo = scrap.promotedTo === "todo";

  return (
    <article
      id={`scrap-${scrap.id}`}
      className={variant === "pinned" ? "sc-pinned-cell" : "sc-row"}
    >
      {/* Meta header */}
      <div className="sc-item-head">
        <div className="sc-item-meta">
          <span className="sc-kind-plate" data-kind={scrap.kind}>
            {scrap.kind}
          </span>
          <span className="sc-age">{ageLabel}</span>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className="sc-tag-chip"
              onClick={() => onTagClick(`#${tag}`)}
            >
              #{tag}
            </button>
          ))}
        </div>

        {/* Action controls */}
        <div className="sc-item-acts">
          <button
            type="button"
            className={`sc-act-btn${isPinned ? " is-pinned" : ""}`}
            onClick={() => {
              playSound.pin(!isPinned);
              onTogglePin(scrap.id);
            }}
            title={isPinned ? "Unpin" : "Pin to Active Strip"}
          >
            <Pin size={10} aria-hidden="true" />
            <span>{isPinned ? "Pinned" : "Pin"}</span>
          </button>

          <button
            type="button"
            className={`sc-act-btn${isPromotedTil ? " is-done" : ""}`}
            onClick={() => {
              playSound.promote();
              onPromoteTil(scrap.id);
            }}
          >
            {isPromotedTil ? "TIL ✓" : "→ TIL"}
          </button>

          <button
            type="button"
            className={`sc-act-btn${isPromotedTodo ? " is-done" : ""}`}
            onClick={() => {
              playSound.promote();
              onPromoteTodo(scrap.id);
            }}
          >
            {isPromotedTodo ? "Todo ✓" : "→ Todo"}
          </button>

          <button
            type="button"
            className={`sc-act-btn${expanded ? " is-active" : ""}`}
            onClick={handleToggleDrawer}
          >
            {expanded ? "Close" : scrap.notes?.trim() ? "Notes *" : "Edit"}
          </button>

          <button
            type="button"
            className="sc-act-btn"
            title="Weld with another scrap"
            onClick={() => onWeld(scrap.id)}
          >
            <GitMerge size={10} aria-hidden="true" />
            <span>Weld</span>
          </button>

          <button
            type="button"
            className="sc-act-btn sc-act-btn--danger"
            title="Compost (bury scrap)"
            aria-label="Compost scrap"
            onClick={() => {
              playSound.bury();
              onBury(scrap.id);
            }}
          >
            <Trash2 size={10} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="sc-item-body">
        {scrap.kind === "INK" && ent.inkSvg && (
          <div
            className="sc-ink-preview"
            dangerouslySetInnerHTML={{ __html: ent.inkSvg }}
          />
        )}
        <ScratchMarkdown content={scrap.content} className="md sc-md" />
        {!expanded && notesFirstLine && (
          <div className="sc-notes-hint">↳ {notesFirstLine}</div>
        )}
      </div>

      {/* Inline Broadsheet Edit Drawer (zero modal bounce) */}
      {expanded && (
        <div className="sc-drawer">
          <div className="sc-drawer-field">
            <label className="sc-drawer-lbl">SCRAP</label>
            <textarea
              rows={3}
              className="sc-drawer-textarea"
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
            />
          </div>
          <div className="sc-drawer-field">
            <label className="sc-drawer-lbl">ATTACHED NOTES (MARKDOWN)</label>
            <textarea
              rows={3}
              className="sc-drawer-textarea"
              value={draftNotes}
              placeholder="Expand this thought, paste code, or draft TIL notes…"
              onChange={(e) => setDraftNotes(e.target.value)}
            />
          </div>
          <div className="sc-drawer-foot">
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button type="button" className="sc-btn-mini" onClick={handleCopy}>
                {copied ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleAttachImg(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                className="sc-btn-mini"
                disabled={uploadingImg}
                onClick={() => fileRef.current?.click()}
              >
                {uploadingImg ? (
                  <Loader2 size={11} className="sc-spin" aria-hidden="true" />
                ) : (
                  <ImagePlus size={11} aria-hidden="true" />
                )}
                <span>Attach image</span>
              </button>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="sc-btn-mini"
                onClick={() => setExpanded(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="sc-btn-mini sc-btn-mini--primary"
                disabled={saving || !draftContent.trim()}
                onClick={() => void handleSave()}
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
};
