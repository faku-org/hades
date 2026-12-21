# Fixes — 2026-12-20 — v0.1.4

- [x] **Sidebar: los iconos no se mueven al expandir** — el rail colapsado (72 px) y expandido (252 px) comparten la misma geometría interna; las etiquetas se ocultan con opacidad/visibilidad y `white-space: nowrap` en lugar de cambiar padding, `display` o dirección flex. Verificado en Edge headless: delta 0,0 px en iconos de navegación, marca, servidor y avatar al pasar de 72 a 252 px, con los iconos centrados en el riel.
- [x] **Retraso al abrir y cerrar el sidebar con hover** — 220 ms para abrir y 240 ms para cerrar, cancelando el temporizador pendiente si el cursor vuelve a entrar o sale; el foco por teclado abre al instante y mantiene el rail abierto mientras el foco siga adentro. `prefers-reduced-motion` salta sin animación.
- [x] **Animación del sidebar basada en física** — `useSpring` de `motion` (stiffness 420, damping 34, mass 0.85) escribe `--rail-width`; muestras reales de la expansión: 75,9 → 191,5 → 234,8 → 248,9 → 252 px.
- [x] **Desplegables propios en lugar de los nativos** — `SelectField` nuevo (botón `combobox` + `listbox` en portal, navegación con flechas/Home/End/Enter/Espacio/Escape/Tab, apertura hacia arriba si no entra abajo, cierre por click afuera y opción seleccionada con tilde). Migrados los 9 usos en Configuración de tickets, Paneles, Roles por reacción, Embeds y AutoMod; quedan 0 `<select>` nativos en el panel. Verificado con teclado, autosave persistente y reinicio en Edge headless.
- [x] **Auditoría completa de calidad y slop** — `audit apps/web --max-issues 0 --max-slop 15` da 0/100 de slop (0 hallazgos) y 0/100 de calidad (0 hallazgos); `bun run check` verde (typecheck, lint, formato, 12 tests, quality y slop). Se corrigieron en el camino los hallazgos nuevos de `a11y/error-no-action`, `kiss/too-many-props` y `tokens/z-index-literal`.
- [x] **Onboarding desde WeFaber/kit** — `Onboarding` de `@wefaber/ui@0.6.1` con 5 pasos (bienvenida, tickets, moderación, comunidad, listo), textos en español rioplatense, se muestra la primera vez por usuario (`hades:onboarding:v1:<userId>`) y se reabre desde el botón de ayuda del sidebar. `kit.css` importa las utilidades de Tailwind sin preflight y los tokens `forest` en una capa para que los tokens propios del panel ganen en tema oscuro y claro; verificado en ambos temas.

## Pendientes abiertos como issues

### Tickets y transcripciones

- [ ] Tickets en tiempo real, resumen, búsqueda semántica y acciones desde el panel (cerrar, reclamar, derivar) — [#1](https://github.com/faku-org/hades/issues/1)
- [ ] Visor de transcripciones en el panel con marcadores, referencias a otros tickets, descarga y enlace para staff — [#2](https://github.com/faku-org/hades/issues/2)

### Comunidad, moderación y operación

- [ ] Bienvenida y despedida por canal con imagen y autoroles al entrar — [#3](https://github.com/faku-org/hades/issues/3)
- [ ] Logs por eventos del servidor (mensajes editados/borrados, entradas/salidas, cambios de rol) — [#4](https://github.com/faku-org/hades/issues/4)
- [ ] Sistema de niveles/XP y roles por nivel — [#5](https://github.com/faku-org/hades/issues/5)
- [ ] Recordatorios y mensajes programados — [#6](https://github.com/faku-org/hades/issues/6)
- [ ] Encuestas y sorteos con botones y requisitos de participación — [#7](https://github.com/faku-org/hades/issues/7)
- [ ] Filtros de AutoMod adicionales (enlaces, menciones masivas) con vista previa de coincidencias — [#8](https://github.com/faku-org/hades/issues/8)
- [ ] Deploy Blue/Green de API + bot con systemd y health check — [#10](https://github.com/faku-org/hades/issues/10)

### Calidad

- [ ] Tests de integración del bot con un cliente falso de discord.js — [#9](https://github.com/faku-org/hades/issues/9)
