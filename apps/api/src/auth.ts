import { randomBytes } from 'node:crypto'
import {
  consumeOAuthState,
  createOAuthState,
  createSession,
  deleteSession,
  getSession,
  type Db,
  type Session,
  type SessionGuild,
} from '@hades/core'
import { type AppConfig, inviteUrl, parseCookies } from './config.ts'
import { seedDemo } from './seed.ts'

const DISCORD_API = 'https://discord.com/api/v10'

export function sessionFromRequest(
  db: Db,
  config: AppConfig,
  request: Request,
): Session | null {
  const cookies = parseCookies(request.headers.get('cookie'))
  const id = cookies[config.sessionCookie]
  if (!id) return null
  const session = getSession(db, id)
  if (!session) return null
  // Una sesión demo no vale cuando el panel pasó a modo Discord real.
  if (session.demo && !config.demoMode) return null
  return session
}

function cookieHeader(
  name: string,
  value: string,
  maxAgeSeconds: number,
  secure: boolean,
): string {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure ? '; Secure' : ''}`
}

function redirect(location: string, cookies: string[] = []): Response {
  const headers = new Headers({ Location: location })
  for (const cookie of cookies) headers.append('Set-Cookie', cookie)
  return new Response(null, { status: 302, headers })
}

export function clearSessionCookie(config: AppConfig): string {
  return cookieHeader(
    config.sessionCookie,
    '',
    0,
    config.publicUrl.startsWith('https://'),
  )
}

export function sessionCookie(config: AppConfig, sessionId: string): string {
  return cookieHeader(
    config.sessionCookie,
    sessionId,
    7 * 24 * 60 * 60,
    config.publicUrl.startsWith('https://'),
  )
}

export function oauthRedirect(db: Db, config: AppConfig): Response {
  const state = randomBytes(24).toString('hex')
  createOAuthState(db, state)
  return redirect(discordAuthorizeUrl(config, state), [
    cookieHeader(
      config.stateCookie,
      state,
      600,
      config.publicUrl.startsWith('https://'),
    ),
  ])
}

function discordAuthorizeUrl(config: AppConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.discordClientId,
    response_type: 'code',
    redirect_uri: `${config.publicUrl}/auth/callback`,
    scope: 'identify guilds',
    state,
  })
  return `https://discord.com/oauth2/authorize?${params.toString()}`
}

export function demoLogin(db: Db, config: AppConfig): Response {
  if (!config.demoMode)
    return new Response('Modo demo deshabilitado', { status: 404 })
  const guildId = seedDemo(db)
  db.query(
    `INSERT INTO bot_status (id, last_seen, username, guild_count) VALUES (1, ?, 'Hades (demo)', 1)
     ON CONFLICT(id) DO UPDATE SET last_seen = excluded.last_seen, username = excluded.username, guild_count = excluded.guild_count`,
  ).run(new Date().toISOString())
  const session = createSession(db, {
    userId: 'demo-user',
    username: 'faku',
    globalName: 'Faku',
    avatar: null,
    accessToken: '',
    demo: true,
    guilds: [
      {
        id: guildId,
        name: 'Servidor Demo',
        icon: null,
        owner: true,
        permissions: '8',
      },
    ],
  })
  return redirect('/', [sessionCookie(config, session.id)])
}

function botGuildIds(config: AppConfig): Promise<Set<string> | null> {
  if (!config.discordBotToken) return Promise.resolve(null)
  return fetch(`${DISCORD_API}/users/@me/guilds`, {
    headers: { Authorization: `Bot ${config.discordBotToken}` },
  })
    .then(async (response) => {
      if (!response.ok) return null
      const guilds = (await response.json()) as { id: string }[]
      return new Set(guilds.map((guild) => guild.id))
    })
    .catch(() => null)
}

export async function oauthCallback(
  db: Db,
  config: AppConfig,
  request: Request,
): Promise<Response> {
  const url = new URL(request.url)
  const fail = (reason: string) =>
    redirect(`/?auth_error=${encodeURIComponent(reason)}`)
  if (url.searchParams.get('error'))
    return fail('Cancelaste el ingreso con Discord.')
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const cookies = parseCookies(request.headers.get('cookie'))
  const clearState = cookieHeader(
    config.stateCookie,
    '',
    0,
    config.publicUrl.startsWith('https://'),
  )
  if (
    !code ||
    !state ||
    !cookies[config.stateCookie] ||
    cookies[config.stateCookie] !== state
  ) {
    return redirect('/?auth_error=Estado%20de%20OAuth%20inv%C3%A1lido.', [
      clearState,
    ])
  }
  if (!consumeOAuthState(db, state))
    return redirect(
      '/?auth_error=El%20ingreso%20venci%C3%B3.%20Intent%C3%A1%20de%20nuevo.',
      [clearState],
    )

  try {
    const tokenResponse = await fetch(`${DISCORD_API}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.discordClientId,
        client_secret: config.discordClientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${config.publicUrl}/auth/callback`,
      }),
    })
    if (!tokenResponse.ok) {
      const detail = await tokenResponse.text().catch(() => '')
      console.warn(
        `[api] Discord rechazó el canje del código (${tokenResponse.status}): ${detail.slice(0, 300)}`,
      )
      return redirect(
        '/?auth_error=Discord%20rechaz%C3%B3%20el%20c%C3%B3digo%20de%20acceso.',
        [clearState],
      )
    }
    const token = (await tokenResponse.json()) as { access_token: string }
    const authHeaders = { Authorization: `Bearer ${token.access_token}` }
    const [userResponse, guildsResponse] = await Promise.all([
      fetch(`${DISCORD_API}/users/@me`, { headers: authHeaders }),
      fetch(`${DISCORD_API}/users/@me/guilds`, { headers: authHeaders }),
    ])
    if (!userResponse.ok || !guildsResponse.ok) {
      console.warn(
        `[api] No se pudo leer el perfil de Discord (${userResponse.status}/${guildsResponse.status})`,
      )
      return redirect(
        '/?auth_error=No%20se%20pudo%20leer%20tu%20perfil%20de%20Discord.',
        [clearState],
      )
    }
    const user = (await userResponse.json()) as {
      id: string
      username: string
      global_name?: string | null
      avatar?: string | null
    }
    const rawGuilds = (await guildsResponse.json()) as {
      id: string
      name: string
      icon: string | null
      owner: boolean
      permissions: string
    }[]
    const manageable = rawGuilds.filter((guild) => {
      if (guild.owner) return true
      const permissions = BigInt(guild.permissions)
      return (permissions & 0x8n) !== 0n || (permissions & 0x20n) !== 0n
    })
    const botGuilds = await botGuildIds(config)
    const guilds: SessionGuild[] = manageable
      .filter((guild) => !botGuilds || botGuilds.has(guild.id))
      .map((guild) => ({
        id: guild.id,
        name: guild.name,
        icon: guild.icon,
        owner: guild.owner,
        permissions: guild.permissions,
      }))
    const session = createSession(db, {
      userId: user.id,
      username: user.username,
      globalName: user.global_name ?? null,
      avatar: user.avatar ?? null,
      accessToken: token.access_token,
      guilds,
    })
    return redirect('/', [sessionCookie(config, session.id), clearState])
  } catch {
    return redirect('/?auth_error=No%20se%20pudo%20hablar%20con%20Discord.', [
      clearState,
    ])
  }
}

export function logout(db: Db, config: AppConfig, request: Request): Response {
  const cookies = parseCookies(request.headers.get('cookie'))
  const id = cookies[config.sessionCookie]
  if (id) deleteSession(db, id)
  return redirect('/', [clearSessionCookie(config)])
}

export function oauthStart(db: Db, config: AppConfig): Response {
  if (!config.oauthConfigured) {
    return new Response('OAuth de Discord no configurado', { status: 503 })
  }
  return oauthRedirect(db, config)
}

export { inviteUrl }
