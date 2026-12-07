# Home (`src/app/(app)/page.tsx`)

SEED REFERENCE: seed:ad77d1354992f8c9
Option Selected: 3 — Calm 4-Tile Bento Workspace (Mint-Infused Editorial Control Plane)

## Layout & Surface Contract
- **Centered Canvas:** `.hb-shell` (`max-width: 1180px`, single soft botanical mint radial ambient glow, `1px` hairlines via `--hb-border` and `--hb-mint-border`).
- **Header Strip (`.hb-head`):** Crisp folio date, single live mint dot status pill (`N open · Nd TIL streak`), and single Gazette modal trigger (`Gazette · Iss. N` using Lucide `Newspaper` icon).
- **Luminous Slim Omnibar (`.hb-omni`):** Single auto-routing omnibar (`⌘K` shortcut) classifying `/todo`, `$ spend`, `/til`, `/scratch`, `https://`, and cross-app search (`todos` + `books` + lazy `/api/bookmarks`).
- **Balanced 2×2 Interactive Grid (`.hb-grid`):**
  1. **Today (`/todos`):** 4-hour Energy Budget proportional bar (`DEEP`, `SHALLOW`, `ERRAND`, `RITUAL`), hairline checkable tasks, overdue badge, ritual pills, inline quick-add task form.
  2. **Reading & Recall (`/marginalia · /til`):** Up to 2 active books with miniature cover/monogram, progress track, live `−`/`+` chapter stepper (`PATCH /api/books/[id]`), plus Spaced Recall card (`1 · Forgot`, `2 · Fuzzy`, `3 · Got it`).
  3. **Money Pulse (`/ledger`):** Monthly discretionary spend + safe-to-spend-today mint pill, pacing gradient bar, upcoming subscription renewal strip, last 2 expenses, inline quick-log expense form (`POST /api/financial/expenses`).
  4. **Scratch & Resume (`/scratch · /library`):** Live scratchpad textarea with `→ Todo` promotion and `Pin` (`POST /api/scratch`), latest 2 pinned scraps, and up to 2 "Pick up where you left off" Library items.
- **Theme Sync:** Uses `--mint`, `--cyan`, `--violet`, `--yel`, `--lime`, `--pink`, `--card`, `--paper`, `--ink`, and `--border-ink` so all 6 Hoard themes adapt seamlessly.
