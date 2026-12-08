---
version: 1
slug: "src-app-app-notebooks-page-tsx"
primary_target: "src/app/(app)/notebooks/page.tsx"
related_targets:
  - "src/components/notebooks/WorkbenchTabBar.tsx"
  - "src/components/notebooks/WorkbenchSplitPane.tsx"
  - "src/components/notebooks/OutlineSidebar.tsx"
  - "src/components/notebooks/PageCoverBanner.tsx"
  - "src/lib/notebooks/workbench.ts"
  - "src/styles/notebooks.css"
---

# Notebooks Workspace (`/notebooks` Opened Course View)

- **Mode:** Study & Synthesize
- **Scope:** Opened course/lesson view (`view === "course"`) — leaving the outside Course Index (`view === "index"`, `CourseCard.tsx`) intact.

## Direction contract

- **THESIS:** Obsidian Research Workbench (`seed:14b8d7c59c7368e8`) — multi-lesson top tab strip + toggleable Split Reference Pane (`Transcript` / `Compare Lesson`) paired with calm Printed-Broadsheet typography (`0px` geometry, `1px` crisp hairlines, semantic Verdigris Mint & Vermilion honesty pills replacing `#B8F04A`/`#FF2D8A`/`#5B3FD9` neon buttons and heavy lavender heading highlights).
- **OWN-WORLD:** Harmonizes `OutlineSidebar`, `WorkbenchTabBar`, `WorkbenchSplitPane`, and the active lesson canvas cleanly across Hoard's light/dark notebook paper themes (`cream`, `matcha`, `ink`, `midnight`).
- **STORY:** Switch seamlessly across open lessons from the top tab bar (including lessons across different courses), toggle `SPLIT` (`⌘⇧\`) to read and quote from the lecture transcript or a sister lesson on the left while synthesizing on the right, and track `WRITTEN` vs `WATCHED · UNWRITTEN` debt clearly without modal clutter.
- **FORM:** Multi-lesson tab strip (`WorkbenchTabBar`) + Split Reference Pane (`WorkbenchSplitPane`) over `seed:14b8d7c59c7368e8`.
