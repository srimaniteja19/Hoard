import { Block, computeWordCount } from "./blocks";
import { SeedCourse, SeedCourseLesson, SeedCourseModule } from "./seedData";
import { isSameId } from "./storage";

export type SplitPaneMode = "transcript" | "lesson";

export interface WorkbenchTab {
  courseId: string;
  lessonId: string;
}

export type HonestyState = "written" | "unwritten" | "empty";

export interface ResolvedWorkbenchTab {
  course: SeedCourse;
  module: SeedCourseModule;
  lesson: SeedCourseLesson;
  courseIdx: number;
  modIdx: number;
  lesIdx: number;
  wordCount: number;
  honestyState: HonestyState;
}

/**
 * Adds a lesson tab to the workbench tab bar without duplicates.
 * Evicts the oldest tab other than the newly opened one when exceeding maxTabs.
 */
export function openWorkbenchTab(
  tabs: WorkbenchTab[],
  courseId: string,
  lessonId: string,
  maxTabs = 8
): WorkbenchTab[] {
  if (!courseId || !lessonId) return tabs;
  const limit = Math.max(1, maxTabs);
  const existingIdx = tabs.findIndex(
    (t) => isSameId(t.courseId, courseId) && isSameId(t.lessonId, lessonId)
  );
  if (existingIdx !== -1) {
    return tabs;
  }

  const next = [...tabs, { courseId, lessonId }];
  if (next.length <= limit) return next;
  return next.slice(next.length - limit);
}

/**
 * Removes a tab from the workbench strip and selects an adjacent fallback if
 * the closed tab was currently active.
 */
export function closeWorkbenchTab(
  tabs: WorkbenchTab[],
  lessonId: string,
  activeLessonId: string
): { tabs: WorkbenchTab[]; nextActive: WorkbenchTab | null } {
  const removeIdx = tabs.findIndex((t) => isSameId(t.lessonId, lessonId));
  if (removeIdx === -1) {
    return { tabs, nextActive: null };
  }

  const nextTabs = tabs.filter((_, idx) => idx !== removeIdx);
  if (nextTabs.length === 0) {
    return { tabs: [], nextActive: null };
  }

  if (!isSameId(lessonId, activeLessonId)) {
    const active = nextTabs.find((t) => isSameId(t.lessonId, activeLessonId)) ?? null;
    return { tabs: nextTabs, nextActive: active };
  }

  // Prefer left neighbor when closing the active tab; otherwise fall back to right neighbor.
  const neighborIdx = Math.max(0, removeIdx - 1);
  return {
    tabs: nextTabs,
    nextActive: nextTabs[neighborIdx] ?? null,
  };
}

/**
 * Resolves a stored WorkbenchTab reference against live courses state and derives its honesty state.
 */
export function resolveWorkbenchTab(
  courses: SeedCourse[],
  tab: WorkbenchTab
): ResolvedWorkbenchTab | null {
  for (let courseIdx = 0; courseIdx < courses.length; courseIdx++) {
    const course = courses[courseIdx];
    if (!isSameId(course.id, tab.courseId)) continue;
    for (let modIdx = 0; modIdx < course.modules.length; modIdx++) {
      const mod = course.modules[modIdx];
      for (let lesIdx = 0; lesIdx < mod.lessons.length; lesIdx++) {
        const lesson = mod.lessons[lesIdx];
        if (!isSameId(lesson.id, tab.lessonId)) continue;
        const wordCount = computeWordCount(lesson.blocks || []);
        const honestyState: HonestyState =
          wordCount > 0 ? "written" : lesson.watched ? "unwritten" : "empty";
        return {
          course,
          module: mod,
          lesson,
          courseIdx,
          modIdx,
          lesIdx,
          wordCount,
          honestyState,
        };
      }
    }
  }
  return null;
}

/**
 * Picks the best default comparison lesson for Split Pane "Compare Lesson" mode.
 * Prefers a written sister lesson in the same course, then any sister lesson in the same course,
 * then any written lesson across other courses.
 */
export function pickDefaultSplitLesson(
  courses: SeedCourse[],
  activeCourseId: string,
  activeLessonId: string
): WorkbenchTab | null {
  const activeCourse = courses.find((c) => isSameId(c.id, activeCourseId));

  if (activeCourse) {
    let fallbackSameCourse: WorkbenchTab | null = null;
    for (const mod of activeCourse.modules) {
      for (const les of mod.lessons) {
        if (isSameId(les.id, activeLessonId)) continue;
        if (!fallbackSameCourse) {
          fallbackSameCourse = { courseId: activeCourse.id, lessonId: les.id };
        }
        if (computeWordCount(les.blocks || []) > 0) {
          return { courseId: activeCourse.id, lessonId: les.id };
        }
      }
    }
    if (fallbackSameCourse) return fallbackSameCourse;
  }

  let fallbackOtherCourse: WorkbenchTab | null = null;
  for (const c of courses) {
    if (isSameId(c.id, activeCourseId)) continue;
    for (const mod of c.modules) {
      for (const les of mod.lessons) {
        if (!fallbackOtherCourse) {
          fallbackOtherCourse = { courseId: c.id, lessonId: les.id };
        }
        if (computeWordCount(les.blocks || []) > 0) {
          return { courseId: c.id, lessonId: les.id };
        }
      }
    }
  }

  return fallbackOtherCourse;
}

/**
 * Extracts clean plain text from any Hoard notebook block for read-only reference display and quoting.
 */
export function extractBlockPlainText(block: Block): string {
  switch (block.type) {
    case "paragraph":
    case "heading":
    case "quote":
    case "callout":
    case "bullet":
    case "numbered":
      return block.text.trim();
    case "toggle":
      return [block.summary, block.body].filter(Boolean).join(" — ").trim();
    case "todo":
      return block.items
        .map((i) => `${i.done ? "[x]" : "[ ]"} ${i.text}`)
        .join("\n")
        .trim();
    case "code":
      return block.code.trim();
    case "math":
      return block.latex.trim();
    case "table": {
      const head = block.columns.map((c) => c.title).join(" | ");
      const rows = block.rows.map((r) => r.join(" | "));
      return [head, ...rows].filter(Boolean).join("\n").trim();
    }
    case "stat":
      return `${block.label}: ${block.value}${block.note ? ` (${block.note})` : ""}`.trim();
    case "timeline":
      return block.items
        .map((i) => `${i.dateOrPhase ? `${i.dateOrPhase}: ` : ""}${i.title}${i.description ? ` — ${i.description}` : ""}`)
        .join("\n")
        .trim();
    case "example":
      return [block.title, block.v1Text, block.v2Text].filter(Boolean).join("\n").trim();
    case "scale":
      return block.items.map((i) => `${i.name} (${i.pct}%)`).join(", ").trim();
    case "anchors":
      return block.items.map((i) => `${i.timestamp} ${i.label}`).join("\n").trim();
    case "next":
      return `${block.title} — ${block.meta}`.trim();
    case "mark":
      return `${block.timestamp}${block.text ? ` ${block.text}` : ""}`.trim();
    case "link":
      return [block.title, block.description, block.url].filter(Boolean).join(" — ").trim();
    case "embed":
      return [block.title, block.caption, block.url].filter(Boolean).join(" — ").trim();
    case "diagram":
      return [block.title, block.caption, block.code].filter(Boolean).join("\n").trim();
    case "image":
      return (block.caption || block.url || "").trim();
    case "subpage":
      return (block.title || "Subpage").trim();
    case "html":
      return (block.title || "Embedded HTML").trim();
    case "divider":
      return "";
    default:
      return "";
  }
}
