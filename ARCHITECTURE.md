# hades — Architecture

Extiende la arquitectura interna de WeFaber (`~/.claude/standards/ARCHITECTURE.md`). Acá van solo los detalles del proyecto y las desviaciones; una desviación necesita un ADR en `docs/adr/`.

## Propósito y alcance

Hades administra un servidor de Discord desde un panel web: tickets, moderación, AutoMod, roles por reacción, embeds y comandos personalizados. Lo usan dueños y staff de servidores que invitan al bot y entran con Discord.

Fuera de alcance por ahora: multi-tenant con facturación, bots shardeados, automatizaciones fuera de Discord.

## Forma del sistema

Monorepo Bun con workspaces:

- **`packages/core`** — `bun:sqlite` (schema, migraciones simples, repos), settings por servidor, tipos, validación/normalización de embeds, constructor de transcripciones HTML, utilidades de comandos/duraciones/emojis y tests.
- **`apps/bot`** — cliente discord.js con gateway. Registra comandos slash por servidor, escucha interacciones y mensajes para tickets, comandos por prefijo, roles por reacción y eventos de AutoMod. Escribe un latido (`bot_status`) en SQLite.
- **`apps/api`** — shell Elysia con GraphQL Yoga + Pothos. Expone `/graphql`, `/auth/*` (OAuth2 de Discord), `/api/me`, `/transcripts/:id` (con sesión), `/health` y sirve `apps/web/dist`. Habla con Discord por REST (`RestDiscord`) o simula con `DemoDiscord` en modo demo.
- **`apps/web`** — panel Vite + React 19. Un solo nivel de menú lateral con diez secciones; datos por GraphQL (`fetch` + cookie de sesión).

Bot y API comparten el mismo archivo SQLite (`DATABASE_PATH`). El bot es el único que mantiene el gateway; la API nunca abre una conexión de gateway.

## Autenticación y permisos

- OAuth2 con scopes `identify guilds`. Sesiones opacas guardadas en la tabla `sessions`; cookie `hades_session` HttpOnly, SameSite=Lax; cookie `hades_oauth_state` para CSRF.
- Un servidor es administrable si el usuario es dueño, tiene Manage Guild o Administrator, y el bot está presente.
- El `state` de OAuth se guarda en `oauth_states` (un solo uso, 10 minutos) además de la cookie `hades_oauth_state`. Las sesiones demo se rechazan cuando `demoMode` está apagado.
- `RestDiscord` traduce `errors` de Discord (por ejemplo `Invalid Form Body`) a mensajes con campo y motivo.
- En desarrollo sin credenciales, `/auth/demo` crea una sesión del usuario y servidor demo. `DEMO_MODE` se fuerza a `false` en producción salvo `ALLOW_DEMO_IN_PRODUCTION=true`.

## Mapa de directorios

```text
packages/core/src/     db.ts, embeds.ts, transcript.ts, types.ts, utils.ts, index.ts
packages/core/tests/   tests unitarios (bun test)
apps/bot/src/          index.ts, runtime.ts, commands.ts, tickets.ts, customCommands.ts, reactionRoles.ts, delegatedRoles.ts, automod.ts
apps/api/src/          index.ts, config.ts, auth.ts, discord.ts, schema.ts, seed.ts, fixtures.ts
apps/web/src/          App.tsx, Landing.tsx, Panel.tsx, PanelContext.tsx, sections/, components/, lib/, styles.css
apps/web/public/       favicon.svg
tools/dev.ts           runner de `bun run dev` (API + web + bot con prefijos y limpieza del árbol)
docs/                  índice de documentación y ADRs
fixes/                 anotaciones del overlay de desarrollo
```

## Datos y privacidad

SQLite local (`./data/hades.db` por defecto) con: `guild_settings`, `tickets`, `ticket_messages`, `transcripts`, `warnings`, `mod_cases`, `custom_commands`, `delegated_roles`, `embed_messages`, `ticket_panels`, `reaction_role_groups`, `reaction_role_entries`, `automod_rules`, `sessions`, `bot_status`, `activity`.

- Migraciones simples al abrir la base (`openDb`): agrega `guild_settings.ticket_staff_role_ids` (lista JSON de roles de staff, con backfill desde `ticket_staff_role_id`) y `reaction_roles.role_ids` (lista JSON de roles por emoji, con backfill desde `role_id`).
- Las transcripciones contienen mensajes de tickets y quedan en SQLite; se sirven solo con sesión que administra el servidor.
- Los tokens y secretos viven en `.env` fuera del repo (server side: `~/deploy/env/`). Nunca se commitean.
- El modo demo usa datos ficticios y no toca la API de Discord.

## Calidad

- `bun run check` corre typecheck (los cuatro workspaces), oxlint (`@wefaber/config`), oxfmt `--check`, tests, `wefaber-quality --max-issues 0` y `wefaber-slop --max-slop 15`.
- `apps/web/wefaber-quality.config.ts` silencia reglas con motivo (colores elegidos por el usuario, tamaño de secciones, duplicados de formularios); ver `DESIGN.md`.
- Tests unitarios en `packages/core/tests/core.test.ts` cubren duraciones, utilidades, normalización de embeds, transcripciones y repos SQLite.
- Smoke/QA con navegador real (Edge headless) sobre el build servido por la API en modo demo.

## Deploy

Remoto: `faku-org/hades` en GitHub (público), rama principal `main`. El bot corre en la VPS dentro de un contenedor Podman rootless (`localhost/hades-bot:latest`, `Containerfile` en la raíz) como quadlet de systemd de usuario (`hades-bot.service`), con volumen nombrado `hades-data:/data`, variables en `/home/hermes/deploy/env/hades.env` y script `/home/hermes/deploy/hades-bot.sh` que hace fetch, build y restart. La API y el panel todavía no están desplegados en la VPS; falta el workflow de deploy con runner de la org, Blue/Green y health check real de `/health` y del panel ([#10](https://github.com/faku-org/hades/issues/10)).

## Desviaciones de los estándares de la casa

- **UI mixta con el kit de la casa**: el panel usa tokens CSS propios en `apps/web/src/styles.css` y primitivas propias en `apps/web/src/components/`, con Geist self-hosteado vía Fontsource. `@wefaber/ui` se usa para `Onboarding` (guía de inicio); `apps/web/src/kit.css` carga las utilidades de Tailwind sin preflight y los tokens `forest` en `@layer(theme)` para que los tokens propios del panel ganen en tema oscuro y claro.
- **TypeScript `^7.1.2`** en la raíz (el scaffold de la casa pinea `~6.0.3` por la API clásica del compiler). `wefaber-quality` corre hoy sin problemas con TS 7; si una actualización lo rompe, volver a `~6.0.3`.
- **Sin runner de deploy todavía**: el repo tiene remoto, pero el workflow de deploy automático (API + panel + bot con Blue/Green) aún no está armado.
