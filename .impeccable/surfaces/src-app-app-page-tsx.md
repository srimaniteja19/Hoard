# Home (`src/app/(app)/page.tsx`)

SEED REFERENCE: seed:ad77d1354992f8c9
Option Selected: 3 — Printed-Broadsheet 4-Tile Bento Workspace (Verdigris Mint + Jewel Editorial Plates)

## Layout & Surface Contract
- **Centered Broadsheet Shell:** `.hb-shell` (`max-width: 1240px`, `0px` architectural geometry, shared `1px` structural ink rules, zero drop-shadowed rounded SaaS cards).
- **Editorial Masthead (`.hb-masthead`):** Crisp `var(--display)` folio date + italic `var(--serif)` summary line (`open tasks / rituals · safe spend today · TIL streak`) + crisp bordered `GAZETTE · ISS. N` stamp trigger.
- **Flush Smart Omnibar (`.hb-omni`):** Sits flush atop the 2×2 grid (`1.5px solid var(--border-ink)`), with route-colored solid intent block (`SEARCH` / `TODO` / `SPEND` / `TIL` / `SCRATCH` / `LINK`), inline command shortcuts (`/todo`, `$`, `/til`, `/scratch`, `⌘K`), and live search dropdown across todos, books, and `/api/bookmarks`.
- **Unified 2×2 Shared-Hairline Bento Grid (`.hb-grid`):**
  1. **Today (`--hb-plate-mint`):** 4-hour Energy Budget proportional bar (`DEEP`, `SHALLOW`, `ERRAND`, `RITUAL`), crisp `0px` checkboxes, overdue badge, ritual stamps, and flush `+ Add task…` footer.
  2. **Reading & Recall (`--hb-plate-cyan` + inverted Espresso-Ink recall anchor):** Up to 2 active books with `0px` spine-creased jacket + image-error fallback, progress bar, `−`/`+` chapter stepper (`PATCH /api/books/[id]`), and high-contrast inverted Spaced Recall anchor (`1 · Forgot`, `2 · Fuzzy`, `3 · Got it`).
  3. **Money Pulse (`--hb-plate-gold`):** Leads with bold `Safe to spend today` figure (in deep Verdigris Mint ink, switching to Vermilion when over daily pace) paired with monthly spent & pool totals, pacing bar, next subscription renewal line, recent expenses, and flush `Quick log spend` footer.
  4. **Scratch & Resume (`--hb-plate-iris`):** Unboxed stationery scratchpad with sharp `→ Todo` & `Pin` controls, sanitized recent scrap rows (rendering crisp mini thumbnails for markdown images instead of raw `![image](...)` syntax), and bottom `Pick up where you left off` Library links.
- **Theme Sync:** All 4 header plates, archival quadrant washes, and inverted recall anchors derive from `--paper`, `--cream`, `--ink`, `--mint`, `--cyan`, `--yel`, `--violet`, `--pink`, and `--border-ink` across all 6 Hoard themes.
