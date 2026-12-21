# hades — Architecture

Extiende la arquitectura interna de WeFaber (`~/.claude/standards/ARCHITECTURE.md`). Acá van solo los detalles del proyecto y las desviaciones; una desviación necesita un ADR en `docs/adr/`.

## Propósito y alcance

Hades administra un servidor de Discord desde un panel web: tickets, moderación, AutoMod, roles por reacción, embeds y comandos personalizados. Lo usan dueños y staff de servidores que invitan al bot y entran con Discord.

Fuera de alcance por ahora: multi-tenant con facturación, bots shardeados, automatizaciones fuera de Discord.

## Forma del sistema

Monorepo Bun con workspaces:

- **`packages/core`** — `bun:sqlite` (schema, migraciones simples, repos), settings por servidor, tipos, validación/normalización de embeds, constructor de transcripciones HTML, utilidades de comandos/duraciones/emojis, features de tickets/logs/niveles/programados/encuestas/sorteos/AutoMod (`features.ts`) y tests.
- **`apps/bot`** — cliente discord.js con gateway. Registra comandos slash por servidor, escucha interacciones y mensajes para tickets, comandos por prefijo, roles por reacción, roles delegados, AutoMod, bienvenida/despedida con autoroles, logs de eventos, niveles/XP, mensajes programados y encuestas/sorteos con botones. Escribe un latido (`bot_status`) en SQLite. Tests de integración con cliente falso en `apps/bot/tests/`.
- **`apps/api`** — shell Elysia con GraphQL Yoga + Pothos. Expone `/graphql`, `/auth/*` (OAuth2 de Discord), `/api/me`, `/transcripts/:id` (con sesión y `?download=1`), `/transcripts/share/:token` (enlace público con vencimiento), `/health` y sirve `apps/web/dist`. Habla con Discord por REST (`RestDiscord`) o simula con `DemoDiscord` en modo demo.
- **`apps/web`** — panel Vite + React 19. Un solo nivel de menú lateral con 16 secciones agrupadas; datos por GraphQL (`fetch` + cookie de sesión), polling en secciones en vivo (`useQuery` con `pollMs`).

Bot y API comparten el mismo archivo SQLite (`DATABASE_PATH`). El bot es el único que mantiene el gateway; la API nunca abre una conexión de gateway.

## Autenticación y permisos

- OAuth2 con scopes `identify guilds`. Sesiones opacas guardadas en la tabla `sessions`; cookie `hades_session` HttpOnly, SameSite=Lax; cookie `hades_oauth_state` para CSRF.
- Un servidor es administrable si el usuario es dueño, tiene Manage Guild o Administrator, y el bot está presente.
- El `state` de OAuth se guarda en `oauth_states` (un solo uso, 10 minutos) además de la cookie `hades_oauth_state`. Las sesiones demo se rechazan cuando `demoMode` está apagado.
- `RestDiscord` traduce `errors` de Discord (por ejemplo `Invalid Form Body`) a mensajes con campo y motivo.
- En desarrollo sin credenciales, `/auth/demo` crea una sesión del usuario y servidor demo. `DEMO_MODE` se fuerza a `false` en producción salvo `ALLOW_DEMO_IN_PRODUCTION=true`.

## Mapa de directorios

```text
packages/core/src/     db.ts, features.ts, embeds.ts, transcript.ts, types.ts, utils.ts, index.ts
packages/core/tests/   tests unitarios (bun test)
apps/bot/src/          index.ts, runtime.ts, commands.ts, tickets.ts, customCommands.ts, reactionRoles.ts, delegatedRoles.ts, automod.ts, welcome.ts, logs.ts, levels.ts, scheduler.ts, polls.ts
apps/bot/tests/        cliente falso de discord.js y tests de integración
apps/api/src/          index.ts, config.ts, auth.ts, discord.ts, schema.ts, seed.ts, fixtures.ts
apps/web/src/          App.tsx, Landing.tsx, Panel.tsx, PanelContext.tsx, sections/, components/, lib/, styles.css
apps/web/public/       favicon.svg
tools/dev.ts           runner de `bun run dev` (API + web + bot con prefijos y limpieza del árbol)
docs/                  índice de documentación, guía de deploy y ADRs
fixes/                 anotaciones del overlay de desarrollo
```

## Datos y privacidad

SQLite local (`./data/hades.db` por defecto) con: `guild_settings`, `tickets`, `ticket_messages`, `transcripts`, `transcript_markers`, `transcript_references`, `transcript_shares`, `warnings`, `mod_cases`, `custom_commands`, `delegated_roles`, `embed_messages`, `ticket_panels`, `reaction_role_groups`, `reaction_roles`, `event_logs`, `member_levels`, `level_roles`, `scheduled_messages`, `polls`, `poll_votes`, `giveaways`, `giveaway_entries`, `sessions`, `bot_status`, `activity`.

- Migraciones simples al abrir la base (`openDb`): columnas multirrol (`guild_settings.ticket_staff_role_ids`, `reaction_roles.role_ids`) y de comunidad/logs/niveles en `guild_settings` (`welcome_*`, `goodbye_*`, `auto_role_ids`, `event_logs_enabled`, `levels_*`). Las tablas nuevas se crean con `CREATE TABLE IF NOT EXISTS`.
- Las transcripciones contienen mensajes de tickets y quedan en SQLite; se sirven con sesión que administra el servidor, para descarga con `?download=1`, o mediante un token de `transcript_shares` con vencimiento (1–30 días).
- La API y el bot comparten el volumen `hades-data:/data` en la VPS para el mismo archivo SQLite en WAL.
- Los tokens y secretos viven en `.env` fuera del repo (server side: `~/deploy/env/`). Nunca se commitean.
- El modo demo usa datos ficticios y no toca la API de Discord.

## Calidad

- `bun run check` corre typecheck (los cinco workspaces), oxlint (`@wefaber/config`), oxfmt `--check`, tests, `wefaber-quality --max-issues 0` y `wefaber-slop --max-slop 15`.
- `wefaber-quality.config.ts` en la raíz y `apps/web/wefaber-quality.config.ts` silencian las mismas reglas con motivo (colores elegidos por el usuario, tamaño de secciones, duplicados de formularios); ver `DESIGN.md`.
- Tests unitarios en `packages/core/tests/` (core + features) y tests de integración del bot en `apps/bot/tests/` con un cliente falso de discord.js (tickets, comandos, roles, encuestas/sorteos, niveles, programados, bienvenida y logs).
- QA con navegador real (Edge headless) sobre el build servido por la API en modo demo: secciones nuevas, búsqueda de tickets, visor de transcripciones, ranking y vista previa de AutoMod sin errores de página ni de GraphQL.

## Deploy

Remoto: `faku-org/hades` en GitHub (público), rama principal `main`. Un push a `main` dispara `.github/workflows/deploy.yml` en el runner self-hosted de `faku-org` en la VPS: `bun install --frozen-lockfile`, `bun run check`, `bun run build`, y los scripts `/home/hermes/deploy/hades-bot.sh` y `/home/hermes/deploy/hades-api.sh` con el SHA.

- **Bot**: imagen `localhost/hades-bot` (`Containerfile`) como quadlet `hades-bot.service` (systemd de usuario) con volumen `hades-data:/data` y env `/home/hermes/deploy/env/hades.env`; verifica en logs `[bot] Conectado como` antes de confirmar y vuelve al tag anterior si falla.
- **API + panel (solo tailnet)**: imagen `localhost/hades-api` (`Containerfile.api`), slots Blue/Green en `127.0.0.1:3091` (blue) y `127.0.0.1:3092` (green) como unidades de sistema `hades-api@blue`/`hades-api@green`. Nginx escucha solo en `127.0.0.1:3090` y hace proxy al slot activo mediante `/etc/nginx/snippets/hades-api-upstream.conf`; Tailscale Serve publica ese proxy únicamente en el tailnet en `https://vps-wefaber.tail7f613b.ts.net:8446/` (puerto 8446, TLS de Tailscale). No hay dominio público, DNS ni certificado público de Hades. El script levanta el slot ocioso, espera `/health` 200, cambia el upstream y recarga Nginx solo si el health check real (slot, proxy loopback y URL Tailscale) pasa; si falla, detiene el slot nuevo y el anterior sigue sirviendo (`hades-api.sh rollback` cambia de slot sin rebuild).

## Desviaciones de los estándares de la casa

- **UI mixta con el kit de la casa**: el panel usa tokens CSS propios en `apps/web/src/styles.css` y primitivas propias en `apps/web/src/components/`, con Geist self-hosteado vía Fontsource. `@wefaber/ui` se usa para `Onboarding` (guía de inicio); `apps/web/src/kit.css` carga las utilidades de Tailwind sin preflight y los tokens `forest` en `@layer(theme)` para que los tokens propios del panel ganen en tema oscuro y claro.
- **TypeScript `^7.1.2`** en la raíz (el scaffold de la casa pinea `~6.0.3` por la API clásica del compiler). `wefaber-quality` corre hoy sin problemas con TS 7; si una actualización lo rompe, volver a `~6.0.3`.
- **Sin runner de deploy todavía**: el repo tiene remoto, pero el workflow de deploy automático (API + panel + bot con Blue/Green) aún no está armado.
