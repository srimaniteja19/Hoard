"use client";

import React from "react";
import { Columns2, FileText, GitCompare, PanelLeft, PanelLeftClose, X } from "lucide-react";
import type { ThemeTokens } from "@/lib/notebooks/theme";
import type { HonestyState, ResolvedWorkbenchTab, SplitPaneMode } from "@/lib/notebooks/workbench";
import { isSameId } from "@/lib/notebooks/storage";

interface WorkbenchTabBarProps {
  tabs: ResolvedWorkbenchTab[];
  activeLessonId: string;
  activeCourseId: string;
  sidebarCollapsed: boolean;
  isMobile: boolean;
  splitOpen: boolean;
  splitMode: SplitPaneMode;
  tokens: ThemeTokens;
  onToggleSidebar: () => void;
  onSelectTab: (tab: ResolvedWorkbenchTab) => void;
  onCloseTab: (lessonId: string) => void;
  onToggleSplit: () => void;
  onChangeSplitMode: (mode: SplitPaneMode) => void;
}

function honestySquareColor(state: HonestyState, isDark: boolean): string {
  if (state === "written") return isDark ? "#53B692" : "#3A9A78";
  if (state === "unwritten") return isDark ? "#E06B60" : "#D1493E";
  return isDark ? "rgba(255,255,255,0.22)" : "rgba(29,27,24,0.22)";
}

/**
 * Printed-broadsheet multi-lesson tab strip + Split Reference Pane controls
 * rendered inside the opened notebook workspace.
 */
export const WorkbenchTabBar: React.FC<WorkbenchTabBarProps> = ({
  tabs,
  activeLessonId,
  activeCourseId,
  sidebarCollapsed,
  isMobile,
  splitOpen,
  splitMode,
  tokens,
  onToggleSidebar,
  onSelectTab,
  onCloseTab,
  onToggleSplit,
  onChangeSplitMode,
}) => {
  const showSidebarOpenIcon = isMobile || sidebarCollapsed;

  return (
    <div
      className="nb-wb-tabbar no-print"
      role="region"
      aria-label="Notebook workbench tabs and split view controls"
      style={{
        background: tokens.sidebarBg,
        color: tokens.textPrimary,
        borderBottom: `1px solid ${tokens.borderPrimary}`,
      }}
    >
      {/* Syllabus Drawer Toggle */}
      <button
        type="button"
        className="nb-wb-btn nb-touch-target"
        onClick={onToggleSidebar}
        title={isMobile ? "Open syllabus drawer" : sidebarCollapsed ? "Show syllabus outline" : "Collapse syllabus outline"}
        aria-label={isMobile ? "Open syllabus drawer" : sidebarCollapsed ? "Show syllabus outline" : "Collapse syllabus outline"}
        style={{
          borderRight: `1px solid ${tokens.borderSubtle}`,
          background: "transparent",
          color: tokens.textPrimary,
          padding: "0 12px",
          height: "100%",
          gap: "6px",
        }}
      >
        {showSidebarOpenIcon ? <PanelLeft size={13} /> : <PanelLeftClose size={13} />}
        <span className="nb-text-hide-mobile">{showSidebarOpenIcon ? "SYLLABUS" : "HIDE"}</span>
      </button>

      {/* Scrollable Multi-Lesson Tab Strip */}
      <div className="nb-wb-tabtrack" role="tablist" aria-label="Open notebook lessons">
        {tabs.map((tab) => {
          const isActive = isSameId(tab.lesson.id, activeLessonId);
          const isOtherCourse = !isSameId(tab.course.id, activeCourseId);
          const statusColor = honestySquareColor(tab.honestyState, tokens.isDark);
          const stateLabel =
            tab.honestyState === "written"
              ? `${tab.wordCount} words written`
              : tab.honestyState === "unwritten"
              ? "Watched · unwritten"
              : "Not started";

          return (
            <div
              key={`${tab.course.id}::${tab.lesson.id}`}
              className="nb-wb-tab"
              data-active={isActive ? "true" : "false"}
              role="tab"
              aria-selected={isActive}
              title={`${tab.course.title} · ${tab.lesson.title} (${stateLabel})`}
              onAuxClick={(e) => {
                if (e.button === 1 && tabs.length > 1) {
                  e.preventDefault();
                  onCloseTab(tab.lesson.id);
                }
              }}
              style={{
                background: isActive ? tokens.cardBg : "transparent",
                color: isActive ? tokens.textPrimary : tokens.textSecondary,
                borderRight: `1px solid ${tokens.borderSubtle}`,
                borderBottom: isActive ? `2px solid ${tokens.borderPrimary}` : "2px solid transparent",
              }}
            >
              <button
                type="button"
                className="nb-wb-tab-select"
                onClick={() => onSelectTab(tab)}
                style={{
                  color: "inherit",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: "6px",
                    height: "6px",
                    flexShrink: 0,
                    background: statusColor,
                    display: "inline-block",
                  }}
                />
                {isOtherCourse && (
                  <span
                    className="nb-wb-tab-course"
                    style={{
                      borderColor: tokens.borderSubtle,
                      color: tokens.textMuted,
                    }}
                  >
                    {tab.course.init || tab.course.title.slice(0, 4).toUpperCase()}
                  </span>
                )}
                <span className="nb-wb-tab-title">{tab.lesson.title}</span>
              </button>

              {tabs.length > 1 && (
                <button
                  type="button"
                  className="nb-wb-tab-close"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.lesson.id);
                  }}
                  aria-label={`Close ${tab.lesson.title} tab`}
                  title="Close tab"
                  style={{ color: tokens.textMuted }}
                >
                  <X size={11} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Right Split-Pane Mode Controls */}
      <div
        className="nb-wb-split-controls"
        style={{
          borderLeft: `1px solid ${tokens.borderSubtle}`,
        }}
      >
        {splitOpen && (
          <div
            className="nb-wb-seg"
            role="group"
            aria-label="Split reference source"
            style={{
              border: `1px solid ${tokens.borderPrimary}`,
              background: tokens.cardBg,
            }}
          >
            <button
              type="button"
              onClick={() => onChangeSplitMode("transcript")}
              className="nb-wb-seg-btn"
              aria-pressed={splitMode === "transcript"}
              style={{
                background: splitMode === "transcript" ? tokens.textPrimary : "transparent",
                color: splitMode === "transcript" ? tokens.cardBg : tokens.textSecondary,
                borderRight: `1px solid ${tokens.borderSubtle}`,
              }}
              title="View lecture transcript alongside notes"
            >
              <FileText size={11} />
              <span className="nb-text-hide-mobile">TRANSCRIPT</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeSplitMode("lesson")}
              className="nb-wb-seg-btn"
              aria-pressed={splitMode === "lesson"}
              style={{
                background: splitMode === "lesson" ? tokens.textPrimary : "transparent",
                color: splitMode === "lesson" ? tokens.cardBg : tokens.textSecondary,
              }}
              title="Compare another lesson alongside notes"
            >
              <GitCompare size={11} />
              <span className="nb-text-hide-mobile">LESSON</span>
            </button>
          </div>
        )}

        <button
          type="button"
          className="nb-wb-split-toggle nb-touch-target"
          onClick={onToggleSplit}
          aria-pressed={splitOpen}
          title="Toggle Split Reference Pane (⌘\)"
          style={{
            border: `1px solid ${tokens.borderPrimary}`,
            background: splitOpen ? tokens.textPrimary : tokens.cardBg,
            color: splitOpen ? tokens.cardBg : tokens.textPrimary,
          }}
        >
          <Columns2 size={12} />
          <span>{splitOpen ? "SPLIT · ON" : "SPLIT"}</span>
        </button>
      </div>
    </div>
  );
};
