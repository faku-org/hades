import { existsSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { Elysia } from 'elysia'
import { createYoga } from 'graphql-yoga'
import {
  getBotStatus,
  getTranscriptById,
  getTranscriptShare,
  openDb,
  type Db,
  type Session,
  type Transcript,
} from '@hades/core'
import {
  demoLogin,
  inviteUrl,
  logout,
  oauthCallback,
  oauthStart,
  sessionFromRequest,
} from './auth.ts'
import { type AppConfig, loadConfig } from './config.ts'
import { DemoDiscord, type DiscordService, RestDiscord } from './discord.ts'
import { schema } from './schema.ts'

const config = loadConfig()
const db = openDb(config.databasePath)
const discord: DiscordService =
  config.demoMode || !config.discordBotToken
    ? new DemoDiscord(db)
    : new RestDiscord(config.discordBotToken)

const yoga = createYoga({
  schema,
  graphqlEndpoint: '/graphql',
  graphiql: !process.env.NODE_ENV || process.env.NODE_ENV !== 'production',
  landingPage: false,
  maskedErrors: false,
  context: ({ request }: { request: Request }) => {
    const session = sessionFromRequest(db, config, request)
    return { db, discord, session }
  },
})

const WEB_DIST = resolve(import.meta.dir, '../../web/dist')

function json(data: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...(init.headers ?? {}),
    },
  })
}

function sessionFrom(request: Request, database: Db = db): Session | null {
  return sessionFromRequest(database, config, request)
}

function transcriptResponse(
  transcript: Transcript,
  download: boolean,
): Response {
  const fileName = transcript.fileName.replace(/[^a-zA-Z0-9._-]/g, '')
  return new Response(transcript.html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${fileName}"`,
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; base-uri 'none'; form-action 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  })
}

function serveStatic(pathname: string): Response {
  const indexFile = Bun.file(resolve(WEB_DIST, 'index.html'))
  if (!existsSync(resolve(WEB_DIST, 'index.html'))) {
    return json(
      {
        error: 'El panel web no está compilado.',
        hint: 'Corré `bun run build` o usá `bun run dev:web` en desarrollo (http://localhost:5173).',
      },
      { status: 404 },
    )
  }
  const relative = decodeURIComponent(pathname).replace(/^\/+/, '')
  const candidate = resolve(WEB_DIST, relative || 'index.html')
  if (
    relative &&
    candidate.startsWith(WEB_DIST + sep) &&
    existsSync(candidate)
  ) {
    const file = Bun.file(candidate)
    if (file.size > 0) return new Response(file)
  } else if (relative.includes('.')) {
    return new Response('No encontrado', { status: 404 })
  }
  return new Response(indexFile, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}

const app = new Elysia()
  .onError(({ error, code }) => {
    console.error(`[api] ${code}:`, error)
    return json({ error: 'Error interno del servidor.' }, { status: 500 })
  })

  /* --------------------------------- health -------------------------------- */
  .get('/health', () =>
    json({
      ok: true,
      demoMode: config.demoMode,
      botOnline: config.demoMode ? true : getBotStatus(db).online,
    }),
  )

  /* --------------------------------- auth ---------------------------------- */
  .get('/auth/login', () => {
    if (!config.oauthConfigured) {
      if (config.demoMode)
        return new Response(null, {
          status: 302,
          headers: { Location: '/auth/demo' },
        })
      return new Response(
        'OAuth de Discord no configurado. Definí DISCORD_CLIENT_ID y DISCORD_CLIENT_SECRET.',
        {
          status: 503,
        },
      )
    }
    return oauthStart(db, config)
  })
  .get('/auth/demo', () => demoLogin(db, config))
  .get('/auth/callback', ({ request }) => oauthCallback(db, config, request))
  .post('/auth/logout', ({ request }) => logout(db, config, request))
  .get('/auth/logout', ({ request }) => logout(db, config, request))

  /* ---------------------------------- api ---------------------------------- */
  .get('/api/config', () =>
    json({
      oauthConfigured: config.oauthConfigured,
      demoMode: config.demoMode,
      inviteUrl: inviteUrl(config.discordClientId),
      publicUrl: config.publicUrl,
    }),
  )
  .get('/api/me', ({ request }) => {
    const session = sessionFrom(request)
    if (!session) return json({ error: 'No autenticado.' }, { status: 401 })
    return json({
      user: {
        id: session.userId,
        username: session.username,
        globalName: session.globalName,
        avatar: session.avatar,
        demo: session.demo,
      },
      guilds: session.guilds,
      inviteUrl: inviteUrl(config.discordClientId),
      config: {
        demoMode: config.demoMode,
        oauthConfigured: config.oauthConfigured,
        botConfigured: Boolean(config.discordBotToken) || config.demoMode,
      },
      bot: config.demoMode
        ? {
            online: true,
            username: 'Hades (demo)',
            guildCount: 1,
            lastSeen: new Date().toISOString(),
          }
        : getBotStatus(db),
    })
  })

  /* ------------------------------ transcripts ------------------------------ */
  .get('/transcripts/:id', ({ request, params }) => {
    const session = sessionFrom(request)
    if (!session) return new Response('No autenticado.', { status: 401 })
    const transcript = getTranscriptById(db, params.id)
    if (!transcript)
      return new Response('Transcripción no encontrada.', { status: 404 })
    if (!session.guilds.some((guild) => guild.id === transcript.guildId)) {
      return new Response('Sin permiso.', { status: 403 })
    }
    const download = new URL(request.url).searchParams.get('download') === '1'
    return transcriptResponse(transcript, download)
  })
  .get('/transcripts/share/:token', ({ params }) => {
    const share = getTranscriptShare(db, params.token)
    if (!share)
      return new Response('El enlace no existe o venció.', { status: 404 })
    const transcript = getTranscriptById(db, share.transcriptId)
    if (!transcript)
      return new Response('Transcripción no encontrada.', { status: 404 })
    return transcriptResponse(transcript, false)
  })

  /* -------------------------------- graphql -------------------------------- */
  .all('/graphql', ({ request }) => yoga.fetch(request))

  /* --------------------------------- web ----------------------------------- */
  .get('/*', ({ request }) => serveStatic(new URL(request.url).pathname))

  .listen(config.port)

console.log(`[api] Hades API en http://localhost:${config.port}`)
console.log(
  `[api] OAuth: ${config.oauthConfigured ? 'configurado' : 'no configurado'} · demo: ${config.demoMode ? 'sí' : 'no'}`,
)
console.log(
  `[api] Panel compilado: ${existsSync(resolve(WEB_DIST, 'index.html')) ? 'sí' : 'no (usá dev:web o bun run build)'}`,
)
