# Fixes — 2026-12-20 — v0.1.3

Sin issues de GitHub todavía: el repo `faku-org/hades` no existe en remoto. Cuando se cree, cada ítem se convierte en issue y se referencia acá.

## Bugs

- [x] **«El ingreso venció. Intentá de nuevo.»** — `oauthRedirect` no guardaba el `state` en `oauth_states`, así que `consumeOAuthState` siempre fallaba. Ahora se persiste con `createOAuthState`, se quitó `prompt=none` y se loguea el rechazo del canje del código. Verificado con `/auth/login` + callback (state válido se consume una sola vez, repetido da vencido).
- [x] **«No se pudo cargar — Discord rechazó la operación: Invalid Form Body»** — una sesión demo seguía válida al pasar a `DEMO_MODE=false` y mandaba IDs `demo-guild` a la API real de Discord. `sessionFromRequest` ahora rechaza sesiones demo fuera de modo demo. Además `DiscordApiError` incluye el detalle de `errors` (campo y motivo). Verificado: sesión demo da 401 en modo real y 200 en demo.

## Resumen

Verificado en Edge headless contra el build servido por la API en modo demo (login demo, autosave persistente, secciones, tema claro y móvil), más `bun run check` y `bun test` (12 tests).

## Diseño

- [x] **Altura distinta en mini-cards del Resumen** — `.grid-two` y `.grid-dashboard` ahora estiran (`align-items: stretch`); «Comunidad» y «Hades» miden lo mismo (93 px).
- [x] **Hueco entre el gráfico y la lista de actividad** — la card del gráfico y la de actividad comparten altura (589 px) y el gráfico crece con `flex: 1`.
- [x] **Selector de servidor nativo** — reemplazado por `GuildSwitcher` propio (botón con icono, listbox, teclado y click afuera), integrado al sidebar colapsado.
- [x] **Selector de color tipo JobIt** — `ColorPicker` propio con área saturación/brillo, tono, hex y swatches sugeridos (sin `input[type=color]`), usado en Configuración, Paneles, Embeds y Roles por reacción. Implementado con SVG para los gradientes de color.
- [x] **Sidebar flotante, redondeada, colapsada a iconos y despliegue al hover** — rail de 72 px con radio 24, se expande a 252 px al hover/focus-within, iconos centrados y `display: none` en etiquetas para no desbordar; móvil conserva el drawer.

## Mejoras

- [x] **Elegir rol escribiendo, con autocompletado, confirmación y multi select** — `RoleCombobox` en Configuración → Roles de staff y en cada fila de Roles por reacción. Soporta varios roles de staff (columna `ticket_staff_role_ids` con migración desde `ticket_staff_role_id`).
- [x] **El preview de Discord debe usar el icono del bot** — avatar `dc-avatar` con el escudo de Hades en lugar de la letra «C».
- [x] **Abrir el modal de emojis y ver los emojis del servidor** — `EmojiField`: selector con búsqueda de emojis del servidor (desde `GET /guilds/:id/emojis`), categorías de emojis unicode y campo editable para pegar uno propio.
- [x] **El botón de elegir rol de roles por reacción debe ser multiselect** — cada reacción puede asignar varios roles (`roleIds`, columna `reaction_roles.role_ids` con migración). El bot recorre todos los roles al reaccionar y al quitar la reacción.
- [ ] **Tickets en tiempo real, resumen, búsqueda semántica y acciones desde el panel (cerrar, reclamar, derivar)** — pendiente ([#1](https://github.com/faku-org/hades/issues/1)). Requiere polling/SSE, búsqueda sobre mensajes, operaciones REST de ticket (transcripción, borrado de canal, derivar) y UI en la Bandeja.
- [ ] **Transcripción dentro del panel con marcadores, referencias a otros tickets, descarga y compartir con staff** — pendiente ([#2](https://github.com/faku-org/hades/issues/2)). Requiere visor embebido, notas por mensaje, tokens de enlace para staff y descarga directa.
