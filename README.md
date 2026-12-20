# hades

<!-- One paragraph: who this is for, what it does, and why it exists. -->

## Stack

Vite (on Bun) + React 19 + TypeScript (strict), SWC, Tailwind v4, `@wefaber/tokens`, `@wefaber/ui`, `runeicons-react`, motion, animejs, `@wefaber/annotate`, oxlint, oxfmt, `@wefaber/quality`, `@wefaber/slop`.

## Getting started

```bash
bun install
bun dev
bun run check
```

Annotations made in dev with the overlay (`Alt+Shift+A`, `@wefaber/annotate`) are saved to `fixes/annotations/<project>/<timestamp>.json`, one file per save (history is kept).

## Structure

- `src/` — application code (`app/`, `features/`, `components/`, `lib/`, `styles/`, `i18n/` as it grows).
- `fixes/annotations/` — historical JSON annotations written by the dev overlay (one file per save).
- `docs/` — index of project documentation.
- `ARCHITECTURE.md`, `DESIGN.md` — project specifics; both extend the WeFaber house standards.

## Documentation

- [docs/README.md](docs/README.md) — documentation index.
- [ARCHITECTURE.md](ARCHITECTURE.md) — shape, data, deploy and deviations.
- [DESIGN.md](DESIGN.md) — theme, components and design decisions.
