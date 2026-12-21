# Hades

Bot de Discord en TypeScript con panel web de administración. Sirve para moderar un servidor sin escribir comandos a ciegas: tickets con transcripción, sanciones, AutoMod nativo de Discord, roles por reacción, roles delegados por rango, embeds y comandos personalizados, todo desde un panel que autoguarda.

## Stack

Bun + TypeScript (strict) + Vite + React 19. API con Elysia + GraphQL Yoga + Pothos, SQLite vía `bun:sqlite`, bot con discord.js. Panel con CSS propio sobre tokens por rol (ver `DESIGN.md`), `runeicons-react`, Geist.

## Estructura

- `packages/core/` — base SQLite, tipos, settings, validación de embeds, transcripciones y utilidades compartidas. Tests en `packages/core/tests/`.
- `apps/bot/` — bot de Discord (gateway): tickets, comandos slash, comandos por prefijo, roles por reacción, roles delegados, AutoMod y heartbeat.
- `apps/api/` — API REST + GraphQL, OAuth2 de Discord, modo demo, entrega del panel compilado.
- `apps/web/` — panel web React.

## Empezar

```bash
bun install
cp .env.example .env
```

Con `.env` completo, un solo comando levanta API, panel y bot (con recarga en caliente de API y bot):

```bash
bun run dev
```

- API: `http://localhost:3000` (o `PORT`).
- Panel: `http://localhost:5173` (proxy a la API para `/api`, `/auth`, `/graphql` y `/transcripts`).
- Bot: se conecta si `DISCORD_BOT_TOKEN` está definido; si falta, `bun run dev` arranca solo API y panel y lo avisa.

También podés correr cada parte por separado con `bun run dev:api`, `bun run dev:web` y `bun run dev:bot`.

Sin credenciales de Discord (o con `DEMO_MODE=true`), el modo demo arranca solo y los datos son de ejemplo: el servidor `demo-guild` trae tickets, transcripciones, sanciones, comandos y reglas, y las acciones contra Discord se simulan. Para usar Discord real, completá las credenciales y dejá `DEMO_MODE=false`.

Para probar el build servido por la propia API (un solo proceso):

```bash
bun run build
DEMO_MODE=true PORT=3111 PUBLIC_URL=http://localhost:3111 bun run start
```

## Configurar Discord

1. Creá una aplicación en el Discord Developer Portal y un bot.
2. En **Bot → Privileged Gateway Intents**, activá **Server Members Intent** y **Message Content Intent** (el bot los necesita para roles, tickets y comandos por prefijo).
3. En **OAuth2**, agregá el redirect `${PUBLIC_URL}/auth/callback` y copiá Client ID y Client Secret.
4. Invitá el bot con los permisos que uses (ver más abajo) y definí `DISCORD_BOT_TOKEN`.
5. Completá `.env` (ver `.env.example`), dejá `DEMO_MODE=false` y levantá todo con `bun run dev` (API + panel + bot).

En producción: `bun run build`, `NODE_ENV=production`, `PUBLIC_URL=https://tu-dominio` y `DEMO_MODE=false`. La API sirve `apps/web/dist` y expone `/graphql`, `/auth/*`, `/api/me` y `/transcripts/:id`.

### Permisos sugeridos del bot

Ver canales, gestionar canales, gestionar roles (solo si usás roles por reacción), gestionar mensajes, expulsar miembros, banear miembros, moderar miembros (timeout), leer historial de mensajes y adjuntar archivos (transcripciones por DM).

## Qué incluye

### Panel web

- Sidebar flotante con riel de iconos: al hover se expande con un resorte tras un retraso corto y los iconos no se mueven; el foco por teclado lo abre al instante. En móvil se abre como drawer.
- Todos los selectores son propios (servidor, roles, emojis, color y desplegables de canales/opciones), con teclado y click afuera.
- Guía de inicio de 5 pasos con el `Onboarding` de `@wefaber/ui` (`WeFaber/kit`), visible la primera vez y reabrible desde el icono de ayuda del sidebar.
- Autosave en todos los formularios, tema oscuro/claro y vista previa de Discord compartida.

### Tickets

- Panel publicado desde el panel web con un botón; al tocarlo se abre un modal con asunto y detalle.
- Crea un canal privado por ticket, con mensaje de bienvenida, botones para reclamar, agregar/quitar usuarios y cerrar.
- Al cerrar genera una transcripción HTML, la guarda en SQLite, la envía por DM a quien abrió el ticket (si está activado) y la deja descargable desde el panel.
- Ajustes: categoría, canales de transcripciones y registros, varios roles de staff (buscador con autocompletado y selección múltiple), mensaje de bienvenida, máximo de tickets abiertos por usuario, color de acento con selector propio, textos del modal.

### Moderación

Comandos slash (con permisos y jerarquía comprobadas):

`/ban`, `/kick`, `/timeout`, `/untimeout`, `/warn`, `/warnings`, `/purge`, `/slowmode`, `/lock`, `/unlock`, `/userinfo`, `/serverinfo`, `/amigo`, `/ayuda`.

Cada sanción queda registrada en la base y se ve en el panel (Sanciones).

### AutoMod

Crea, edita y borra reglas nativas de Discord AutoMod desde el panel: palabras clave, presets, límite de menciones, allowlist, bloquear mensaje, canal de alertas, timeout y exenciones. El bot registra las ejecuciones (bloqueos) para mostrarlas en la actividad.

### Roles por reacción

Publicá un mensaje con reacciones unicode o personalizadas del servidor (selector de emojis con búsqueda de los emojis del servidor) mapeadas a uno o varios roles. El bot asigna o quita todos los roles al reaccionar y quitar la reacción.

### Roles delegados

El panel mapea un rol de rango (por ejemplo `Jean`) a un rol que ese rango puede otorgar (por ejemplo `Amigo de Jean`). Quien tiene el rol de rango usa `/amigo dar @usuario` y `/amigo quitar @usuario` en Discord; el bot valida la jerarquía de roles, aplica todas las reglas del miembro y registra cada cambio en la actividad.

### Embeds

Editor con vista previa estilo Discord: contenido, título, descripción, color, autor, footer, imagen, thumbnail y campos (hasta 25). Se envía al canal elegido y queda en el historial.

### Comandos personalizados

Se disparan con el prefijo configurable del servidor (`!nombre` por defecto). Texto obligatorio, embed opcional, borrar el mensaje disparador y variables `{user}`, `{username}`, `{server}`, `{count}`, `{channel}`. Se pueden activar, desactivar, editar y eliminar.

## Contenedor Podman (bot)

El `Containerfile` de la raíz arma la imagen del bot con Bun y SQLite en `/data/hades.db`:

```bash
podman build -t localhost/hades-bot:latest -f Containerfile .
podman run -d --name hades-bot --env-file ~/deploy/env/hades.env \
  -v hades-data:/data localhost/hades-bot:latest
```

En la VPS corre como quadlet de systemd de usuario (`hades-bot.service`) con volumen nombrado `hades-data:/data` y variables en `~/deploy/env/hades.env`; el script de deploy es `~/deploy/hades-bot.sh`.

## Verificación

```bash
bun run typecheck
bun run format
bun run check      # typecheck + oxlint + oxfmt --check + tests + quality + slop
bun test
bun run build
```

`bun run check` es el mismo gate que corre CI (`.github/workflows/checks.yml` llama al workflow reutilizable de `wefaber/.github`).

## Ideas para seguir

- [#1](https://github.com/faku-org/hades/issues/1) Bandeja de tickets en vivo: resumen, búsqueda, acciones de reclamar/cerrar/derivar desde el panel.
- [#2](https://github.com/faku-org/hades/issues/2) Visor de transcripciones dentro del panel, con marcadores, referencias y enlaces para compartir con staff.
- [#3](https://github.com/faku-org/hades/issues/3) Bienvenida y despedida por canal con imagen y autoroles al entrar.
- [#4](https://github.com/faku-org/hades/issues/4) Panel de logs por eventos (mensajes editados/borrados, entradas y salidas, cambios de rol).
- [#5](https://github.com/faku-org/hades/issues/5) Sistema de niveles/XP por actividad y roles por nivel.
- [#6](https://github.com/faku-org/hades/issues/6) Recordatorios y mensajes programados.
- [#7](https://github.com/faku-org/hades/issues/7) Encuestas con botones y sorteo con requisitos de participación.
- [#8](https://github.com/faku-org/hades/issues/8) Filtros de AutoMod adicionales (enlaces, menciones masivas) con vista previa de coincidencias.
- [#9](https://github.com/faku-org/hades/issues/9) Tests de integración del flujo de botones/modales con un cliente falso de discord.js.
- [#10](https://github.com/faku-org/hades/issues/10) Deploy Blue/Green de API + panel + bot con systemd y health check.

## Documentación

- [ARCHITECTURE.md](ARCHITECTURE.md) — forma del sistema, datos, calidad y deploy.
- [DESIGN.md](DESIGN.md) — tema, componentes, pantallas y decisiones visuales.
- [docs/README.md](docs/README.md) — índice de documentación.
