"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Brain,
  Check,
  Clock,
  Code2,
  Compass,
  Copy,
  GitBranch,
  Scale,
} from "lucide-react";
import { VisualArtifact } from "@/lib/marginalia/types";
import { playSound } from "@/lib/sound";

interface VisualArtifactViewerProps {
  artifact: VisualArtifact;
  compact?: boolean;
}

let mermaidInstance: any = null;

export const VisualArtifactViewer: React.FC<VisualArtifactViewerProps> = ({ artifact }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    let active = true;

    async function renderMermaid() {
      if (!artifact.mermaidCode) return;
      try {
        if (!mermaidInstance) {
          const mermaidModule = await import("mermaid");
          mermaidInstance = mermaidModule.default;
          const styles =
            typeof window !== "undefined" ? getComputedStyle(document.documentElement) : null;
          const paper = styles?.getPropertyValue("--paper").trim() || "#FAF6EE";
          const cream = styles?.getPropertyValue("--cream").trim() || "#F3EDE2";
          const ink = styles?.getPropertyValue("--ink").trim() || "#181512";
          const yel = styles?.getPropertyValue("--yel").trim() || "#F4B942";

          mermaidInstance.initialize({
            startOnLoad: false,
            theme: "base",
            themeVariables: {
              fontFamily: "Space Mono, ui-monospace, monospace",
              primaryColor: cream,
              primaryTextColor: ink,
              primaryBorderColor: ink,
              lineColor: ink,
              secondaryColor: paper,
              tertiaryColor: yel,
              nodeBorder: ink,
              clusterBkg: cream,
              clusterBorder: ink,
            },
            securityLevel: "loose",
          });
        }

        const id = `mermaid-${Math.random().toString(36).substring(2, 9)}`;
        const { svg } = await mermaidInstance.render(id, artifact.mermaidCode.trim());
        if (active) {
          setSvgContent(svg);
          setRenderError(null);
        }
      } catch (err: any) {
        if (active) {
          setRenderError(err?.message || "Diagram syntax render error");
        }
      }
    }

    if (
      artifact.type !== "COMPARISON" &&
      artifact.type !== "METRIC_GRID" &&
      artifact.mermaidCode
    ) {
      renderMermaid();
    }

    return () => {
      active = false;
    };
  }, [artifact]);

  const handleCopyCode = () => {
    if (!artifact.mermaidCode) return;
    navigator.clipboard.writeText(artifact.mermaidCode);
    playSound.click();
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const renderTypeBadge = () => {
    if (artifact.type === "METRIC_GRID")
      return (
        <>
          <BarChart3 size={11} strokeWidth={2.2} aria-hidden="true" />
          Infographic Data
        </>
      );
    if (artifact.type === "COMPARISON")
      return (
        <>
          <Scale size={11} strokeWidth={2.2} aria-hidden="true" />
          Comparison Matrix
        </>
      );
    if (artifact.type === "TIMELINE")
      return (
        <>
          <Clock size={11} strokeWidth={2.2} aria-hidden="true" />
          Timeline
        </>
      );
    if (artifact.type === "MINDMAP")
      return (
        <>
          <Brain size={11} strokeWidth={2.2} aria-hidden="true" />
          Conceptual Mindmap
        </>
      );
    if (artifact.type === "QUADRANT")
      return (
        <>
          <Compass size={11} strokeWidth={2.2} aria-hidden="true" />
          2x2 Quadrant Model
        </>
      );
    return (
      <>
        <GitBranch size={11} strokeWidth={2.2} aria-hidden="true" />
        System Diagram
      </>
    );
  };

  return (
    <div className="mg-artifact">
      <div className="mg-artifact-head">
        <div className="mg-field-group">
          <span className="mg-cat-pill">{renderTypeBadge()}</span>
          <span style={{ fontFamily: "var(--display)", fontSize: "14px", fontWeight: 800 }}>
            {artifact.title}
          </span>
        </div>

        {artifact.mermaidCode && (
          <div className="mg-field-group">
            <button
              type="button"
              className={`mg-btn mg-btn--sm ${showCode ? "mg-btn--primary" : ""}`}
              onClick={() => setShowCode(!showCode)}
            >
              <Code2 size={11} strokeWidth={2.2} aria-hidden="true" />
              {showCode ? "Hide Code" : "View Code"}
            </button>
            <button
              type="button"
              className={`mg-btn mg-btn--sm ${copiedCode ? "mg-btn--mint" : ""}`}
              onClick={handleCopyCode}
            >
              {copiedCode ? (
                <Check size={11} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <Copy size={11} strokeWidth={2.2} aria-hidden="true" />
              )}
              {copiedCode ? "Copied" : "Copy"}
            </button>
          </div>
        )}
      </div>

      <div className="mg-artifact-body">
        {artifact.type === "METRIC_GRID" && artifact.metrics && (
          <div className="mg-artifact-metrics">
            {artifact.metrics.map((m, idx) => (
              <div key={idx} className="mg-artifact-metric">
                <div className="mg-label" style={{ marginBottom: 0 }}>
                  {m.label}
                </div>
                <div
                  className="tabular-nums"
                  style={{ fontFamily: "var(--display)", fontSize: "24px", fontWeight: 800, lineHeight: 1.1 }}
                >
                  {m.value}
                </div>
                <div className="mg-note-body" style={{ fontSize: "12.5px" }}>
                  {m.subtext}
                </div>
              </div>
            ))}
          </div>
        )}

        {artifact.type === "COMPARISON" && artifact.comparison && (
          <div style={{ overflowX: "auto" }}>
            <table className="mg-comp-table">
              <thead>
                <tr style={{ background: "var(--cream)" }}>
                  <th style={{ width: "25%", fontFamily: "var(--mono)", fontSize: "10px" }}>
                    Dimension
                  </th>
                  <th className="mg-comp-left">{artifact.comparison.leftHeader}</th>
                  <th className="mg-comp-right">{artifact.comparison.rightHeader}</th>
                </tr>
              </thead>
              <tbody>
                {artifact.comparison.rows.map((r, rIdx) => (
                  <tr key={rIdx}>
                    <td style={{ fontFamily: "var(--mono)", fontSize: "10.5px", fontWeight: 700 }}>
                      {r.dimension}
                    </td>
                    <td>{r.left}</td>
                    <td style={{ fontWeight: 600 }}>{r.right}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {artifact.mermaidCode && (
          <div>
            {showCode && <pre className="mg-code-pre">{artifact.mermaidCode}</pre>}

            {renderError ? (
              <div className="mg-cat-pill mg-cat-pill--provocation">
                Error rendering diagram: {renderError}
              </div>
            ) : svgContent ? (
              <div
                ref={containerRef}
                dangerouslySetInnerHTML={{ __html: svgContent }}
                style={{
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  overflowX: "auto",
                  padding: "8px 0",
                }}
              />
            ) : (
              <div className="mg-subribbon-meta" style={{ textAlign: "center", padding: "14px" }}>
                Rendering diagram...
              </div>
            )}
          </div>
        )}

        {artifact.caption && (
          <div
            style={{
              fontFamily: "var(--serif)",
              fontStyle: "italic",
              fontSize: "12.5px",
              color: "var(--mg-ink-muted)",
              marginTop: "8px",
              textAlign: "center",
            }}
          >
            {artifact.caption}
          </div>
        )}
      </div>
    </div>
  );
};
