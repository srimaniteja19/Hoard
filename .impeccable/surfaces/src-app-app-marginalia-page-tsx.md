---
version: 1
slug: "src-app-app-marginalia-page-tsx"
primary_target: "src/app/(app)/marginalia/page.tsx"
related_targets: ["src/components/marginalia/ShelfGrid.tsx","src/components/marginalia/BookCoverFrame.tsx","src/components/marginalia/BookDetailView.tsx","src/components/marginalia/AddBookModal.tsx","src/components/marginalia/TableOfContentsModal.tsx","src/components/marginalia/BookSummaryModal.tsx","src/components/marginalia/ReadingSynthesisModal.tsx","src/components/marginalia/VisualArtifactViewer.tsx","src/components/marginalia/DreamCover.tsx","src/components/marginalia/PosterCover.tsx","src/styles/marginalia.css"]
---

# Marginalia Surface Brief

- **Route:** `src/app/(app)/marginalia/page.tsx`
- **Scope & Mode:** `surface` · `operate`
- **Audience & Job:** Active Hoard readers tracking in-flight, queued, and completed volumes, updating chapter progress inline on currently reading books, snapping page passages via OCR, sparring with Ghost Reader personas, and minting notes into TIL or Todos.
- **Constraints:** Preserve 100% of existing API routes, schema (`BookRow`, `MarginaliaRow`, `MarginaliaPendingMarkRow`), cover artwork modes (`jackets`, `poster` daylight/neon/mixed, `dream`, `house`), AI chapter briefing, synthesis zine, and OCR capture. Follow Hoard's 6 global themes cleanly without any sidebar bloat or box clutter. Mobile-responsive down to `375px`–`390px`.

## Direction contract

THESIS: Owns an Active Strip + Dense Cover Wall that elevates in-flight books into a slim interactive 2-column top bar above an unboxed 6-column cover grid, eliminating permanent sidebars, empty placeholder tiles, and heavy outer card borders.

OWN-WORLD: Hoard's 6-theme palette (`--paper`, `--card`, `--cream`, `--ink`, `--border-ink`, `--yel`/`--mint` accents via `color-mix`), `Bricolage Grotesque` / `Bodoni Moda` / `Figtree` / `Space Mono` / `Newsreader`, quiet `1px` hairline structural dividers, and clean `2px` progress rules.

STORY: The reader immediately steps chapters (`− / +`) right on their currently reading books without opening another view, scans queued and finished covers at high density across the 6-column grid below, and clicks any book to open the annotation & OCR studio.

FIRST VIEWPORT: Centered full-bleed reading canvas (`max-width: 1320px`) opening with a single-row hairline header (`Marginalia`, inline status filters, compact cover-style switcher, `+ Add Book`), directly over a 2-column Currently Reading strip (`58px` jacket + title + inline `− / Ch X/Y / +` stepper) and a 6-column cover wall underneath.

FORM: Active Strip + Dense Cover Wall (selected by user in Design 2 option pass), `seed:519854faaa5e0a4a`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
