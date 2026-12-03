---
name: "Hoard"
description: "Closed-loop personal learning and financial ledger workbench built on 2px editorial ink architecture and 6 curated themes."
colors:
  paper-linen: "#FAF6EE"
  cream-canvas: "#F3EDE2"
  shelf-oat: "#E6DEC8"
  espresso-ink: "#181512"
  goldenrod-accent: "#F4B942"
  vermilion-alert: "#E0533C"
  cerulean-info: "#4895B8"
  sage-lime: "#72A868"
  persimmon-warn: "#E07A38"
  heather-violet: "#786FA6"
  verdigris-mint: "#43A089"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Figtree, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 800
    lineHeight: 0.96
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Bodoni Moda, Didot, Georgia, serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.45
  serif:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Space Mono, JetBrains Mono, ui-monospace, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0.04em"
rounded:
  none: "0px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "18px"
  lg: "26px"
components:
  button-primary:
    backgroundColor: "{colors.goldenrod-accent}"
    textColor: "{colors.espresso-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "{colors.espresso-ink}"
    textColor: "{colors.paper-linen}"
  button-secondary:
    backgroundColor: "{colors.paper-linen}"
    textColor: "{colors.espresso-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "8px 14px"
  button-inverted:
    backgroundColor: "{colors.espresso-ink}"
    textColor: "{colors.paper-linen}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "8px 10px"
  input-field:
    backgroundColor: "{colors.paper-linen}"
    textColor: "{colors.espresso-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "9px 10px"
  nav-book:
    backgroundColor: "{colors.paper-linen}"
    textColor: "{colors.espresso-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "10px 10px"
  nav-book-active:
    backgroundColor: "{colors.goldenrod-accent}"
    textColor: "{colors.espresso-ink}"
---

# Design System: Hoard

## Overview

**Creative North Star: "The Printed Broadsheet Workbench"**

Hoard is a closed-loop personal learning and operational workbench that refuses generic SaaS rounded cards, blurry glass pills, and medium-contrast templates. Hierarchy comes from stark typographic scale contrast, crisp `2px` architectural ink rules, and committed solid chromatic plates derived semantically from a 6-theme CSS custom property cascade (`Kinfolk Paper`, `Kyoto Matcha`, `Atelier Terracotta`, `Nocturne Espresso`, `Nordic Fjord`, and `Matte Black`).

Every number sits beside a named item, table, or action rather than floating inside isolated KPI boxes. Across routes and viewports, chrome yields quickly to high-density scanning, proportional data-ink bars, and interactive single-screen controls that respond immediately without modal friction.

**Key Characteristics:**
- Zero-radius architectural geometry (`0px`) framed by continuous `2px` ink boundaries.
- Theme-agnostic semantic color mixing (`color-mix(in oklab, var(--kc) var(--cover-mix), var(--surface))`) preserving contrast across all light and dark themes.
- Tabular monospace accounting columns paired with heavy condensed grotesk numerals.
- Reversed ink plates reserved strictly for analytical inspectors, totals, or primary solvency arguments.

## Colors

The canonical palette resolves through root CSS custom properties (`--paper`, `--cream`, `--shelf`, `--ink`, `--border-ink`, `--cover-ink`) and seven chromatic sector inks so switching any of Hoard's 6 themes re-keys every surface simultaneously.

### Primary
- **Goldenrod Accent** (#F4B942): Active navigation books, primary command CTA fills, and highlighted discretionary allowance plates.
- **Espresso Ink** (#181512): Primary foreground typography, `2px` structural grid dividers, and reversed analytical plates (inverting automatically to `#FAF6EE` on `#181512` in light themes and warm parchment on walnut in dark themes).

### Secondary
- **Vermilion Alert** (#E0533C): Debt obligations, over-budget warnings, and destructive removal controls.
- **Cerulean Info** (#4895B8): Cash-flow streams, liquid cash metrics, and active range tracks.
- **Verdigris Mint** (#43A089): Recurring investment SIPs, positive solvency trends, and surplus velocity.

### Tertiary
- **Heather Violet** (#786FA6): Subscription sectors, AI audit actions, and retirement allocations.
- **Persimmon Warn** (#E07A38): Daily discretionary pacing, tax withholding bands, and urgency indicators.
- **Sage Lime** (#72A868): Net worth holdings, positive free surplus, and net asset balance segments.

### Neutral
- **Paper Linen** (#FAF6EE): Primary reading and table canvas (`--paper`).
- **Cream Canvas** (#F3EDE2): Left navigation spine ground, top command band, and table header fill (`--cream`).
- **Shelf Oat** (#E6DEC8): Secondary tax segments, well backgrounds, and subtle inactive dividers (`--shelf`).

### Named Rules
**The Adaptive Cover-Mix Rule.** Solid chromatic plates never hardcode hex values and never assume light backgrounds; components mix sector ink over surface via `color-mix(in oklab, var(--sector-accent) var(--lg-plate-mix, var(--cover-mix)), var(--paper))` — full `100%` plate saturation in light themes and contrast-balanced `36%` mix in dark themes — with `var(--cover-ink)` or `var(--lg-dark-plate-ink)` foregrounds.
**The Single Reversal Rule.** Solid `var(--ink)` fill with `var(--paper)` foreground is reserved strictly for active analytical inspectors and summary solvency blocks, using `color-mix(in oklab, var(--yel) 42%, var(--paper))` for highlights so both light and dark themes stay accessible.

## Typography

**Display Font:** `Bricolage Grotesque` (fallback: `Figtree`, `system-ui`, `sans-serif`)
**Headline Font:** `Bodoni Moda` (fallback: `Didot`, `Georgia`, `serif`)
**Body Font:** `Figtree` (fallback: `system-ui`, `sans-serif`)
**Label / Mono Font:** `Space Mono` (fallback: `JetBrains Mono`, `ui-monospace`, `Menlo`, `monospace`)

**Character:** Heavy condensed display figures locked directly to structural grid columns contrast sharply with tight `Space Mono` uppercase field headers (`11px`–`12px`) and crisp `Figtree` table entries.

### Hierarchy
- **Display** (800, `clamp(36px, 4.1vw, 56px)`, `0.96`): Primary financial totals, net worth figures, and broadsheet mastheads.
- **Headline** (700–800, `clamp(20px, 2.3vw, 27px)`, `1.15`): Active book titles and split-pane section headings.
- **Body** (500–600, `14px`, `1.45`): Ledger row labels, modal inputs, and explanatory copy (maximum measure `66ch`).
- **Serif** (400, `16px`, `1.6`): Long-form reading prose across Reader, Studio, and TIL.
- **Label** (700, `11px`–`12px`, `0.04em` tracking, uppercase): Field headers, button verbs, tabular currency cells, and proportional readouts with `font-variant-numeric: tabular-nums`.

### Named Rules
**The Zero-Eyebrow Rule.** Never place uppercase micro-labels above `<h1>`–`<h4>` headings; structural division comes from scale and `2px` rules alone.

## Layout

Hoard uses contiguous `2px`-divided bands across all 7 books (Overview, Daily, Subscriptions, Investments, Debts, Cash Flow, Net Worth) rather than floating card grids:
- **Desktop (`>= 961px`):** Persistent `236px` sticky left proportional spine (navigation + dollar weight bars) paired with a `minmax(0, 1fr)` workspace column, `.lg-book-root` flush book container, `.lg-subbar` / `.lg-band-head` structural ribbons, `3`-column or `4`-column hard-ruled Hero Band (`.lg-hero-band`, `.lg-hero-band--4`), full-bleed horizontal Marimekko allocation strip (Overview & Net Worth), `1.85fr : 1fr` split desks (`.lg-desk`) pairing charts/tables beside reversed `var(--ink)` inspectors, and zero-gap `2px`-ruled matrix grids (`.lg-folio-grid`, `.lg-folio-cell`, `.lg-folio-metrics`).
- **Tablet (`<= 1120px` & `<= 960px`):** Split desk stacks vertically, left spine pivots into a sticky horizontal swipeable book ribbon with `48px` minimum tap height, `4`-column hero strips fold into `2×2` matrices, and `.lg-folio-grid` collapses cleanly to a single column (`<= 860px`).
- **Phone (`<= 680px` & `<= 520px`):** Hero plates stack single-column, Marimekko collapses into a continuous `18px` color bar above a `2×3` hard-ruled breakdown grid, ledger tables tuck secondary metadata beneath the entry name via `.lg-col-hide-sm`, inputs force `16px` sizing to prevent zoom, and modals anchor flush as bottom sheets with safe-area padding.

## Elevation & Depth

Surfaces are **flat by default** inside the `2px` grid; depth is conveyed by chromatic plane shifts (`--paper`, `--cream`, `var(--ink)` reversal) and crisp boundary lines rather than drop shadows. Only transient floating menus and modal overlays carry diffuse shadow (`0 18px 44px`).

## Shapes

Every ledger plate, navigation book, input control, table cell, chart bar, and action button uses **sharp `0px` architectural corners** (`border-radius: 0px`) enclosed by continuous `2px solid var(--border-ink)` strokes, double-ruled accounting footers (`border-bottom: 6px double`), or `1.5px dashed` divider lines.

## Components

### Buttons
- **Shape:** Zero radius (`0px`) with `2px solid var(--border-ink)` frame.
- **Primary:** Solid chromatic fill tinted from the active sector token (`{colors.goldenrod-accent}` on Overview) with high-contrast dark ink (`{colors.espresso-ink}`) and `8px 14px` padding (`min-height: 36px` desktop, `40px` mobile).
- **Hover / Focus:** Flips to reversed `var(--ink)` background with `var(--paper)` foreground; `2px solid var(--ink)` focus outline with `2px` offset.
- **Secondary / Inverted:** Neutral `--paper` frame for utility actions (`AI Audit`, `Quotes`) and transparent bordered controls inside `--ink` inspector surfaces.

### Navigation Books (`lg-book-btn`)
- **Style:** Full-width `2px`-bordered rectangular block on `--paper` showing the book name, tabular dollar figure, and an inset `9px` horizontal bar scaled proportionally to dollar volume.
- **State:** Active book switches background to its sector hue (`var(--book-hue)` mixed via `var(--cover-mix)`) and flips the bar fill to `var(--cover-ink)`. Collapses into a `min-width: 122px` horizontal strip on viewports `<= 960px`.

### Marimekko Cash-Flow Band (`lg-mekko`)
- **Style:** Edge-to-edge flex strip (`min-height: 74px`) whose segment widths map proportionally to monthly cash outflow and free surplus (`Taxes`, `Subs`, `Debt`, `SIPs`, `Spend`, `Surplus`). Clicking any segment filters the Active Ledger Stream table directly below; mobile renders a `2×3` hard-ruled legend underneath an `18px` bar.

### Range Scrubbers
- **Style:** Custom `appearance: none` track (`7px`–`8px` height, `1.5px` border, `0px` radius) and rectangular thumb (`14px × 20px`, `0px` radius) inside inspector and simulator controls, recomputing projections immediately on pointer drag without modal dialogs.

## Do's and Don'ts

### Do:
- **Do** express hierarchy through stark display numerals (`36px`–`56px`) paired directly next to named accounts, obligations, and inline actions.
- **Do** use continuous `2px solid var(--border-ink)` structural borders and double accounting rules (`6px double`) to separate summary totals.
- **Do** ensure every chart, table, and navigation strip respects `minmax(0, 1fr)` grid containment on `375px`–`390px` viewports.

### Don't:
- **Don't** hardcode hex colors inside TSX or CSS component rules; derive every plane through Hoard's CSS custom properties and `color-mix(in oklab, ...)`.
- **Don't** add `999px` pill badges, rounded SaaS KPI card grids, radial corner glows, blurry floating bars, or uppercase kickers above `<h1>`–`<h4>` headings.
- **Don't** scatter drop shadows onto static containers; reserve elevation exclusively for overlays and dropdown menus.
