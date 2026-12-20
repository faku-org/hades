# hades — Architecture

Extends the WeFaber house architecture (`~/.claude/standards/ARCHITECTURE.md`). List only project specifics and deviations here; a deviation needs an ADR in `docs/adr/`.

<!-- AI agents: fill every [TODO] from the real request and code before calling the scaffold done. -->

## Purpose and scope

[TODO: what this app does, who uses it, what is explicitly out of scope.]

## System shape

- **Frontend:** `src/` — Vite + React 19 + TypeScript (strict), SWC, Tailwind v4, `@wefaber/tokens` and `@wefaber/ui`.
- **Backend / data:** [TODO: none, or Bun/Elysia + GraphQL + database. State where data lives and who can read it.]
- **Jobs / integrations:** [TODO: none, or list them.]

## Directory map

```text
src/          application code
fixes/        annotations saved from dev (fixes/annotations/<project>/<timestamp>.json)
docs/         documentation and ADRs
```

## Data and privacy

[TODO: what data is collected, where it is stored, retention, secrets in `.env` outside the repo.]

## Quality gates

- `bun run check` runs typecheck, oxlint (`@wefaber/config`), oxfmt, tests, `wefaber-quality` and `wefaber-slop`.
- CI: `.github/workflows/checks.yml` calls `wefaber/.github/.github/workflows/ci.yml@main`.
- Annotations live in `fixes/annotations/<project>/`, one timestamped JSON per save.

## Deploy

[TODO: none yet, or branch → PR → merge to `main` → workflow → health check. Blue/green when there is a server.]

## Deviations from house standards

[TODO: none, or ADR links.]
