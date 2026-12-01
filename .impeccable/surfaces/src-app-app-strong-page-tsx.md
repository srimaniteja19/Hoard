---
version: 1
slug: "src-app-app-strong-page-tsx"
primary_target: "src/app/(app)/strong/page.tsx"
related_targets: ["src/app/(app)/strong/layout.tsx","src/app/(app)/strong/workouts/page.tsx","src/app/(app)/strong/workouts/[id]/page.tsx","src/app/(app)/strong/exercises/page.tsx","src/app/(app)/strong/exercises/[slug]/page.tsx","src/app/(app)/strong/session/page.tsx","src/app/(app)/strong/bonus/page.tsx","src/app/(app)/strong/log/page.tsx","src/app/(app)/strong/guide/page.tsx"]
---

# Strong (`/strong`)

- **Mode:** Operate
- **Scope:** Multi-page 8-week home strength training workbench inside Hoard (`/strong`, `/strong/workouts`, `/strong/workouts/[id]`, `/strong/exercises`, `/strong/exercises/[slug]`, `/strong/session`, `/strong/bonus`, `/strong/log`, `/strong/guide`).

## Direction contract

- **THESIS:** Coach's Training Manual & Live Logbook — split a single-scroll workout sheet into a dedicated multi-route athletic workbench harmonized with Hoard's 6 editorial themes, replacing cramped modal-only sessions and flat lists with route-scoped workspaces, tabular telemetry, and start-to-end looping photo plates.
- **OWN-WORLD:** Inherits Hoard's 6-theme paper/ink surface system (`--cream`, `--paper`, `--card`, `--shelf`, `--ink`, `--border-ink`) paired with `Bricolage Grotesque` display headings, `Figtree` body copy, `Space Mono` tabular numerals, `1.5px` ink-mixed borders, soft offset depth, and semantic session coding (`A` crimson `--pink`, `B` cobalt `--cyan`, `W` emerald `--mint`, `X` violet `--violet`, `R` muted slate, `--yel` achievement gold).
- **STORY:** The owner opens `/strong` to immediately see today's scheduled session in the 8-week cycle, launches the full-page `/strong/session` guided studio with rest timers and live set logging, explores all 41 movements in `/strong/exercises/[slug]` or builds custom intervals in `/strong/bonus`, and tracks 56-day adherence, lift PRs, plank curves, and badges in `/strong/log` synced to Postgres and local storage.
- **FIRST VIEWPORT:** Persistent Strong sub-navigation bar over a two-column Command Deck (`/strong`): left leads with Today's Mission panel (week/day progress, target muscles, primary Launch Guided Session button) above the interactive 7-day weekly rhythm strip; right anchors the 56-day adherence matrix preview, equipment profile, and live KPI tiles.
- **FORM:** Coach's Training Manual & Live Logbook inside Hoard's established 6-theme world, `seed: none (precisely specified multi-route extension)`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
