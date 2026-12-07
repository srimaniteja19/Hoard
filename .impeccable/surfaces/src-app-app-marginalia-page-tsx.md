---
version: 1
slug: "src-app-app-marginalia-page-tsx"
primary_target: "src/app/(app)/marginalia/page.tsx"
related_targets: ["src/components/marginalia/ShelfGrid.tsx","src/components/marginalia/BookCoverFrame.tsx","src/components/marginalia/ReadingDeskInspector.tsx","src/components/marginalia/BookDetailView.tsx","src/components/marginalia/AddBookModal.tsx","src/components/marginalia/TableOfContentsModal.tsx","src/components/marginalia/BookSummaryModal.tsx","src/components/marginalia/ReadingSynthesisModal.tsx","src/components/marginalia/VisualArtifactViewer.tsx","src/components/marginalia/DreamCover.tsx","src/styles/marginalia.css"]
---

# Marginalia Surface Brief

- **Route:** `src/app/(app)/marginalia/page.tsx`
- **Scope & Mode:** `surface` · `operate`
- **Audience & Job:** Active Hoard readers tracking in-flight, queued, and completed volumes, updating chapter progress and audio timestamps, snapping page passages via OCR, sparring with Ghost Reader personas, and minting notes into TIL or Todos.
- **Constraints:** Preserve 100% of existing API routes, schema (`BookRow`, `MarginaliaRow`, `MarginaliaPendingMarkRow`), cover artwork modes (`jackets`, `poster` daylight/neon/mixed, `dream`, `house`), AI chapter briefing, synthesis zine, and OCR capture. Follow Hoard's 6 global themes cleanly without forcing any local paper override. Mobile-responsive down to `375px`–`390px`.

## Direction contract

THESIS: Owns a Dual-Pane Reading Desk & Cover Catalog that pairs a zero-gap `2px`-ruled specimen shelf beside a reversed-ink live reading desk, refusing tilted 3D bookcase planks, cartoon drop shadows, and generic rounded cover-card grids.

OWN-WORLD: Hoard's Printed Broadsheet Workbench across all 6 global themes (`--paper`, `--cream`, `--ink`, `--border-ink`, `--yel`/`--mint`/`--cyan`/`--lime`/`--violet`/`--pink` mixed via `color-mix`), `0px` corners, `2px` architectural grid rules, `Bricolage Grotesque` / `Bodoni Moda` / `Figtree` / `Space Mono` / `Newsreader`, and single reversed `var(--ink)` inspector.

STORY: The reader immediately sees reading status proportions, browses books across 4 edition styles (`Jackets`, `Monograph`, `Dream`, `House`), clicks any volume to step chapters or bind a quick note on the live desk, and enters the full annotation/OCR/Ghost-Reader studio in one click.

FIRST VIEWPORT: Flush viewport opening with a compact `2px`-ruled Edition Command Ribbon (`Marginalia` title + tabular tally, shelf filter tabs, cover-mode switcher, `+ Bind Volume`), directly over a `1.42fr : 0.95fr` split placing the proportional status strip and `2px`-ruled specimen cover catalog on the left and the sticky reversed-ink Live Reading Desk (selected cover, chapter scrubber, quick note box, `Open Full Studio` CTA) on the right.

FORM: Dual-Pane Reading Desk & Cover Catalog (position 3 on the grounded list, dealt lead), `seed:519854faaa5e0a4a`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
