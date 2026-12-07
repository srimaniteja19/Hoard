---
version: 1
slug: "src-app-app-todos-page-tsx"
primary_target: "src/app/(app)/todos/page.tsx"
related_targets: ["src/components/todos/TodoTabs.tsx","src/components/todos/TodoWeekStrip.tsx","src/components/todos/TodoCalendar.tsx","src/components/todos/TodoJob.tsx","src/components/todos/TodoRitual.tsx","src/components/todos/TodoRunPass.tsx","src/styles/todos.css"]
---

# Todos Surface Brief

- **Route:** `src/app/(app)/todos/page.tsx`
- **Scope & Mode:** `surface` · `operate`
- **Audience & Job:** Daily Hoard user capturing quick tasks with natural-language time/energy parsing (`~20m deep`), checking off recurring rituals, advancing Playbook runs, and managing daily energy capacity.
- **Constraints:** Preserve 100% of API routes, hooks (`useTodos`), natural-language capture (`parseTodo`), Ritual week marks & actual-time prompts, Playbook run passes & editor, 30-Day Counter, Speed Run HUD (`T`), Drag-and-Drop day scheduling, Archive/Graveyard, and History route across all 6 global themes and mobile `375px`–`390px`.

## Direction contract

THESIS: Owns a Time-Budget Agenda Sheet that elevates a single proportional 4-hour Energy Budget bar (Deep / Shallow / Errand / Ritual minutes) over a tight, minimal hairline checklist, retiring permanent calendar sidebars, duplicate week strips, and permanently open action-rail cards.

OWN-WORLD: Hoard's 6-theme palette (`--paper`, `--card`, `--cream`, `--ink`, `--border-ink`, `--violet`/`--cyan`/`--yel`/`--lime`/`--pink`), `Bricolage Grotesque` / `Figtree` / `Space Mono`, quiet `1px` hairline row separators, and crisp tabular numbers.

STORY: The user immediately sees how their 4-hour daily energy capacity breaks down across Deep Focus, Shallow Work, Errands, and Rituals, adds or filters tasks directly beneath the budget bar, and expands individual row details only when needed.

FIRST VIEWPORT: Centered hairline sheet (`max-width: 1120px`) opening with a slim top bar (`Todos`, `Today / Playbooks / 30d Counter`, Energy filters, `Fits` time cap, collapsible Month Calendar toggle, `Speed Run`), a compact 7-day selector strip, a 4-hour Energy Budget allocation bar, an inline capture row, and tight tabular rows for Rituals, In-Flight Runs, and Loose Tasks.

FORM: Time-Budget Agenda Sheet (selected by user as Design 5), `seed:07f56fb3927bd0e9`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
