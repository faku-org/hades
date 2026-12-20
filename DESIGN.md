# hades — Design

Extends the WeFaber house design (`~/.claude/standards/DESIGN.md`). A lower layer only narrows; record project specifics here.

<!-- AI agents: fill every [TODO] from the real product before calling the scaffold done, and keep this file current. -->

## Identity and theme

- Tokens: `@wefaber/tokens`, theme `forest` imported in `src/index.css` (change to `azul`, `teal` or `vault` only with a reason).
- Fonts: house token fonts (`--font-ui`, `--font-code`, `--font-heading`).
- [TODO: product mood, references and what makes it recognizable.]

## Components

- House primitives from `@wefaber/ui` (`Button`, `IconButton`, `Chip`, `Field`, `Dialog`, `Menu`, `Popover`, `Tile`, `Kbd`, `EmptyState`, `Dock`, `SectionTransition`, `BackToTop`, `Aura`, ...).
- Icons: `runeicons-react` only.
- [TODO: product-level components and where they live.]

## Screen rules

- One thing per screen. Screens with more than one topic split into sections with a **left menu** on desktop and tabs or a list on phone (model: JobIt settings). If a section grows long, split it again.
- **Autosave everywhere, all or nothing.** No Save buttons: every field saves itself (debounced) with a visible state (saving / saved / error with retry) and an offline queue. Explicit buttons only for security, destructive actions, publishing and sending.
- [TODO: main screens and their sections.]

## Motion

- Tokens and easings live in one module (`src/lib/motion.ts` if the product needs more than the defaults).
- House ceilings: 120 / 180 / 240 ms; transform and opacity only; `prefers-reduced-motion` respected.
- [TODO: any product-specific motion.]

## Open design decisions

- [TODO: anything undecided, with the link to its issue/ADR.]
