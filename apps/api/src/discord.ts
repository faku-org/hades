import { randomUUID } from 'node:crypto'
import {
  emojiForApi,
  type Db,
  type DiscordEmbedPayload,
  getDemoStore,
  setDemoStore,
  type TranscriptMessage,
} from '@hades/core'
import { defaultDemoAutomodRules, demoResources } from './fixtures.ts'

const DISCORD_API = 'https://discord.com/api/v10'

export interface ChannelResource {
  id: string
  name: string
  type: 'text' | 'category' | 'voice' | 'forum' | 'announcement' | 'other'
  parentId: string | null
  position: number
}

export interface RoleResource {
  id: string
  name: string
  color: number
  position: number
  managed: boolean
}

export interface EmojiResource {
  id: string
  name: string
  animated: boolean
  url: string | null
}

export interface GuildResources {
  channels: ChannelResource[]
  roles: RoleResource[]
  emojis: EmojiResource[]
}

export interface OutgoingMessage {
  content?: string
  embeds?: DiscordEmbedPayload[]
  components?: unknown[]
  allowedMentions?: { parse?: string[]; roles?: string[]; users?: string[] }
}

export interface OutgoingFile {
  name: string
  data: Blob | string
  contentType?: string
}

export interface AutoModRuleInput {
  name: string
  triggerType: number
  keywordFilter: string[]
  regexPatterns: string[]
  presets: number[]
  mentionLimit: number | null
  allowList: string[]
  blockMessage: boolean
  alertChannelId: string | null
  timeoutSeconds: number | null
  enabled: boolean
  exemptRoles: string[]
  exemptChannels: string[]
}

export interface AutoModRule extends AutoModRuleInput {
  id: string
}

export interface DiscordService {
  readonly kind: 'rest' | 'demo'
  sendMessage(
    channelId: string,
    payload: OutgoingMessage,
    files?: OutgoingFile[],
  ): Promise<{ id: string }>
  deleteMessage(channelId: string, messageId: string): Promise<void>
  editMessage(
    channelId: string,
    messageId: string,
    payload: OutgoingMessage,
  ): Promise<void>
  getChannelMessages(
    channelId: string,
    limit?: number,
  ): Promise<TranscriptMessage[]>
  deleteChannel(channelId: string): Promise<void>
  addReaction(
    channelId: string,
    messageId: string,
    emojiKey: string,
  ): Promise<void>
  removeOwnReaction(
    channelId: string,
    messageId: string,
    emojiKey: string,
  ): Promise<void>
  getResources(guildId: string): Promise<GuildResources>
  listAutoModRules(guildId: string): Promise<AutoModRule[]>
  createAutoModRule(
    guildId: string,
    input: AutoModRuleInput,
  ): Promise<AutoModRule>
  updateAutoModRule(
    guildId: string,
    ruleId: string,
    input: AutoModRuleInput,
  ): Promise<AutoModRule>
  deleteAutoModRule(guildId: string, ruleId: string): Promise<void>
}

export class DiscordApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'DiscordApiError'
  }
}

/** Aplana los `errors` de Discord (p. ej. Invalid Form Body) a mensajes cortos. */
function discordErrorDetails(errors: unknown): string[] {
  const out: string[] = []
  const visit = (value: unknown, path: string[]): void => {
    if (!value || typeof value !== 'object') return
    const record = value as Record<string, unknown>
    if (Array.isArray(record._errors)) {
      for (const item of record._errors) {
        if (
          item &&
          typeof item === 'object' &&
          typeof (item as { message?: unknown }).message === 'string'
        ) {
          const message = (item as { message: string }).message
          out.push(path.length ? `${path.join('.')}: ${message}` : message)
        }
      }
    }
    for (const [key, child] of Object.entries(record)) {
      if (key === '_errors') continue
      visit(child, [...path, key])
    }
  }
  visit(errors, [])
  return out.slice(0, 4)
}

function channelType(type: number): ChannelResource['type'] {
  if (type === 0) return 'text'
  if (type === 2) return 'voice'
  if (type === 4) return 'category'
  if (type === 5) return 'announcement'
  if (type === 15) return 'forum'
  return 'other'
}

interface RawRule {
  id: string
  name: string
  trigger_type: number
  trigger_metadata?: {
    keyword_filter?: string[]
    regex_patterns?: string[]
    presets?: number[]
    allow_list?: string[]
    mention_total_limit?: number
  }
  actions?: {
    type: number
    metadata?: { channel_id?: string; duration_seconds?: number }
  }[]
  enabled?: boolean
  exempt_roles?: string[]
  exempt_channels?: string[]
}

function mapRule(raw: RawRule): AutoModRule {
  const actions = raw.actions ?? []
  const block = actions.find((action) => action.type === 1)
  const alert = actions.find((action) => action.type === 2)
  const timeout = actions.find((action) => action.type === 3)
  return {
    id: raw.id,
    name: raw.name,
    triggerType: raw.trigger_type,
    keywordFilter: raw.trigger_metadata?.keyword_filter ?? [],
    regexPatterns: raw.trigger_metadata?.regex_patterns ?? [],
    presets: raw.trigger_metadata?.presets ?? [],
    mentionLimit: raw.trigger_metadata?.mention_total_limit ?? null,
    allowList: raw.trigger_metadata?.allow_list ?? [],
    blockMessage: Boolean(block),
    alertChannelId: alert?.metadata?.channel_id ?? null,
    timeoutSeconds: timeout?.metadata?.duration_seconds ?? null,
    enabled: raw.enabled ?? true,
    exemptRoles: raw.exempt_roles ?? [],
    exemptChannels: raw.exempt_channels ?? [],
  }
}

export const LINK_KEYWORDS = [
  '*http*',
  '*https*',
  '*.com',
  '*.net',
  '*.org',
  '*.gg',
  '*.io',
  '*.uy',
  '*discord.gg*',
  '*discord.com/invite*',
]

export function autoModRuleBody(
  input: AutoModRuleInput,
): Record<string, unknown> {
  const trigger_metadata: Record<string, unknown> = {}
  /* Discord no tiene un trigger de enlaces: se modela con palabras clave
     que cubren dominios e invitaciones habituales. */
  const effectiveTrigger = input.triggerType === 6 ? 1 : input.triggerType
  if (effectiveTrigger === 1) {
    trigger_metadata.keyword_filter =
      input.triggerType === 6
        ? [...new Set([...LINK_KEYWORDS, ...input.keywordFilter])]
        : input.keywordFilter
    if (input.regexPatterns.length > 0)
      trigger_metadata.regex_patterns = input.regexPatterns
    if (input.allowList.length > 0)
      trigger_metadata.allow_list = input.allowList
  }
  if (effectiveTrigger === 4) trigger_metadata.presets = input.presets
  if (effectiveTrigger === 5) {
    trigger_metadata.mention_total_limit = input.mentionLimit ?? 5
    trigger_metadata.mention_raid_protection = false
  }
  const actions: Record<string, unknown>[] = []
  if (input.blockMessage) actions.push({ type: 1 })
  if (input.alertChannelId)
    actions.push({ type: 2, metadata: { channel_id: input.alertChannelId } })
  if (input.timeoutSeconds)
    actions.push({
      type: 3,
      metadata: { duration_seconds: input.timeoutSeconds },
    })
  return {
    name: input.name,
    event_type: 1,
    trigger_type: effectiveTrigger,
    trigger_metadata,
    actions,
    enabled: input.enabled,
    exempt_roles: input.exemptRoles,
    exempt_channels: input.exemptChannels,
  }
}

export class RestDiscord implements DiscordService {
  readonly kind = 'rest' as const
  private resourcesCache = new Map<
    string,
    { at: number; value: Promise<GuildResources> }
  >()

  constructor(private readonly token: string) {}

  private async request<T>(
    method: string,
    path: string,
    options: {
      json?: unknown
      form?: FormData
      reason?: string
      allowNotFound?: boolean
    } = {},
  ): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const headers: Record<string, string> = {
        Authorization: `Bot ${this.token}`,
      }
      if (options.reason)
        headers['X-Audit-Log-Reason'] = encodeURIComponent(
          options.reason.slice(0, 400),
        )
      let body: BodyInit | undefined
      if (options.form) body = options.form
      else if (options.json !== undefined) {
        headers['Content-Type'] = 'application/json'
        body = JSON.stringify(options.json)
      }
      let response: Response
      try {
        response = await fetch(`${DISCORD_API}${path}`, {
          method,
          headers,
          body,
        })
      } catch {
        throw new DiscordApiError(
          0,
          'No se pudo conectar con la API de Discord.',
        )
      }
      if (response.status === 429) {
        const data = (await response.json().catch(() => ({}))) as {
          retry_after?: number
        }
        await Bun.sleep(Math.min((data.retry_after ?? 1) * 1000, 5000))
        continue
      }
      if (response.status === 404 && options.allowNotFound)
        return undefined as T
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          message?: string
          errors?: unknown
        }
        const detail = data.message ?? `Error ${response.status}`
        const extra = discordErrorDetails(data.errors)
        throw new DiscordApiError(
          response.status,
          extra.length ? `${detail} (${extra.join(' | ')})` : detail,
        )
      }
      if (response.status === 204) return undefined as T
      const text = await response.text()
      return (text ? JSON.parse(text) : undefined) as T
    }
    throw new DiscordApiError(
      429,
      'Discord está limitando las solicitudes. Probá de nuevo en unos segundos.',
    )
  }

  async sendMessage(
    channelId: string,
    payload: OutgoingMessage,
    files: OutgoingFile[] = [],
  ): Promise<{ id: string }> {
    if (files.length === 0) {
      return this.request<{ id: string }>(
        'POST',
        `/channels/${channelId}/messages`,
        {
          json: payload,
        },
      )
    }
    const form = new FormData()
    form.append('payload_json', JSON.stringify(payload))
    files.forEach((file, index) => {
      const blob =
        file.data instanceof Blob
          ? file.data
          : new Blob([file.data], { type: file.contentType ?? 'text/html' })
      form.append(`files[${index}]`, blob, file.name)
    })
    return this.request<{ id: string }>(
      'POST',
      `/channels/${channelId}/messages`,
      {
        form,
      },
    )
  }

  async deleteMessage(channelId: string, messageId: string): Promise<void> {
    await this.request(
      'DELETE',
      `/channels/${channelId}/messages/${messageId}`,
      {
        allowNotFound: true,
      },
    )
  }

  async editMessage(
    channelId: string,
    messageId: string,
    payload: OutgoingMessage,
  ): Promise<void> {
    await this.request(
      'PATCH',
      `/channels/${channelId}/messages/${messageId}`,
      {
        json: payload,
        allowNotFound: true,
      },
    )
  }

  async getChannelMessages(
    channelId: string,
    limit = 100,
  ): Promise<TranscriptMessage[]> {
    const raw = await this.request<
      {
        id: string
        content: string
        timestamp: string
        author: {
          id: string
          username: string
          global_name?: string | null
          avatar?: string | null
          bot?: boolean
        }
        attachments?: { url: string; filename?: string; name?: string }[]
        embeds?: {
          title?: string
          description?: string
          fields?: { name: string; value: string }[]
        }[]
      }[]
    >(
      'GET',
      `/channels/${channelId}/messages?limit=${Math.min(Math.max(limit, 1), 100)}`,
      { allowNotFound: true },
    )
    return (raw ?? [])
      .slice()
      .reverse()
      .map((message) => ({
        authorId: message.author.id,
        authorTag: message.author.global_name ?? message.author.username,
        authorAvatarUrl: message.author.avatar
          ? `https://cdn.discordapp.com/avatars/${message.author.id}/${message.author.avatar}.png?size=64`
          : null,
        bot: Boolean(message.author.bot),
        timestamp: message.timestamp,
        content: message.content ?? '',
        attachments: (message.attachments ?? []).map((file) => ({
          url: file.url,
          name: file.filename ?? file.name ?? 'archivo',
        })),
        embeds: (message.embeds ?? []).map((embed) => ({
          title: embed.title,
          description: embed.description,
          fields: embed.fields,
        })),
      }))
  }

  async deleteChannel(channelId: string): Promise<void> {
    await this.request('DELETE', `/channels/${channelId}`, {
      allowNotFound: true,
      reason: 'Ticket cerrado desde el panel de Hades',
    })
  }

  async addReaction(
    channelId: string,
    messageId: string,
    emojiKey: string,
  ): Promise<void> {
    await this.request(
      'PUT',
      `/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(emojiForApi(emojiKey))}/@me`,
    )
  }

  async removeOwnReaction(
    channelId: string,
    messageId: string,
    emojiKey: string,
  ): Promise<void> {
    await this.request(
      'DELETE',
      `/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(emojiForApi(emojiKey))}/@me`,
      { allowNotFound: true },
    )
  }

  async getResources(guildId: string): Promise<GuildResources> {
    const cached = this.resourcesCache.get(guildId)
    if (cached && Date.now() - cached.at < 20_000) return cached.value
    const value = (async () => {
      const [channels, roles, emojis] = await Promise.all([
        this.request<
          {
            id: string
            name: string
            type: number
            parent_id?: string | null
            position?: number
          }[]
        >('GET', `/guilds/${guildId}/channels`),
        this.request<
          {
            id: string
            name: string
            color?: number
            position?: number
            managed?: boolean
          }[]
        >('GET', `/guilds/${guildId}/roles`),
        this.request<{ id: string; name: string; animated?: boolean }[]>(
          'GET',
          `/guilds/${guildId}/emojis`,
        ),
      ])
      return {
        channels: channels
          .map((channel) => ({
            id: channel.id,
            name: channel.name,
            type: channelType(channel.type),
            parentId: channel.parent_id ?? null,
            position: channel.position ?? 0,
          }))
          .sort((a, b) => a.position - b.position),
        roles: roles
          .filter((role) => role.id !== guildId)
          .map((role) => ({
            id: role.id,
            name: role.name,
            color: role.color ?? 0,
            position: role.position ?? 0,
            managed: Boolean(role.managed),
          }))
          .sort((a, b) => b.position - a.position),
        emojis: (emojis ?? [])
          .map((emoji) => {
            const animated = Boolean(emoji.animated)
            return {
              id: emoji.id,
              name: emoji.name,
              animated,
              url: `https://cdn.discordapp.com/emojis/${emoji.id}.${animated ? 'gif' : 'png'}?size=32`,
            }
          })
          .sort((a, b) => a.name.localeCompare(b.name)),
      }
    })()
    this.resourcesCache.set(guildId, { at: Date.now(), value })
    try {
      return await value
    } catch (error) {
      this.resourcesCache.delete(guildId)
      throw error
    }
  }

  async listAutoModRules(guildId: string): Promise<AutoModRule[]> {
    const rules = await this.request<RawRule[]>(
      'GET',
      `/guilds/${guildId}/auto-moderation/rules`,
    )
    return rules.map(mapRule)
  }

  async createAutoModRule(
    guildId: string,
    input: AutoModRuleInput,
  ): Promise<AutoModRule> {
    const raw = await this.request<RawRule>(
      'POST',
      `/guilds/${guildId}/auto-moderation/rules`,
      {
        json: autoModRuleBody(input),
        reason: 'Regla de AutoMod creada desde Hades',
      },
    )
    return mapRule(raw)
  }

  async updateAutoModRule(
    guildId: string,
    ruleId: string,
    input: AutoModRuleInput,
  ): Promise<AutoModRule> {
    const raw = await this.request<RawRule>(
      'PATCH',
      `/guilds/${guildId}/auto-moderation/rules/${ruleId}`,
      {
        json: autoModRuleBody(input),
        reason: 'Regla de AutoMod actualizada desde Hades',
      },
    )
    return mapRule(raw)
  }

  async deleteAutoModRule(guildId: string, ruleId: string): Promise<void> {
    await this.request(
      'DELETE',
      `/guilds/${guildId}/auto-moderation/rules/${ruleId}`,
      {
        allowNotFound: true,
        reason: 'Regla de AutoMod eliminada desde Hades',
      },
    )
  }
}

export class DemoDiscord implements DiscordService {
  readonly kind = 'demo' as const

  constructor(private readonly db: Db) {}

  async sendMessage(): Promise<{ id: string }> {
    return { id: `demo-msg-${randomUUID().slice(0, 8)}` }
  }

  async deleteMessage(): Promise<void> {}
  async editMessage(): Promise<void> {}
  async deleteChannel(): Promise<void> {}
  async addReaction(): Promise<void> {}
  async removeOwnReaction(): Promise<void> {}

  async getChannelMessages(channelId: string): Promise<TranscriptMessage[]> {
    const ticket = this.db
      .query('SELECT * FROM tickets WHERE channel_id = ?')
      .get(channelId) as {
      user_id: string
      user_tag: string
      subject: string
      description: string
      created_at: string
    } | null
    if (!ticket) {
      return [
        {
          authorId: 'demo-staff',
          authorTag: 'Moderadores',
          timestamp: new Date().toISOString(),
          content: 'Ticket cerrado desde el panel.',
          attachments: [],
          embeds: [],
        },
      ]
    }
    const started = ticket.created_at
    const replied = new Date(
      new Date(started).getTime() + 5 * 60 * 1000,
    ).toISOString()
    return [
      {
        authorId: ticket.user_id,
        authorTag: ticket.user_tag,
        timestamp: started,
        content: `${ticket.subject}\n${ticket.description}`,
        attachments: [],
        embeds: [],
      },
      {
        authorId: 'demo-mod',
        authorTag: 'Moderadores',
        bot: false,
        timestamp: replied,
        content:
          '¡Hola! Gracias por escribir. Ya estamos revisando tu caso y te respondemos por acá.',
        attachments: [],
        embeds: [],
      },
    ]
  }

  async getResources(): Promise<GuildResources> {
    return demoResources()
  }

  private rules(guildId: string): AutoModRule[] {
    return getDemoStore<AutoModRule[]>(
      this.db,
      `automod:${guildId}`,
      defaultDemoAutomodRules(),
    )
  }

  async listAutoModRules(guildId: string): Promise<AutoModRule[]> {
    return this.rules(guildId)
  }

  async createAutoModRule(
    guildId: string,
    input: AutoModRuleInput,
  ): Promise<AutoModRule> {
    const rule: AutoModRule = {
      ...input,
      id: `demo-rule-${randomUUID().slice(0, 8)}`,
    }
    setDemoStore(this.db, `automod:${guildId}`, [...this.rules(guildId), rule])
    return rule
  }

  async updateAutoModRule(
    guildId: string,
    ruleId: string,
    input: AutoModRuleInput,
  ): Promise<AutoModRule> {
    const existing = this.rules(guildId)
    const updated: AutoModRule = { ...input, id: ruleId }
    setDemoStore(
      this.db,
      `automod:${guildId}`,
      existing.map((rule) => (rule.id === ruleId ? updated : rule)),
    )
    return updated
  }

  async deleteAutoModRule(guildId: string, ruleId: string): Promise<void> {
    setDemoStore(
      this.db,
      `automod:${guildId}`,
      this.rules(guildId).filter((rule) => rule.id !== ruleId),
    )
  }
}
