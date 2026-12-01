"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  CalendarCheck2,
  Compass,
  Dumbbell,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { useStrong } from "./StrongProvider";
import {
  computeCurrentWeek,
  dayOfWeekMondayFirst,
  parseIsoDate,
  STRONG_BADGES,
} from "@/lib/strong/analytics";
import { WEEKLY_PLAN } from "@/lib/strong/data";

interface SubRouteItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  match: (path: string) => boolean;
  badge?: string;
}

export function StrongShellChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/strong";
  const { store, stats, todayIso, syncState, toast, dismissToast, undoDelete } =
    useStrong();

  const weekNo = computeCurrentWeek(store.start, todayIso);
  const todayDow = dayOfWeekMondayFirst(parseIsoDate(todayIso));
  const todayPlan = WEEKLY_PLAN[todayDow] || "A";
  const defaultPlayHref =
    todayPlan === "A" || todayPlan === "B"
      ? `/strong/session?mode=${todayPlan}`
      : "/strong/session?mode=circuit";

  const unlockedCount = STRONG_BADGES.filter((b) => b.check(stats)).length;

  const navItems: SubRouteItem[] = [
    {
      href: "/strong",
      label: "Overview",
      icon: <Compass size={15} strokeWidth={2} />,
      match: (p) => p === "/strong",
    },
    {
      href: "/strong/workouts",
      label: "Workouts",
      icon: <Dumbbell size={15} strokeWidth={2} />,
      match: (p) => p.startsWith("/strong/workouts"),
      badge: "A · B",
    },
    {
      href: "/strong/exercises",
      label: "Exercises",
      icon: <BookOpen size={15} strokeWidth={2} />,
      match: (p) => p.startsWith("/strong/exercises"),
      badge: "47",
    },
    {
      href: "/strong/bonus",
      label: "Bonus Lab",
      icon: <Sparkles size={15} strokeWidth={2} />,
      match: (p) => p.startsWith("/strong/bonus"),
      badge: store.saved.length > 0 ? `${store.saved.length} saved` : "30",
    },
    {
      href: "/strong/log",
      label: "Logbook",
      icon: <CalendarCheck2 size={15} strokeWidth={2} />,
      match: (p) => p.startsWith("/strong/log"),
      badge: `${stats.strengthLogs.length}/32`,
    },
    {
      href: "/strong/guide",
      label: "Field Guide",
      icon: <Activity size={15} strokeWidth={2} />,
      match: (p) => p.startsWith("/strong/guide"),
    },
  ];

  const isSessionActive = pathname.startsWith("/strong/session");

  return (
    <div className="strong-root page-scroll">
      <div className="strong-subnav-bar">
        <div className="strong-subnav-inner">
          <nav className="strong-subnav-links" aria-label="Strong sections">
            {navItems.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`strong-subnav-link ${active ? "is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span className="strong-subnav-pill">{item.badge}</span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="strong-subnav-meta">
            <span className="strong-week-pill" title="Current week and unlocked badges">
              <Flame size={13} strokeWidth={2} />
              <span>
                Wk {weekNo}/8 · {unlockedCount} badges
              </span>
            </span>
            <span
              className={`strong-sync-dot is-${syncState}`}
              title={
                syncState === "synced"
                  ? "Synced to Hoard Postgres & local browser"
                  : syncState === "syncing"
                    ? "Syncing changes..."
                    : "Saved locally in this browser"
              }
            >
              <span className="dot" aria-hidden="true" />
              <span>
                {syncState === "synced"
                  ? "Synced"
                  : syncState === "syncing"
                    ? "Syncing"
                    : "Local"}
              </span>
            </span>
            <Link
              href={isSessionActive ? "/strong/session" : defaultPlayHref}
              className={`strong-launch-cta ${isSessionActive ? "is-live" : ""}`}
            >
              <Play size={14} strokeWidth={2.2} />
              <span>{isSessionActive ? "Live Studio" : `Start ${todayPlan === "A" || todayPlan === "B" ? `Workout ${todayPlan}` : "Circuit"}`}</span>
            </Link>
          </div>
        </div>
      </div>

      <main className="strong-main">{children}</main>

      {toast ? (
        <div className="strong-toast" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.canUndo ? (
            <button type="button" className="strong-toast-undo" onClick={undoDelete}>
              <RotateCcw size={13} strokeWidth={2} />
              <span>Undo</span>
            </button>
          ) : null}
          <button
            type="button"
            className="strong-toast-close"
            onClick={dismissToast}
            aria-label="Dismiss notification"
          >
            <X size={14} strokeWidth={2} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
