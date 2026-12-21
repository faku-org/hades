# Hades

Bot de Discord en TypeScript con panel web de administración. Sirve para moderar y hacer crecer un servidor sin escribir comandos a ciegas: tickets en vivo con transcripciones anotables, sanciones, AutoMod nativo con vista previa, roles por reacción, roles delegados por rango, bienvenida con autoroles, logs de eventos, niveles con roles, mensajes programados, encuestas y sorteos, embeds y comandos personalizados, todo desde un panel que autoguarda.

## Stack

Bun + TypeScript (strict) + Vite + React 19. API con Elysia + GraphQL Yoga + Pothos, SQLite vía `bun:sqlite`, bot con discord.js. Panel con CSS propio sobre tokens por rol (ver `DESIGN.md`), `runeicons-react`, Geist.

## Estructura

- `packages/core/` — base SQLite, tipos, settings, validación de embeds, transcripciones, features (tickets, logs, niveles, programados, encuestas/sorteos, vista previa de AutoMod) y utilidades compartidas. Tests en `packages/core/tests/`.
- `apps/bot/` — bot de Discord (gateway): tickets, comandos slash, comandos por prefijo, roles por reacción, roles delegados, AutoMod, bienvenida/despedida, logs, niveles, programados, encuestas/sorteos y heartbeat. Tests de integración con cliente falso en `apps/bot/tests/`.
- `apps/api/` — API REST + GraphQL, OAuth2 de Discord, modo demo, entrega del panel compilado y enlaces públicos de transcripciones compartidas.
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
- Secciones: Resumen, Configuración de tickets, Paneles, Bandeja, Transcripciones, Sanciones, AutoMod, Logs, Bienvenida, Niveles, Programados, Encuestas y sorteos, Roles por reacción, Roles delegados, Embeds y Comandos.

### Tickets

- Panel publicado desde el panel web con un botón; al tocarlo se abre un modal con asunto y detalle.
- Crea un canal privado por ticket, con mensaje de bienvenida, botones para reclamar, agregar/quitar usuarios y cerrar.
- Al cerrar genera una transcripción HTML, guarda los mensajes en SQLite, la envía por DM a quien abrió el ticket (si está activado) y la deja descargable desde el panel.
- **Bandeja en vivo**: resumen (total, sin reclamar, reclamados, cerrados, últimos 7 días), polling cada 5 s, búsqueda semántica sobre asuntos y mensajes, vista de mensajes y acciones de reclamar, cerrar y derivar desde el panel con reflejo en Discord.
- **Transcripciones**: visor embebido con los mensajes, marcadores/notas por mensaje, referencias cruzadas a otros tickets, descarga del HTML y enlace público con vencimiento para compartir con staff.
- Ajustes: categoría, canales de transcripciones y registros, varios roles de staff (buscador con autocompletado y selección múltiple), mensaje de bienvenida, máximo de tickets abiertos por usuario, color de acento con selector propio, textos del modal.

### Moderación

Comandos slash (con permisos y jerarquía comprobadas):

`/ban`, `/kick`, `/timeout`, `/untimeout`, `/warn`, `/warnings`, `/purge`, `/slowmode`, `/lock`, `/unlock`, `/userinfo`, `/serverinfo`, `/amigo`, `/ayuda`.

Cada sanción queda registrada en la base y se ve en el panel (Sanciones).

### AutoMod

Crea, edita y borra reglas nativas de Discord AutoMod desde el panel: palabras clave, presets, límite de menciones, bloqueo de enlaces e invitaciones, allowlist, bloquear mensaje, canal de alertas, timeout y exenciones. Incluye vista previa de coincidencias antes de publicar una regla (`previewAutoMod`) y el bot registra las ejecuciones en la actividad y en los logs de eventos.

### Roles por reacción

Publicá un mensaje con reacciones unicode o personalizadas del servidor (selector de emojis con búsqueda de los emojis del servidor) mapeadas a uno o varios roles. El bot asigna o quita todos los roles al reaccionar y quitar la reacción.

### Roles delegados

El panel mapea un rol de rango (por ejemplo `Jean`) a un rol que ese rango puede otorgar (por ejemplo `Amigo de Jean`). Quien tiene el rol de rango usa `/amigo dar @usuario` y `/amigo quitar @usuario` en Discord; el bot valida la jerarquía de roles, aplica todas las reglas del miembro y registra cada cambio en la actividad. En Centrum quedaron configurados Faku, Jean, Pablo, Lauti y Tiza con sus roles `Amigo de X`.

### Bienvenida, logs y comunidad

- **Bienvenida y despedida**: canal, mensaje con `{user}`/`{username}`/`{server}`/`{count}`, color, imagen opcional y autoroles configurables al entrar. El bot envía el embed y asigna los autoroles por debajo de su rol más alto.
- **Logs de eventos**: mensajes editados y borrados, entradas, salidas y cambios de rol; se guardan en SQLite y el panel los filtra por tipo, texto y fecha. Los embeds al canal de logs se activan con `eventLogsEnabled`.
- **Niveles/XP**: XP por mensaje con cooldown anti-spam, niveles calculados (`100 × nivel²` XP), anuncio de subida, roles automáticos por nivel y ranking en el panel.
- **Mensajes programados**: se crean desde el panel con canal, texto, embed opcional, color y fecha/hora en zona local; el bot los envía aunque el panel esté cerrado y marca el estado (`pending`, `sent`, `cancelled`, `failed`).
- **Encuestas y sorteos**: el panel crea la encuesta (2–5 opciones, voto múltiple o anónimo, cierre opcional) o el sorteo (premio, ganadores, rol y nivel mínimo); el bot publica el mensaje con botones, cuenta votos o participaciones, valida requisitos y sortea al cerrar.
- **Tests de integración del bot**: un cliente falso de discord.js (`apps/bot/tests/fakeDiscord.ts`) simula interacciones, mensajes y reacciones para probar tickets, comandos, roles, encuestas, sorteos, niveles, programados y logs dentro de `bun run check`.

### Embeds

Editor con vista previa estilo Discord: contenido, título, descripción, color, autor, footer, imagen, thumbnail y campos (hasta 25). Se envía al canal elegido y queda en el historial.

### Comandos personalizados

Se disparan con el prefijo configurable del servidor (`!nombre` por defecto). Texto obligatorio, embed opcional, borrar el mensaje disparador y variables `{user}`, `{username}`, `{server}`, `{count}`, `{channel}`. Se pueden activar, desactivar, editar y eliminar.

## Deploy (GitHub Actions → VPS)

Cada push a `main` ejecuta `.github/workflows/deploy.yml` en el runner self-hosted de `faku-org` en la VPS: instala con Bun, corre `bun run check`, buildea el panel y llama a `~/deploy/hades-bot.sh` y `~/deploy/hades-api.sh` con el SHA del commit.

- **Bot**: imagen `localhost/hades-bot` (`Containerfile`) desde el SHA, quadlet `hades-bot.service` con volumen `hades-data:/data`; verifica en los logs que se conectó a Discord y si no, vuelve al tag anterior.
- **API + panel (solo tailnet)**: imagen `localhost/hades-api` (`Containerfile.api`), slots Blue/Green en `127.0.0.1:3091` y `127.0.0.1:3092` como unidades de sistema `hades-api@blue`/`green`; Nginx loopback en `127.0.0.1:3090` apunta al slot activo y Tailscale Serve lo publica únicamente en el tailnet en `https://vps-wefaber.tail7f613b.ts.net:8446/`. Sin dominio público, DNS ni certificado público. Health check real de `/health` y `/` por la URL Tailscale antes de confirmar el deploy, con el slot anterior como rollback.
- Variables en `/home/hermes/deploy/env/hades.env` (nunca en el repo). Guía completa en [docs/deploy.md](docs/deploy.md). Disparo manual: `gh workflow run deploy.yml -R faku-org/hades --ref main`. Para el login OAuth hay que registrar `https://vps-wefaber.tail7f613b.ts.net:8446/auth/callback` en el Discord Developer Portal.

## Verificación

```bash
bun run typecheck
bun run format
bun run check      # typecheck + oxlint + oxfmt --check + tests + quality + slop
bun test
bun run build
```

`bun run check` es el mismo gate que corre CI (`.github/workflows/checks.yml` llama al workflow reutilizable de `wefaber/.github`).

## Estado

Los issues [#1](https://github.com/faku-org/hades/issues/1) a [#12](https://github.com/faku-org/hades/issues/12) quedaron implementados en la v0.2.0. El detalle de cada uno y su verificación está en [docs/fixes-2026-12-20-v0.2.0/README.md](docs/fixes-2026-12-20-v0.2.0/README.md).

Nota operativa de Centrum: el rol `Hades` tiene que estar por encima de `Avisos` y de los roles `Amigo de X` en la jerarquía de Discord para que el bot pueda asignarlos (Discord no permite que un bot asigne roles de posición igual o superior a su rol más alto).

## Documentación

- [ARCHITECTURE.md](ARCHITECTURE.md) — forma del sistema, datos, calidad y deploy.
- [DESIGN.md](DESIGN.md) — tema, componentes, pantallas y decisiones visuales.
- [docs/README.md](docs/README.md) — índice de documentación.
