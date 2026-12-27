# hades — Documentación

| Documento                                                    | Qué cubre                                                         |
| ------------------------------------------------------------ | ----------------------------------------------------------------- |
| [README.md](../README.md)                                    | Qué es Hades, cómo correrlo, configurar Discord y features        |
| [ARCHITECTURE.md](../ARCHITECTURE.md)                        | Forma del sistema, datos, calidad, deploy y desviaciones          |
| [DESIGN.md](../DESIGN.md)                                    | Tema, componentes, pantallas, movimiento y decisiones visuales    |
| [deploy.md](deploy.md)                                       | Workflow de deploy, runner self-hosted, Blue/Green y rollback     |
| [fixes-2026-12-26-v0.2.0](fixes-2026-12-26-v0.2.0/README.md) | Acceso al panel, sincronización local/VPS y quitar sanciones      |
| [fixes-2026-12-20-v0.2.0](fixes-2026-12-20-v0.2.0/README.md) | Issues #1–#12: features, tests, deploy y contenido de Centrum     |
| [fixes-2026-12-20-v0.1.4](fixes-2026-12-20-v0.1.4/README.md) | Sidebar, desplegables propios, auditoría y onboarding del kit     |
| [fixes-2026-12-20-v0.1.3](fixes-2026-12-20-v0.1.3/README.md) | Selectores propios, sidebar flotante y fixes de layout            |
| `adr/`                                                       | Decisiones que se desvían de los estándares (crear si hace falta) |

## Estado

- Repo público: [faku-org/hades](https://github.com/faku-org/hades) (rama principal `main`). Los issues [#1](https://github.com/faku-org/hades/issues/1) a [#12](https://github.com/faku-org/hades/issues/12) quedaron implementados en la v0.2.0; el detalle está en [fixes-2026-12-20-v0.2.0](fixes-2026-12-20-v0.2.0/README.md).
- Panel web verificado en Edge headless sobre el build servido por la API en modo demo: login demo, autosave persistente, las 16 secciones, búsqueda de tickets, visor de transcripciones con marcas/referencias/compartir, ranking de niveles, vista previa de AutoMod, tema claro y vista móvil, sin errores de página ni de GraphQL.
- Deploy en la VPS vía GitHub Actions (`.github/workflows/deploy.yml`, runner self-hosted de `faku-org`): bot en `localhost/hades-bot` con volumen `hades-data:/data`; API + panel en slots Blue/Green `127.0.0.1:3091`/`3092` detrás de Nginx loopback `127.0.0.1:3090` y **Tailscale Serve** (solo tailnet) en `https://vps-wefaber.tail7f613b.ts.net:8446/`, sin dominio público. Health check real y rollback al slot anterior. Guía en [deploy.md](deploy.md).
- Centrum: embeds de reglas, anuncio de apertura y changelog publicados; mensaje «Elegí tus avisos» con reacción 🔔 en `#bienvenida` (rol Avisos) y mapeos `Faku/Jean/Pablo/Lauti/Tiza → Amigo de X` cargados en la base. El rol `Hades` debe quedar por encima de `Avisos` y de los `Amigo de X` en la jerarquía de Discord para que el bot pueda asignarlos. El login OAuth del panel en la URL Tailscale necesita el callback `https://vps-wefaber.tail7f613b.ts.net:8446/auth/callback` registrado en el Discord Developer Portal.
- Tests: 31 tests (`packages/core` unitarios/features + `apps/bot` integración con cliente falso) corren dentro de `bun run check`.
