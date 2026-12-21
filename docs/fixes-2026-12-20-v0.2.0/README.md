# Fixes — 2026-12-20 — v0.2.0

Tanda de issues [#1](https://github.com/faku-org/hades/issues/1) a [#12](https://github.com/faku-org/hades/issues/12), deploy por GitHub Actions y contenido inicial de Centrum.

## Tickets y transcripciones

- [x] **Tickets en tiempo real, resumen, búsqueda y acciones desde el panel** — la Bandeja hace polling cada 5 s, muestra cards de resumen (`ticketSummary`), busca por texto y semántica sobre asuntos, descripción y mensajes/transcripciones (`searchTickets`), muestra los mensajes del ticket y permite reclamar, derivar y cerrar desde el panel; el cierre guarda los mensajes, genera la transcripción, borra el canal de Discord y las acciones dejan aviso en el canal del ticket. Verificado con smoke GraphQL (búsqueda, mensajes, claim/transfer/close) y QA en Edge headless. [#1](https://github.com/faku-org/hades/issues/1)
- [x] **Visor de transcripciones con marcadores, referencias, descarga y enlace para staff** — sección Transcripciones en dos paneles: visor de mensajes con `MessageCard`, marcadores/notas por índice de mensaje, referencias cruzadas a otros tickets, descarga (`?download=1`), enlace original y tokens de `transcript_shares` con vencimiento servidos en `/transcripts/share/:token` sin sesión. Verificado en QA de Edge y smoke GraphQL (share público 200). [#2](https://github.com/faku-org/hades/issues/2)

## Comunidad y moderación

- [x] **Bienvenida/despedida con imagen y autoroles** — `welcome.ts` en el bot y `WelcomeSection` con pestañas Bienvenida / Despedida / Autoroles, placeholders `{user}`, `{username}`, `{server}`, `{count}`, color, imagen opcional y autoroles; persistido en `guild_settings`. [#3](https://github.com/faku-org/hades/issues/3)
- [x] **Logs por eventos del servidor** — `logs.ts` registra `message_edit`, `message_delete`, `member_join`, `member_leave`, `roles_update` y `automod` en `event_logs`, con embed opcional al canal de logs; `EventLogsSection` filtra por tipo, texto y fecha con polling. [#4](https://github.com/faku-org/hades/issues/4)
- [x] **Niveles/XP y roles por nivel** — XP por mensaje con cooldown en memoria (`levels.ts`), niveles `100 × nivel²`, anuncio de subida, roles por nivel (`level_roles`) y ranking en el panel (`LevelsSection`). [#5](https://github.com/faku-org/hades/issues/5)
- [x] **Recordatorios y mensajes programados** — `scheduler.ts` procesa vencidos cada 15 s aunque el panel esté cerrado; `ScheduledSection` crea con canal, texto, embed opcional, color y fecha/hora local convertida a ISO UTC, lista estados y cancela. [#6](https://github.com/faku-org/hades/issues/6)
- [x] **Encuestas y sorteos con botones** — `polls.ts` publica encuestas y sorteos creados desde el panel, maneja botones `poll:vote:*` / `giveaway:join:*`, valida rol y nivel mínimo, cuenta votos/participaciones, cierra encuestas y sortea ganadores; `PollsSection` permite crear, cerrar, terminar o cancelar y sigue resultados. [#7](https://github.com/faku-org/hades/issues/7)
- [x] **AutoMod con enlaces/menciones masivas y vista previa** — disparador 6 «Enlaces» (se mapea a palabras clave de dominios e invitaciones al crear la regla en Discord), vista previa de coincidencias (`previewAutoMod`) con allowlist y registro de ejecuciones en logs/actividad. [#8](https://github.com/faku-org/hades/issues/8)

## Calidad y deploy

- [x] **Tests de integración del bot con cliente falso de discord.js** — `apps/bot/tests/fakeDiscord.ts` y 5 suites (tickets, roles/`/amigo`, encuestas/sorteos, niveles/scheduler, bienvenida/logs) + tests de core/features; `bun test` corre 31 tests dentro de `bun run check`. [#9](https://github.com/faku-org/hades/issues/9)
- [x] **Deploy Blue/Green de API + bot con systemd y health check** — `.github/workflows/deploy.yml` en `main` con runner self-hosted de `faku-org`, `Containerfile.api`, scripts `~/deploy/hades-bot.sh` y `~/deploy/hades-api.sh` (`rollback`/`status`), slots Blue/Green `127.0.0.1:3091`/`3092` como `hades-api@blue`/`green`, Nginx loopback `127.0.0.1:3090` y **Tailscale Serve solo tailnet** en `https://vps-wefaber.tail7f613b.ts.net:8446/` (sin dominio público, DNS ni cert público). Health check real por tailnet (`/health` ok, `/` 200) y rollback probado (deploy → rollback al otro slot → deploy; fallo simulado deja el slot activo intacto). [#10](https://github.com/faku-org/hades/issues/10)

## Centrum

- [~] **Contenido inicial de Centrum** — embeds de reglas, anuncio de apertura y changelog publicados en `#reglas`, `#anuncios` (mensaje `1584401175417987146`) y `#changelog`; mensaje «Elegí tus avisos» publicado en `#bienvenida` (mensaje `1584406130229121127`) con reacción 🔔 → rol Avisos, y grupo/entrada de rol por reacción cargados en la base de la VPS. Falta que Faku mueva el rol `Hades` por encima de `Avisos` en la jerarquía de Discord (hoy ambos están en posición 1) para que el bot pueda asignar el rol; con eso queda funcionando. [#11](https://github.com/faku-org/hades/issues/11)
- [~] **Roles delegados por rango** — `/amigo dar|quitar` con validación de jerarquía y registro de actividad, probado en tests de integración; `DelegatedRolesSection` y los 5 mapeos de Centrum cargados en la base de la VPS (`Faku → Amigos de Faku`, `Jean → Amigo de Jean`, `Pablo → Amigo de Pablo`, `Lauti → Amigo de Lauti`, `Tiza → Amigo de Tiza`). Falta que Faku mueva el rol `Hades` por encima de los roles `Amigo de X` (posiciones 5–9) en la jerarquía de Discord para que `/amigo` asigne en el servidor real. [#12](https://github.com/faku-org/hades/issues/12)

## Nota operativa

- El login del panel en `https://vps-wefaber.tail7f613b.ts.net:8446/` necesita que el callback `https://vps-wefaber.tail7f613b.ts.net:8446/auth/callback` esté agregado en Discord Developer Portal → OAuth2 → Redirects (hoy figuran `http://localhost:5173/auth/callback` y `https://hades.wefaber.net/auth/callback`).
