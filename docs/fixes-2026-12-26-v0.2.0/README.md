# Fixes — 2026-12-26 — v0.2.0

Tanda reportada por Faku sobre acceso al panel, datos en local y gestión de sanciones.

## Panel y sincronización

- [ ] **Panel sin acceso** — reportado por Faku; a nivel HTTP el panel tailnet responde 200, `/health` ok y `/auth/login` redirige a Discord, pero el callback tailnet no figura entre los Redirects del Developer Portal y `hades.wefaber.net` no resuelve. Falta reproducir el fallo exacto (dispositivo/URL/error) y corregirlo. [#15](https://github.com/faku-org/hades/issues/15)
- [ ] **Local no se sincroniza con la VPS** — el local corre `DEMO_MODE=true` con `./data/hades.db` (datos de ejemplo); la VPS usa `DEMO_MODE=false` con SQLite en el volumen `hades-data`. Definir qué sincronización se espera e implementarla. [#14](https://github.com/faku-org/hades/issues/14)

## Moderación

- [x] **Sin comando para quitar sanciones/advertencias** — se agregó `/unwarn usuario [id]` (sin ID quita todas; `/warnings` ahora muestra el ID de cada advertencia), `deleteWarning`/`deleteWarningsForUser` en core, mutación `deleteWarning` con registro de actividad y botón «Quitar» con confirmación en la pestaña Advertencias de Sanciones. Verificado con tests (core + integración del bot) y QA en Edge sobre el panel demo (3 → 2 advertencias, toast de confirmación). [#13](https://github.com/faku-org/hades/issues/13)
