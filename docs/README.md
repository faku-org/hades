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

- Panel web verificado en Edge headless sobre el build servido por la API en modo demo: login demo, autosave persistente, las diez secciones, crear comando, enviar embed, crear regla de AutoMod, publicar roles por reacción, tema claro y vista móvil.
- Bot sin probar contra Discord real: faltan credenciales. La lógica de utilidades, embeds, transcripciones y base está cubierta por tests unitarios en `packages/core/tests/core.test.ts`.

## Ideas pendientes

- Bandeja de tickets en vivo con resumen, búsqueda y acciones desde el panel.
- Visor de transcripciones dentro del panel con marcadores, referencias y enlaces para compartir.
- Bienvenida/despedida y autoroles al entrar.
- Logs por eventos del servidor.
- Niveles/XP y roles por nivel.
- Recordatorios y mensajes programados.
- Encuestas y sorteos con botones.
- Tests de integración del bot con un cliente falso de discord.js.
- Deploy Blue/Green de API + bot con systemd cuando exista remoto.
