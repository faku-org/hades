# hades — Design

Extiende el diseño de la casa WeFaber (`~/.claude/standards/DESIGN.md`). Una capa inferior solo acota; lo específico del producto va acá.

## Identidad y tema

- Tema oscuro por defecto (`[data-theme='dark']`) y claro en `[data-theme='light']`; el toggle está en el sidebar y persiste en `localStorage`.
- Acento lima `#b7f36b` sobre superficies verde-carbón (`--bg: #0d1110`, `--surface: #141a18`, `--surface-2: #1a221f`). El tema claro usa neutros verde-gris (`--bg: #edf2ef`), no blanco puro.
- Roles de color en `apps/web/src/styles.css`: `--bg` (canvas), `--surface`/`--surface-2`/`--surface-3`, `--border`, `--border-strong`, `--text`, `--text-muted`, `--text-faint`, `--accent`, `--accent-soft`, `--accent-border`, `--on-accent`, `--danger`, `--warning`, `--success`, `--info` (cada uno con su `-soft`).
- Tipografía Geist Variable y Geist Mono (Fontsource, self-hosted). `font-variant-numeric: tabular-nums` en métricas y tablas.
- Z-index centralizado en `--z-topbar`, `--z-scrim`, `--z-sidebar`, `--z-toast`.
- Sin glass/blur, sin glows radiales, sin gradientes decorativos, alturas con `dvh`.

## Componentes

- Primitivas propias en `apps/web/src/components/ui.tsx`: `Button`, `IconButton`/`.icon-btn`, `Card`, `CardHeader`, `SectionHeader`, `FieldShell`, `TextField`, `TextAreaField`, `SelectField`, `Toggle`, `Badge`, `Tabs`, `Banner`, `EmptyState`, `ErrorBlock`, `Skeleton`, `SaveIndicator`, `CopyRow`.
- `components/GuildSwitcher.tsx`: selector de servidor propio (listbox) en el sidebar.
- `components/ColorPicker.tsx` + `lib/color.ts`: selector de color propio (SVG para saturación/brillo y tono, hex, sugeridos), en lugar de `input[type=color]`.
- `components/RoleCombobox.tsx`: combobox de roles con búsqueda, selección múltiple, chips y confirmación («Listo»/Enter).
- `components/EmojiPicker.tsx` (`EmojiField`): campo de emoji con selector de emojis unicode por categoría y emojis personalizados del servidor.
- `components/DiscordPreview.tsx`: vista previa de mensaje de Discord (contenido, embed con color, campos y botón) usada en Paneles, Embeds, Comandos y Roles; el avatar usa el escudo de Hades.
- Iconos: `runeicons-react` únicamente.
- Cada campo tiene `<label>` asociado (`htmlFor`/`aria-label`); los mensajes de error usan `role="alert"`.

## Pantallas

- **Landing** (`Landing.tsx`): tarjeta única con propuesta, botón «Probar en modo demo» (o «Entrar con Discord») y cuatro features.
- **Panel** (`Panel.tsx`): sidebar flotante y redondeada en escritorio, colapsada a iconos (72 px) y se expande al hover/focus a 252 px; drawer con scrim en móvil; topbar con migas, estado del bot y menú móvil.
- Secciones (una por archivo en `sections/`): Resumen, Configuración de tickets (pestañas Canales / Textos y apariencia / Comportamiento), Paneles, Bandeja, Transcripciones, Sanciones, AutoMod, Roles por reacción, Embeds, Comandos personalizados.
- **Autosave**: `useAutosave` (debounce 600 ms) con estado visible Guardando… / Guardado / error con botón Reintentar. Si la conexión se cae, el borrador queda en el formulario y se reenvía solo al volver `online`. Los botones explícitos solo existen para acciones: publicar panel, enviar embed, crear/borrar regla, crear/eliminar comando, eliminar rol por reacción.
- Toasts de éxito/error apilados abajo a la derecha / arriba en móvil.
- Resumen: mini-cards de igual altura y la card del gráfico iguala la altura de la actividad reciente (el gráfico crece con `flex: 1`).

## Movimiento

- Transiciones cortas (120–240 ms) solo de color, opacidad y transform; `prefers-reduced-motion` desactiva animaciones.
- El indicador de guardado y los skeletons (`skeleton-pulse`) son las únicas animaciones ambientales.

## Decisiones y reglas silenciadas

`apps/web/wefaber-quality.config.ts` silencia con motivo: `tokens/ad-hoc-color` (colores hex que elige el usuario y paleta fija de la vista previa de Discord), `kiss/long-function`, `kiss/complexity`, `kiss/deep-nesting`, `cohesion/large-file`, `cohesion/many-exports`, `dry/duplicate-block` y `dry/magic-number`. `wefaber-slop` corre en 0.

## Decisiones abiertas

- Migrar el panel a `@wefaber/tokens` y `@wefaber/ui` cuando el diseño de la casa cubra el tema oscuro/claro y los componentes de formulario usados acá.
- Agregar capturas de antes/después al PR cuando exista remoto.
