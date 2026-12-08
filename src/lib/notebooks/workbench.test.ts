import { describe, expect, it } from "vitest";
import type { Block } from "./blocks";
import type { SeedCourse } from "./seedData";
import {
  closeWorkbenchTab,
  extractBlockPlainText,
  openWorkbenchTab,
  pickDefaultSplitLesson,
  resolveWorkbenchTab,
} from "./workbench";

function makeCourse(id: string, lessons: { id: string; title: string; watched?: boolean; words?: number }[]): SeedCourse {
  return {
    id,
    title: `Course ${id}`,
    provider: "TestProvider",
    accent: "#1D1B18",
    accentFg: "#FFFFFF",
    init: id.slice(0, 2).toUpperCase(),
    startedAt: "2026-08-01",
    modules: [
      {
        id: `${id}-m1`,
        title: "Module 1",
        lessons: lessons.map((l) => ({
          id: l.id,
          title: l.title,
          watched: Boolean(l.watched),
          blocks:
            l.words && l.words > 0
              ? [{ id: `${l.id}-b1`, type: "paragraph", text: "word ".repeat(l.words).trim() }]
              : [],
        })),
      },
    ],
  };
}

describe("workbench helpers", () => {
  it("opens tabs idempotently and evicts oldest past maxTabs", () => {
    let tabs = openWorkbenchTab([], "c1", "l1", 3);
    tabs = openWorkbenchTab(tabs, "c1", "l1", 3);
    expect(tabs).toEqual([{ courseId: "c1", lessonId: "l1" }]);

    tabs = openWorkbenchTab(tabs, "c1", "l2", 3);
    tabs = openWorkbenchTab(tabs, "c1", "l3", 3);
    tabs = openWorkbenchTab(tabs, "c2", "l4", 3);
    expect(tabs).toEqual([
      { courseId: "c1", lessonId: "l2" },
      { courseId: "c1", lessonId: "l3" },
      { courseId: "c2", lessonId: "l4" },
    ]);
  });

  it("closes active tabs with left-neighbor fallback and leaves active untouched when closing another tab", () => {
    const start = [
      { courseId: "c1", lessonId: "l1" },
      { courseId: "c1", lessonId: "l2" },
      { courseId: "c1", lessonId: "l3" },
    ];

    const inactiveClose = closeWorkbenchTab(start, "l3", "l2");
    expect(inactiveClose.tabs).toHaveLength(2);
    expect(inactiveClose.nextActive?.lessonId).toBe("l2");

    const activeMiddleClose = closeWorkbenchTab(start, "l2", "l2");
    expect(activeMiddleClose.tabs.map((t) => t.lessonId)).toEqual(["l1", "l3"]);
    expect(activeMiddleClose.nextActive?.lessonId).toBe("l1");

    const activeFirstClose = closeWorkbenchTab(start, "l1", "l1");
    expect(activeFirstClose.tabs.map((t) => t.lessonId)).toEqual(["l2", "l3"]);
    expect(activeFirstClose.nextActive?.lessonId).toBe("l2");
  });

  it("resolves live lesson metadata and honesty states", () => {
    const courses = [
      makeCourse("user_c1", [
        { id: "user_l1", title: "Written Lesson", watched: true, words: 42 },
        { id: "user_l2", title: "Unwritten Lesson", watched: true, words: 0 },
        { id: "user_l3", title: "Empty Lesson", watched: false, words: 0 },
      ]),
    ];

    const w = resolveWorkbenchTab(courses, { courseId: "c1", lessonId: "l1" });
    expect(w?.wordCount).toBe(42);
    expect(w?.honestyState).toBe("written");

    const u = resolveWorkbenchTab(courses, { courseId: "user_c1", lessonId: "user_l2" });
    expect(u?.honestyState).toBe("unwritten");

    const e = resolveWorkbenchTab(courses, { courseId: "user_c1", lessonId: "user_l3" });
    expect(e?.honestyState).toBe("empty");
  });

  it("picks a written sister lesson in the same course first for split comparison", () => {
    const courses = [
      makeCourse("c1", [
        { id: "l1", title: "Active", watched: true, words: 50 },
        { id: "l2", title: "Unwritten", watched: true, words: 0 },
        { id: "l3", title: "Written Sister", watched: true, words: 18 },
      ]),
      makeCourse("c2", [{ id: "c2l1", title: "Other Course", watched: true, words: 80 }]),
    ];

    expect(pickDefaultSplitLesson(courses, "c1", "l1")).toEqual({
      courseId: "c1",
      lessonId: "l3",
    });

    const singleLessonCourses = [
      makeCourse("c1", [{ id: "l1", title: "Only", watched: true, words: 20 }]),
      makeCourse("c2", [{ id: "c2l1", title: "Other Written", watched: true, words: 30 }]),
    ];
    expect(pickDefaultSplitLesson(singleLessonCourses, "c1", "l1")).toEqual({
      courseId: "c2",
      lessonId: "c2l1",
    });
  });

  it("extracts readable plain text across notebook block types", () => {
    const blocks: Block[] = [
      { id: "1", type: "paragraph", text: "Iterative workflows win." },
      { id: "2", type: "toggle", summary: "Why reflect?", body: "Catch tool errors." },
      {
        id: "3",
        type: "todo",
        items: [
          { text: "Read paper", done: true },
          { text: "Write summary", done: false },
        ],
      },
      { id: "4", type: "code", lang: "TS", code: "const ok = true;" },
      { id: "5", type: "divider" },
    ];

    expect(extractBlockPlainText(blocks[0])).toBe("Iterative workflows win.");
    expect(extractBlockPlainText(blocks[1])).toBe("Why reflect? — Catch tool errors.");
    expect(extractBlockPlainText(blocks[2])).toBe("[x] Read paper\n[ ] Write summary");
    expect(extractBlockPlainText(blocks[3])).toBe("const ok = true;");
    expect(extractBlockPlainText(blocks[4])).toBe("");
  });
});
