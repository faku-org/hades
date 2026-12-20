export interface AppConfig {
  port: number
  publicUrl: string
  databasePath: string
  demoMode: boolean
  oauthConfigured: boolean
  discordClientId: string
  discordClientSecret: string
  discordBotToken: string
  sessionCookie: string
  stateCookie: string
}

export function loadConfig(): AppConfig {
  const env = process.env
  const publicUrl = (env.PUBLIC_URL ?? 'http://localhost:5173').replace(
    /\/+$/,
    '',
  )
  const discordClientId = env.DISCORD_CLIENT_ID ?? ''
  const discordClientSecret = env.DISCORD_CLIENT_SECRET ?? ''
  const discordBotToken = env.DISCORD_BOT_TOKEN ?? ''
  const oauthConfigured = Boolean(discordClientId && discordClientSecret)
  const isProduction = env.NODE_ENV === 'production'
  const demoFlag = env.DEMO_MODE
  const demoMode =
    demoFlag === 'true' || demoFlag === '1'
      ? !isProduction || env.ALLOW_DEMO_IN_PRODUCTION === 'true'
      : !oauthConfigured && !isProduction
  return {
    port: Number(env.PORT ?? 3000),
    publicUrl,
    databasePath: env.DATABASE_PATH ?? './data/hades.db',
    demoMode,
    oauthConfigured,
    discordClientId,
    discordClientSecret,
    discordBotToken,
    sessionCookie: 'hades_session',
    stateCookie: 'hades_oauth_state',
  }
}

export function inviteUrl(clientId: string): string | null {
  if (!clientId) return null
  return `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands`
}

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const index = part.indexOf('=')
    if (index < 0) continue
    const key = part.slice(0, index).trim()
    const value = part.slice(index + 1).trim()
    if (!key) continue
    try {
      out[key] = decodeURIComponent(value)
    } catch {
      out[key] = value
    }
  }
  return out
}
