# hades — Documentación

| Documento                                                    | Qué cubre                                                         |
| ------------------------------------------------------------ | ----------------------------------------------------------------- |
| [README.md](../README.md)                                    | Qué es Hades, cómo correrlo, configurar Discord y features        |
| [ARCHITECTURE.md](../ARCHITECTURE.md)                        | Forma del sistema, datos, calidad, deploy y desviaciones          |
| [DESIGN.md](../DESIGN.md)                                    | Tema, componentes, pantallas, movimiento y decisiones visuales    |
| [fixes-2026-12-20-v0.1.4](fixes-2026-12-20-v0.1.4/README.md) | Sidebar, desplegables propios, auditoría y onboarding del kit     |
| [fixes-2026-12-20-v0.1.3](fixes-2026-12-20-v0.1.3/README.md) | Selectores propios, sidebar flotante y fixes de layout            |
| `adr/`                                                       | Decisiones que se desvían de los estándares (crear si hace falta) |

## Estado

- Repo público: [faku-org/hades](https://github.com/faku-org/hades) (rama principal `main`). Los pendientes están abiertos como issues [#1](https://github.com/faku-org/hades/issues/1) a [#10](https://github.com/faku-org/hades/issues/10).
- Panel web verificado en Edge headless sobre el build servido por la API en modo demo: login demo, autosave persistente, las diez secciones, crear comando, enviar embed, crear regla de AutoMod, publicar roles por reacción, tema claro y vista móvil.
- Bot real corriendo en la VPS dentro de un contenedor Podman rootless (`localhost/hades-bot:latest`, quadlet `hades-bot.service`, volumen `hades-data:/data`, deploy en `/home/hermes/deploy/hades-bot.sh`, env en `/home/hermes/deploy/env/hades.env`): conectado a Discord en 4 servidores (2026-12-20). La lógica de utilidades, embeds, transcripciones y base está cubierta por tests unitarios en `packages/core/tests/core.test.ts`.
- API y panel todavía no están desplegados en la VPS ([#10](https://github.com/faku-org/hades/issues/10)).

## Ideas pendientes

- [#1](https://github.com/faku-org/hades/issues/1) Bandeja de tickets en vivo con resumen, búsqueda y acciones desde el panel.
- [#2](https://github.com/faku-org/hades/issues/2) Visor de transcripciones dentro del panel con marcadores, referencias y enlaces para compartir.
- [#3](https://github.com/faku-org/hades/issues/3) Bienvenida/despedida y autoroles al entrar.
- [#4](https://github.com/faku-org/hades/issues/4) Logs por eventos del servidor.
- [#5](https://github.com/faku-org/hades/issues/5) Niveles/XP y roles por nivel.
- [#6](https://github.com/faku-org/hades/issues/6) Recordatorios y mensajes programados.
- [#7](https://github.com/faku-org/hades/issues/7) Encuestas y sorteos con botones.
- [#8](https://github.com/faku-org/hades/issues/8) Filtros extra de AutoMod (enlaces, menciones masivas) con vista previa.
- [#9](https://github.com/faku-org/hades/issues/9) Tests de integración del bot con un cliente falso de discord.js.
- [#10](https://github.com/faku-org/hades/issues/10) Deploy Blue/Green de API + panel + bot con systemd y health check.
