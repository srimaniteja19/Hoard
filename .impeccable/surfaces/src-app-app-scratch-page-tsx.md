---
version: 1
slug: "src-app-app-scratch-page-tsx"
primary_target: "src/app/(app)/scratch/page.tsx"
related_targets:
  - "src/components/scratch/ScratchCaptureBar.tsx"
  - "src/components/scratch/ScratchPadItem.tsx"
  - "src/lib/scratch/shelfHealth.ts"
  - "src/styles/scratch.css"
---

# Scratch (`/scratch`)

- **Mode:** Operate
- **Scope:** Fast capture, Open Legal Pad, Pinned Active Strip, Shelf-Health compost triage, and Daily Sheet logbook.

## Direction contract

- **THESIS:** Ruled Legal Pad + Pinned Active Strip + Slim Shelf-Health Bar — eliminate 6 stacked control rows, overlapping views (`Pinned` / `Corkboard`), and rounded override patches in favor of a sharp `0px` Printed Broadsheet workbench aligned with `/`, `/ledger`, and `/todos`.
- **OWN-WORLD:** Uses Hoard's 6 curated editorial themes (`--paper`, `--cream`, `--card`, `--ink`, `--mint`, `--yel`, `--cyan`, `--violet`, `--pink`, `--border-ink`) with chromatic broadsheet header plates (`color-mix(in oklab, ...)`), `1.5px` ink outer frames, and `1px` shared internal dividers.
- **STORY:** Check Shelf Health (`Fresh <14d` · `Aging 14–29d` · `Stale 30d+` + 1-click `Compost Stale`), capture via `TYPE` or `INK` canvas in one unified bar, pin active thoughts into the 3-up **Pinned Active Strip**, and scan/edit/promote the full-width **Open Legal Pad** inline with zero modal bounce.
- **FORM:** Ruled Legal Pad + Pinned Strip + Shelf Health (user-approved hybrid of Options 1 & 5 over concept-seed `seed:9361bbd46ae32c71`).
