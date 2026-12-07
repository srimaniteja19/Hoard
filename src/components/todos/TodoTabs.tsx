"use client";

import React from "react";
import { playSound } from "@/lib/sound";

interface TodoTabsProps {
  activeTab: "today" | "book" | "counter";
  onTabChange: (tab: "today" | "book" | "counter") => void;
  todayCount: number;
  bookCount: number;
  inFlightCount?: number;
  ritualCount?: number;
}

export const TodoTabs: React.FC<TodoTabsProps> = ({
  activeTab,
  onTabChange,
  todayCount,
  bookCount,
}) => {
  return (
    <nav className="td-tabs" aria-label="Todos sections">
      <button
        type="button"
        className={`td-tab ${activeTab === "today" ? "is-active" : ""}`}
        aria-pressed={activeTab === "today"}
        onClick={() => {
          playSound.click();
          onTabChange("today");
        }}
      >
        <span>Today</span>
        <span className="td-tab-count tabular-nums">{todayCount}</span>
      </button>

      <button
        type="button"
        className={`td-tab ${activeTab === "book" ? "is-active" : ""}`}
        aria-pressed={activeTab === "book"}
        onClick={() => {
          playSound.click();
          onTabChange("book");
        }}
      >
        <span>Playbooks</span>
        <span className="td-tab-count tabular-nums">{bookCount}</span>
      </button>

      <button
        type="button"
        className={`td-tab ${activeTab === "counter" ? "is-active" : ""}`}
        aria-pressed={activeTab === "counter"}
        onClick={() => {
          playSound.click();
          onTabChange("counter");
        }}
      >
        <span>30d Counter</span>
      </button>
    </nav>
  );
};
