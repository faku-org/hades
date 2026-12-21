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

- Primitivas propias en `apps/web/src/components/ui.tsx`: `Button`, `IconButton`/`.icon-btn`, `Card`, `CardHeader`, `SectionHeader`, `FieldShell` (`FieldShell.tsx`), `TextField`, `TextAreaField`, `Toggle`, `Badge`, `Tabs`, `Banner`, `EmptyState`, `ErrorBlock`, `Skeleton`, `SaveIndicator`, `CopyRow`.
- `components/SelectField.tsx`: desplegable propio (botón `combobox` + `listbox` en portal, teclado completo, flip arriba/abajo y cierre por click afuera); reemplaza todos los `<select>` nativos del panel.
- `components/GuildSwitcher.tsx`: selector de servidor propio (listbox) en el sidebar.
- `components/PanelOnboarding.tsx`: guía de inicio de 5 pasos con `Onboarding` de `@wefaber/ui` (`WeFaber/kit`), visible la primera vez por usuario y reabrible desde el icono de ayuda del sidebar. `kit.css` carga las utilidades de Tailwind sin preflight y los tokens `forest` en una capa para que los tokens propios del panel sigan ganando en ambos temas.
- `components/ColorPicker.tsx` + `lib/color.ts`: selector de color propio (SVG para saturación/brillo y tono, hex, sugeridos), en lugar de `input[type=color]`.
- `components/RoleCombobox.tsx`: combobox de roles con búsqueda, selección múltiple, chips y confirmación («Listo»/Enter).
- `components/EmojiPicker.tsx` (`EmojiField`): campo de emoji con selector de emojis unicode por categoría y emojis personalizados del servidor.
- `components/DiscordPreview.tsx`: vista previa de mensaje de Discord (contenido, embed con color, campos y botón) usada en Paneles, Embeds, Comandos y Roles; el avatar usa el escudo de Hades.
- `components/MessageCard.tsx`: tarjeta de mensaje de Discord (autor, hora, adjuntos, embeds) compartida por la vista de mensajes de tickets y el visor de transcripciones.
- Iconos: `runeicons-react` únicamente.
- Cada campo tiene `<label>` asociado (`htmlFor`/`aria-label`); los mensajes de error se anuncian con `aria-live="assertive"` y `aria-atomic="true"`.

## Pantallas

- **Landing** (`Landing.tsx`): tarjeta única con propuesta, botón «Probar en modo demo» (o «Entrar con Discord») y cuatro features.
- **Panel** (`Panel.tsx`): sidebar flotante y redondeada en escritorio, colapsada a iconos centrados (72 px) y expandida a 252 px con los iconos en la misma posición; al hover abre tras 220 ms y cierra tras 240 ms, el foco abre al instante y la apertura usa un resorte (`useSpring` de `motion` sobre `--rail-width`, con salto instantáneo en `prefers-reduced-motion`). Drawer con scrim en móvil; topbar con migas, estado del bot y menú móvil; botón de ayuda que reabre la guía de inicio.
- Secciones (una por archivo en `sections/`): Resumen, Configuración de tickets (pestañas Canales / Textos y apariencia / Comportamiento), Paneles, Bandeja, Transcripciones, Sanciones, AutoMod, Logs, Bienvenida, Niveles, Programados, Encuestas y sorteos, Roles por reacción, Roles delegados, Embeds, Comandos personalizados.
- Bandeja: cards de resumen, búsqueda con debounce, polling cada 5 s y panel de detalle con mensajes y acciones explícitas (Reclamar / Derivar / Cerrar con confirmación).
- Transcripciones: dos paneles (lista + visor); el visor muestra los mensajes con sus marcas por índice, notas, referencias cruzadas, compartir con vencimiento, «Abrir original» y «Descargar».
- AutoMod: disparador «Enlaces» (se mapea a palabras clave de dominios e invitaciones en Discord) y card de vista previa de coincidencias antes de publicar.
- Bienvenida (pestañas Bienvenida / Despedida / Autoroles), Logs (filtros por tipo, texto y fecha), Niveles (Ajustes / Roles por nivel / Ranking), Programados (lista + alta con `datetime-local` a ISO UTC) y Encuestas y sorteos (pestañas Encuestas / Sorteos con resultados y acciones de cierre).
- **Autosave**: `useAutosave` (debounce 600 ms) con estado visible Guardando… / Guardado / error con botón Reintentar. Si la conexión se cae, el borrador queda en el formulario y se reenvía solo al volver `online`. Los botones explícitos solo existen para acciones: publicar panel, enviar embed, crear/borrar regla, crear/eliminar comando, eliminar rol por reacción.
- Toasts de éxito/error apilados abajo a la derecha / arriba en móvil.
- Resumen: mini-cards de igual altura y la card del gráfico iguala la altura de la actividad reciente (el gráfico crece con `flex: 1`).

## Movimiento

- Transiciones cortas (120–240 ms) solo de color, opacidad y transform; la expansión del sidebar y el cambio de paso de la guía usan resortes de `motion`; `prefers-reduced-motion` desactiva animaciones.
- El indicador de guardado y los skeletons (`skeleton-pulse`) son las únicas animaciones ambientales.

## Decisiones y reglas silenciadas

`apps/web/wefaber-quality.config.ts` y `wefaber-quality.config.ts` en la raíz silencian con motivo: `tokens/ad-hoc-color` (colores hex que elige el usuario y paleta fija de la vista previa de Discord/embeds), `kiss/long-function`, `kiss/complexity`, `kiss/deep-nesting`, `cohesion/large-file`, `cohesion/many-exports`, `dry/duplicate-block` y `dry/magic-number`. `wefaber-slop` corre en 0 y `audit` en la raíz termina en 0.

## Decisiones abiertas

- Migrar el resto de las primitivas propias a `@wefaber/ui` cuando el kit cubra los componentes de formulario usados acá (hoy se usa `Onboarding` del kit).
- Agregar capturas de antes/después al PR cuando exista remoto.
