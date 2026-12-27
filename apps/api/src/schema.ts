import SchemaBuilder from '@pothos/core'
import { GraphQLError } from 'graphql'
import {
  addActivity,
  addReactionRole,
  buildTranscriptHtml,
  cancelScheduledMessage,
  claimTicket,
  closeGiveaway,
  closePoll,
  closeTicket,
  createCustomCommand,
  createDelegatedRole,
  createEmbedMessage,
  createGiveaway,
  createLevelRole,
  createPoll,
  createReactionRoleGroup,
  createScheduledMessage,
  createTicketPanel,
  createTranscript,
  createTranscriptMarker,
  createTranscriptReference,
  createTranscriptShare,
  deleteCustomCommand as dbDeleteCustomCommand,
  deleteDelegatedRole as dbDeleteDelegatedRole,
  deleteEmbedMessage as dbDeleteEmbedMessage,
  deleteLevelRole,
  deleteReactionRoleGroup as dbDeleteReactionRoleGroup,
  deleteTicketPanel as dbDeleteTicketPanel,
  deleteTranscriptMarker,
  deleteTranscriptReference,
  deleteWarning,
  type Db,
  getBotStatus,
  getCustomCommand,
  getCustomCommandById,
  getGuildCounters,
  getPoll,
  getSettings,
  getGiveaway,
  getTicketById,
  getTicketSeries,
  getTicketSummary,
  getTranscript,
  type Giveaway,
  type GuildSettings,
  type GuildSettingsPatch,
  hexToInt,
  listActivity,
  listCustomCommands,
  listDelegatedRoles,
  listEmbedMessages,
  listEventLogs,
  listGiveaways,
  listLevelRoles,
  listMemberLevels,
  listModCases,
  listPolls,
  listReactionRoleGroups,
  listReactionRoles,
  listScheduledMessages,
  listTicketMessages,
  listTicketPanels,
  listTickets,
  listTranscriptMarkers,
  listTranscriptReferences,
  listTranscriptShares,
  listTranscripts,
  listWarnings,
  type MemberLevel,
  type ModCase,
  normalizeCommandName,
  normalizeEmojiKey,
  previewAutoMod as runAutoModPreview,
  type ReactionRole,
  type ReactionRoleGroup,
  type ScheduledMessage,
  searchTickets as searchTicketsDb,
  type Session,
  type Ticket,
  type TicketPanel,
  transferTicket as dbTransferTicket,
  type Transcript,
  transcriptFileName,
  updateSettings,
  updateCustomCommand as dbUpdateCustomCommand,
  type Warning,
  ValidationError,
  parseEmbedInput,
  pickGiveawayWinners,
  saveTicketMessages,
} from '@hades/core'
import type {
  AutoModRule,
  AutoModRuleInput,
  DiscordApiError,
  DiscordService,
} from './discord.ts'

export interface GraphQLContext {
  db: Db
  discord: DiscordService
  session: Session | null
}

/* --------------------------------- helpers ---------------------------------- */

function fail(message: string, code = 'BAD_USER_INPUT'): never {
  throw new GraphQLError(message, { extensions: { code } })
}

function requireSession(ctx: GraphQLContext): Session {
  if (!ctx.session) fail('Necesitás iniciar sesión.', 'UNAUTHENTICATED')
  return ctx.session
}

function requireGuild(
  ctx: GraphQLContext,
  rawGuildId: string,
): { session: Session; guildId: string } {
  const session = requireSession(ctx)
  const guildId = String(rawGuildId)
  if (!session.guilds.some((guild) => guild.id === guildId)) {
    fail('No tenés permiso para administrar este servidor.', 'FORBIDDEN')
  }
  return { session, guildId }
}

async function guard<T>(fn: () => Promise<T> | T): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    if (error instanceof GraphQLError) throw error
    if (error instanceof ValidationError) fail(error.message)
    const maybeDiscord = error as Partial<DiscordApiError> & { name?: string }
    if (maybeDiscord?.name === 'DiscordApiError') {
      fail(
        `Discord rechazó la operación: ${maybeDiscord.message ?? 'error desconocido'}`,
        'DISCORD_ERROR',
      )
    }
    if (
      error instanceof Error &&
      error.message.includes('UNIQUE constraint failed')
    ) {
      fail('Ya existe un registro con esos datos.')
    }
    throw error
  }
}

function assertId(value: string, label: string, demo: boolean): string {
  const id = value.trim()
  if (!id) fail(`${label} es obligatorio.`)
  if (!demo && !/^\d{5,25}$/.test(id))
    fail(`${label} no es un ID de Discord válido.`)
  if (demo && !/^[a-zA-Z0-9_-]{1,64}$/.test(id)) fail(`${label} no es válido.`)
  return id
}

function optionalId(
  value: string | null | undefined,
  label: string,
  demo: boolean,
): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null || value === '') return null
  return assertId(String(value), label, demo)
}

function requiredText(value: string, label: string, max: number): string {
  const text = value.trim()
  if (!text) fail(`${label} no puede quedar vacío.`)
  if (text.length > max)
    fail(`${label} no puede superar los ${max} caracteres.`)
  return text
}

function optionalText(
  value: string | null | undefined,
  label: string,
  max: number,
): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  const text = value.trim()
  if (!text) return null
  if (text.length > max)
    fail(`${label} no puede superar los ${max} caracteres.`)
  return text
}

function parseIsoDate(
  value: string,
  label: string,
  options: { future?: boolean } = {},
): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) fail(`${label} no es una fecha válida.`)
  if (options.future && date.getTime() < Date.now() - 60_000)
    fail(`${label} tiene que estar en el futuro.`)
  return date.toISOString()
}

function validateColor(value: string, label = 'El color'): string {
  const color = value.trim()
  if (hexToInt(color) === null)
    fail(`${label} debe ser hexadecimal, por ejemplo #b7f36b.`)
  return color
}

/* --------------------------------- inputs ----------------------------------- */

interface SettingsInputShape {
  logChannelId?: string | null
  ticketCategoryId?: string | null
  ticketStaffRoleIds?: string[] | null
  ticketTranscriptChannelId?: string | null
  ticketPanelTitle?: string | null
  ticketPanelDescription?: string | null
  ticketButtonLabel?: string | null
  ticketModalTitle?: string | null
  ticketSubjectLabel?: string | null
  ticketDescriptionLabel?: string | null
  ticketWelcomeTitle?: string | null
  ticketWelcomeDescription?: string | null
  ticketAccentColor?: string | null
  ticketMaxOpen?: number | null
  ticketPrefix?: string | null
  commandPrefix?: string | null
  ticketDmTranscript?: boolean | null
  automodEnabled?: boolean | null
  automodAlertChannelId?: string | null
  eventLogsEnabled?: boolean | null
  welcomeEnabled?: boolean | null
  welcomeChannelId?: string | null
  welcomeMessage?: string | null
  welcomeImageUrl?: string | null
  welcomeColor?: string | null
  goodbyeEnabled?: boolean | null
  goodbyeChannelId?: string | null
  goodbyeMessage?: string | null
  goodbyeImageUrl?: string | null
  goodbyeColor?: string | null
  autoRoleIds?: string[] | null
  levelsEnabled?: boolean | null
  levelsXpMin?: number | null
  levelsXpMax?: number | null
  levelsCooldownSeconds?: number | null
  levelsAnnounceChannelId?: string | null
  levelsAnnounce?: boolean | null
}

function buildSettingsPatch(
  raw: SettingsInputShape,
  demo: boolean,
): GuildSettingsPatch {
  const patch: GuildSettingsPatch = {}
  const setNullableId = (
    key:
      | 'logChannelId'
      | 'ticketCategoryId'
      | 'ticketTranscriptChannelId'
      | 'automodAlertChannelId'
      | 'welcomeChannelId'
      | 'goodbyeChannelId'
      | 'levelsAnnounceChannelId',
    label: string,
  ) => {
    const value = optionalId(raw[key], label, demo)
    if (value !== undefined) patch[key] = value
  }
  setNullableId('logChannelId', 'El canal de registros')
  setNullableId('ticketCategoryId', 'La categoría de tickets')
  setNullableId('welcomeChannelId', 'El canal de bienvenida')
  setNullableId('goodbyeChannelId', 'El canal de despedida')
  setNullableId('levelsAnnounceChannelId', 'El canal de anuncios de nivel')
  if (raw.ticketStaffRoleIds !== undefined) {
    const ids = [
      ...new Set(
        (raw.ticketStaffRoleIds ?? []).map((id) =>
          assertId(String(id), 'El rol de staff', demo),
        ),
      ),
    ]
    if (ids.length > 25) fail('Podés elegir hasta 25 roles de staff.')
    patch.ticketStaffRoleIds = ids
  }
  setNullableId('ticketTranscriptChannelId', 'El canal de transcripciones')
  setNullableId('automodAlertChannelId', 'El canal de alertas de AutoMod')

  const textKeys: [
    keyof SettingsInputShape & keyof GuildSettingsPatch,
    string,
    number,
  ][] = [
    ['ticketPanelTitle', 'El título del panel', 256],
    ['ticketPanelDescription', 'La descripción del panel', 2000],
    ['ticketButtonLabel', 'El texto del botón', 80],
    ['ticketModalTitle', 'El título del modal', 45],
    ['ticketSubjectLabel', 'La etiqueta de asunto', 45],
    ['ticketDescriptionLabel', 'La etiqueta de descripción', 45],
    ['ticketWelcomeTitle', 'El título de bienvenida', 256],
    ['ticketWelcomeDescription', 'La descripción de bienvenida', 2000],
  ]
  for (const [key, label, max] of textKeys) {
    const value = raw[key]
    if (value === undefined) continue
    ;(patch as Record<string, unknown>)[key] = requiredText(
      String(value ?? ''),
      label,
      max,
    )
  }
  if (raw.ticketAccentColor !== undefined) {
    patch.ticketAccentColor = validateColor(
      String(raw.ticketAccentColor ?? ''),
      'El color de acento',
    )
  }
  if (raw.ticketPrefix !== undefined) {
    const prefix = String(raw.ticketPrefix ?? '')
      .trim()
      .toLowerCase()
    if (!/^[a-z0-9][a-z0-9-]{0,19}$/.test(prefix)) {
      fail(
        'El prefijo de canal debe tener entre 1 y 20 caracteres: minúsculas, números o guiones.',
      )
    }
    patch.ticketPrefix = prefix
  }
  if (raw.commandPrefix !== undefined) {
    const prefix = String(raw.commandPrefix ?? '').trim()
    if (!/^[^\sA-Za-z0-9]{1,3}$/.test(prefix)) {
      fail(
        'El prefijo de comandos debe tener entre 1 y 3 símbolos (por ejemplo !, ? o .).',
      )
    }
    patch.commandPrefix = prefix
  }
  if (raw.ticketMaxOpen !== undefined && raw.ticketMaxOpen !== null) {
    const max = Number(raw.ticketMaxOpen)
    if (!Number.isInteger(max) || max < 1 || max > 10)
      fail('El máximo de tickets abiertos debe estar entre 1 y 10.')
    patch.ticketMaxOpen = max
  }
  if (raw.ticketDmTranscript !== undefined && raw.ticketDmTranscript !== null) {
    patch.ticketDmTranscript = Boolean(raw.ticketDmTranscript)
  }
  const boolKeys: (keyof SettingsInputShape & keyof GuildSettingsPatch)[] = [
    'automodEnabled',
    'eventLogsEnabled',
    'welcomeEnabled',
    'goodbyeEnabled',
    'levelsEnabled',
    'levelsAnnounce',
  ]
  for (const key of boolKeys) {
    const value = raw[key]
    if (value !== undefined && value !== null) {
      ;(patch as Record<string, unknown>)[key] = Boolean(value)
    }
  }
  const requiredKeys: [
    keyof SettingsInputShape & keyof GuildSettingsPatch,
    string,
    number,
  ][] = [
    ['welcomeMessage', 'El mensaje de bienvenida', 2000],
    ['goodbyeMessage', 'El mensaje de despedida', 2000],
  ]
  for (const [key, label, max] of requiredKeys) {
    const value = raw[key]
    if (value === undefined) continue
    ;(patch as Record<string, unknown>)[key] = requiredText(
      String(value ?? ''),
      label,
      max,
    )
  }
  const optionalKeys: [
    keyof SettingsInputShape & keyof GuildSettingsPatch,
    string,
    number,
  ][] = [
    ['welcomeImageUrl', 'La imagen de bienvenida', 500],
    ['goodbyeImageUrl', 'La imagen de despedida', 500],
  ]
  for (const [key, label, max] of optionalKeys) {
    const value = raw[key]
    if (value === undefined) continue
    const text = optionalText(value as string | null | undefined, label, max)
    ;(patch as Record<string, unknown>)[key] = text
  }
  if (raw.welcomeColor !== undefined) {
    patch.welcomeColor = validateColor(
      String(raw.welcomeColor ?? ''),
      'El color de bienvenida',
    )
  }
  if (raw.goodbyeColor !== undefined) {
    patch.goodbyeColor = validateColor(
      String(raw.goodbyeColor ?? ''),
      'El color de despedida',
    )
  }
  if (raw.autoRoleIds !== undefined) {
    const ids = [
      ...new Set(
        (raw.autoRoleIds ?? []).map((id) =>
          assertId(String(id), 'Un autorol', demo),
        ),
      ),
    ]
    if (ids.length > 25) fail('Podés elegir hasta 25 autoroles.')
    patch.autoRoleIds = ids
  }
  if (raw.levelsXpMin !== undefined && raw.levelsXpMin !== null) {
    const value = Number(raw.levelsXpMin)
    if (!Number.isInteger(value) || value < 0 || value > 1000)
      fail('El XP mínimo debe estar entre 0 y 1000.')
    patch.levelsXpMin = value
  }
  if (raw.levelsXpMax !== undefined && raw.levelsXpMax !== null) {
    const value = Number(raw.levelsXpMax)
    if (!Number.isInteger(value) || value < 0 || value > 1000)
      fail('El XP máximo debe estar entre 0 y 1000.')
    patch.levelsXpMax = value
  }
  if (
    raw.levelsCooldownSeconds !== undefined &&
    raw.levelsCooldownSeconds !== null
  ) {
    const value = Number(raw.levelsCooldownSeconds)
    if (!Number.isInteger(value) || value < 0 || value > 86_400)
      fail('El tiempo entre XP debe estar entre 0 y 86400 segundos.')
    patch.levelsCooldownSeconds = value
  }
  if (
    patch.levelsXpMin !== undefined &&
    patch.levelsXpMax !== undefined &&
    patch.levelsXpMax < patch.levelsXpMin
  ) {
    fail('El XP máximo no puede ser menor que el XP mínimo.')
  }
  return patch
}

function parseAutoModInput(
  raw: AutoModRuleInput,
  demo: boolean,
): AutoModRuleInput {
  const name = requiredText(raw.name ?? '', 'El nombre de la regla', 100)
  const triggerType = Number(raw.triggerType)
  if (![1, 3, 4, 5, 6].includes(triggerType))
    fail('El tipo de disparador de AutoMod no es válido.')
  const keywords = (raw.keywordFilter ?? [])
    .map((word) => String(word).trim())
    .filter(Boolean)
  if (keywords.length > 200)
    fail('Una regla puede tener hasta 200 palabras clave.')
  if (keywords.some((word) => word.length > 60))
    fail('Cada palabra clave puede tener hasta 60 caracteres.')
  const patterns = (raw.regexPatterns ?? [])
    .map((word) => String(word).trim())
    .filter(Boolean)
  const allowList = (raw.allowList ?? [])
    .map((word) => String(word).trim())
    .filter(Boolean)
  if (triggerType === 1 && keywords.length === 0)
    fail('Una regla por palabras clave necesita al menos una palabra.')
  const presets =
    triggerType === 4
      ? [...new Set((raw.presets ?? []).map(Number))].filter((p) =>
          [1, 2, 3].includes(p),
        )
      : []
  if (triggerType === 4 && presets.length === 0)
    fail('Elegí al menos una categoría de contenido para la regla.')
  const mentionLimit = triggerType === 5 ? Number(raw.mentionLimit ?? 0) : null
  if (
    triggerType === 5 &&
    (!Number.isInteger(mentionLimit) ||
      (mentionLimit as number) < 1 ||
      (mentionLimit as number) > 50)
  ) {
    fail('El límite de menciones debe estar entre 1 y 50.')
  }
  const blockMessage = Boolean(raw.blockMessage)
  const alertChannelId =
    optionalId(raw.alertChannelId, 'El canal de alertas', demo) ?? null
  const timeoutSeconds =
    raw.timeoutSeconds === null || raw.timeoutSeconds === undefined
      ? null
      : Number(raw.timeoutSeconds)
  if (
    timeoutSeconds !== null &&
    (!Number.isInteger(timeoutSeconds) ||
      timeoutSeconds < 1 ||
      timeoutSeconds > 2_419_200)
  ) {
    fail('El tiempo de aislamiento debe estar entre 1 segundo y 28 días.')
  }
  if (!blockMessage && !alertChannelId && !timeoutSeconds) {
    fail(
      'Elegí al menos una acción: bloquear el mensaje, avisar en un canal o aislar al usuario.',
    )
  }
  const exemptRoles = (raw.exemptRoles ?? [])
    .map((id) => assertId(String(id), 'Un rol exento', demo))
    .slice(0, 20)
  const exemptChannels = (raw.exemptChannels ?? [])
    .map((id) => assertId(String(id), 'Un canal exento', demo))
    .slice(0, 50)
  return {
    name,
    triggerType,
    keywordFilter: keywords,
    regexPatterns: patterns,
    presets,
    mentionLimit,
    allowList,
    blockMessage,
    alertChannelId,
    timeoutSeconds,
    enabled: Boolean(raw.enabled),
    exemptRoles,
    exemptChannels,
  }
}

/* --------------------------------- builder ---------------------------------- */

const builder = new SchemaBuilder<{ Context: GraphQLContext }>({})

const GuildSettingsType = builder
  .objectRef<GuildSettings>('GuildSettings')
  .implement({
    fields: (t) => ({
      guildId: t.exposeID('guildId'),
      logChannelId: t.exposeString('logChannelId', { nullable: true }),
      ticketCategoryId: t.exposeString('ticketCategoryId', { nullable: true }),
      ticketStaffRoleIds: t.field({
        type: ['ID'],
        resolve: (parent) => parent.ticketStaffRoleIds,
      }),
      ticketTranscriptChannelId: t.exposeString('ticketTranscriptChannelId', {
        nullable: true,
      }),
      ticketPanelTitle: t.exposeString('ticketPanelTitle'),
      ticketPanelDescription: t.exposeString('ticketPanelDescription'),
      ticketButtonLabel: t.exposeString('ticketButtonLabel'),
      ticketModalTitle: t.exposeString('ticketModalTitle'),
      ticketSubjectLabel: t.exposeString('ticketSubjectLabel'),
      ticketDescriptionLabel: t.exposeString('ticketDescriptionLabel'),
      ticketWelcomeTitle: t.exposeString('ticketWelcomeTitle'),
      ticketWelcomeDescription: t.exposeString('ticketWelcomeDescription'),
      ticketAccentColor: t.exposeString('ticketAccentColor'),
      ticketMaxOpen: t.exposeInt('ticketMaxOpen'),
      ticketPrefix: t.exposeString('ticketPrefix'),
      commandPrefix: t.exposeString('commandPrefix'),
      ticketDmTranscript: t.exposeBoolean('ticketDmTranscript'),
      automodEnabled: t.exposeBoolean('automodEnabled'),
      automodAlertChannelId: t.exposeString('automodAlertChannelId', {
        nullable: true,
      }),
      eventLogsEnabled: t.exposeBoolean('eventLogsEnabled'),
      welcomeEnabled: t.exposeBoolean('welcomeEnabled'),
      welcomeChannelId: t.exposeString('welcomeChannelId', { nullable: true }),
      welcomeMessage: t.exposeString('welcomeMessage'),
      welcomeImageUrl: t.exposeString('welcomeImageUrl', { nullable: true }),
      welcomeColor: t.exposeString('welcomeColor'),
      goodbyeEnabled: t.exposeBoolean('goodbyeEnabled'),
      goodbyeChannelId: t.exposeString('goodbyeChannelId', { nullable: true }),
      goodbyeMessage: t.exposeString('goodbyeMessage'),
      goodbyeImageUrl: t.exposeString('goodbyeImageUrl', { nullable: true }),
      goodbyeColor: t.exposeString('goodbyeColor'),
      autoRoleIds: t.field({
        type: ['ID'],
        resolve: (parent) => parent.autoRoleIds,
      }),
      levelsEnabled: t.exposeBoolean('levelsEnabled'),
      levelsXpMin: t.exposeInt('levelsXpMin'),
      levelsXpMax: t.exposeInt('levelsXpMax'),
      levelsCooldownSeconds: t.exposeInt('levelsCooldownSeconds'),
      levelsAnnounceChannelId: t.exposeString('levelsAnnounceChannelId', {
        nullable: true,
      }),
      levelsAnnounce: t.exposeBoolean('levelsAnnounce'),
      updatedAt: t.exposeString('updatedAt'),
    }),
  })

const ChannelType = builder
  .objectRef<{
    id: string
    name: string
    type: string
    parentId: string | null
    position: number
  }>('Channel')
  .implement({
    fields: (t) => ({
      id: t.exposeID('id'),
      name: t.exposeString('name'),
      type: t.exposeString('type'),
      parentId: t.exposeID('parentId', { nullable: true }),
      position: t.exposeInt('position'),
    }),
  })

const RoleType = builder
  .objectRef<{
    id: string
    name: string
    color: number
    position: number
    managed: boolean
  }>('Role')
  .implement({
    fields: (t) => ({
      id: t.exposeID('id'),
      name: t.exposeString('name'),
      color: t.exposeInt('color'),
      position: t.exposeInt('position'),
      managed: t.exposeBoolean('managed'),
    }),
  })

const EmojiType = builder
  .objectRef<{
    id: string
    name: string
    animated: boolean
    url: string | null
  }>('GuildEmoji')
  .implement({
    fields: (t) => ({
      id: t.exposeID('id'),
      name: t.exposeString('name'),
      animated: t.exposeBoolean('animated'),
      url: t.exposeString('url', { nullable: true }),
    }),
  })

const GuildResourcesType = builder
  .objectRef<{
    channels: {
      id: string
      name: string
      type: string
      parentId: string | null
      position: number
    }[]
    roles: {
      id: string
      name: string
      color: number
      position: number
      managed: boolean
    }[]
    emojis: {
      id: string
      name: string
      animated: boolean
      url: string | null
    }[]
  }>('GuildResources')
  .implement({
    fields: (t) => ({
      channels: t.field({
        type: [ChannelType],
        resolve: (parent) => parent.channels,
      }),
      roles: t.field({ type: [RoleType], resolve: (parent) => parent.roles }),
      emojis: t.field({
        type: [EmojiType],
        resolve: (parent) => parent.emojis,
      }),
    }),
  })

const TicketPanelType = builder
  .objectRef<TicketPanel>('TicketPanel')
  .implement({
    fields: (t) => ({
      id: t.exposeID('id'),
      channelId: t.exposeID('channelId'),
      messageId: t.exposeID('messageId'),
      title: t.exposeString('title'),
      description: t.exposeString('description'),
      buttonLabel: t.exposeString('buttonLabel'),
      accentColor: t.exposeString('accentColor'),
      createdAt: t.exposeString('createdAt'),
    }),
  })

const TicketType = builder.objectRef<Ticket>('Ticket').implement({
  fields: (t) => ({
    id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
    number: t.exposeInt('number'),
    channelId: t.exposeID('channelId'),
    userId: t.exposeID('userId'),
    userTag: t.exposeString('userTag'),
    subject: t.exposeString('subject'),
    description: t.exposeString('description'),
    status: t.exposeString('status'),
    claimedBy: t.exposeID('claimedBy', { nullable: true }),
    claimedByTag: t.exposeString('claimedByTag', { nullable: true }),
    createdAt: t.exposeString('createdAt'),
    closedAt: t.exposeString('closedAt', { nullable: true }),
    closedByTag: t.exposeString('closedByTag', { nullable: true }),
  }),
})

const TranscriptType = builder
  .objectRef<Omit<Transcript, 'html'>>('Transcript')
  .implement({
    fields: (t) => ({
      id: t.exposeID('id'),
      ticketNumber: t.exposeInt('ticketNumber'),
      subject: t.exposeString('subject'),
      fileName: t.exposeString('fileName'),
      createdAt: t.exposeString('createdAt'),
      url: t.string({ resolve: (parent) => `/transcripts/${parent.id}` }),
    }),
  })

const WarningType = builder.objectRef<Warning>('Warning').implement({
  fields: (t) => ({
    id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
    userId: t.exposeID('userId'),
    userTag: t.exposeString('userTag'),
    moderatorTag: t.exposeString('moderatorTag'),
    reason: t.exposeString('reason'),
    createdAt: t.exposeString('createdAt'),
  }),
})

const ModCaseType = builder.objectRef<ModCase>('ModCase').implement({
  fields: (t) => ({
    id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
    action: t.exposeString('action'),
    userId: t.exposeID('userId', { nullable: true }),
    userTag: t.exposeString('userTag', { nullable: true }),
    moderatorTag: t.exposeString('moderatorTag'),
    reason: t.exposeString('reason', { nullable: true }),
    durationSeconds: t.exposeInt('durationSeconds', { nullable: true }),
    createdAt: t.exposeString('createdAt'),
  }),
})

const ReactionRoleEntryType = builder
  .objectRef<ReactionRole>('ReactionRoleEntry')
  .implement({
    fields: (t) => ({
      id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
      emoji: t.exposeString('emoji'),
      label: t.exposeString('label', { nullable: true }),
      roleIds: t.field({
        type: ['ID'],
        resolve: (parent) => parent.roleIds,
      }),
    }),
  })

const ReactionRoleGroupType = builder
  .objectRef<ReactionRoleGroup>('ReactionRoleGroup')
  .implement({
    fields: (t) => ({
      messageId: t.exposeID('messageId'),
      channelId: t.exposeID('channelId'),
      title: t.exposeString('title', { nullable: true }),
      description: t.exposeString('description', { nullable: true }),
      createdAt: t.exposeString('createdAt'),
      entries: t.field({
        type: [ReactionRoleEntryType],
        resolve: (parent) => parent.entries,
      }),
    }),
  })

const DelegatedRoleType = builder
  .objectRef<ReturnType<typeof listDelegatedRoles>[number]>('DelegatedRole')
  .implement({
    fields: (t) => ({
      id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
      granterRoleId: t.exposeID('granterRoleId'),
      grantedRoleId: t.exposeID('grantedRoleId'),
      createdAt: t.exposeString('createdAt'),
    }),
  })

const CustomCommandType = builder
  .objectRef<ReturnType<typeof listCustomCommands>[number]>('CustomCommand')
  .implement({
    fields: (t) => ({
      id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
      name: t.exposeString('name'),
      response: t.exposeString('response'),
      embedTitle: t.exposeString('embedTitle', { nullable: true }),
      embedDescription: t.exposeString('embedDescription', { nullable: true }),
      embedColor: t.exposeString('embedColor', { nullable: true }),
      deleteTrigger: t.exposeBoolean('deleteTrigger'),
      enabled: t.exposeBoolean('enabled'),
      createdAt: t.exposeString('createdAt'),
      updatedAt: t.exposeString('updatedAt'),
    }),
  })

const EmbedMessageType = builder
  .objectRef<ReturnType<typeof listEmbedMessages>[number]>('EmbedMessage')
  .implement({
    fields: (t) => ({
      id: t.exposeID('id'),
      channelId: t.exposeID('channelId'),
      messageId: t.exposeID('messageId'),
      title: t.exposeString('title', { nullable: true }),
      content: t.exposeString('content', { nullable: true }),
      payload: t.exposeString('payload'),
      createdAt: t.exposeString('createdAt'),
    }),
  })

const AutoModRuleType = builder
  .objectRef<AutoModRule>('AutoModRule')
  .implement({
    fields: (t) => ({
      id: t.exposeID('id'),
      name: t.exposeString('name'),
      triggerType: t.exposeInt('triggerType'),
      keywordFilter: t.exposeStringList('keywordFilter'),
      presets: t.field({ type: ['Int'], resolve: (parent) => parent.presets }),
      mentionLimit: t.exposeInt('mentionLimit', { nullable: true }),
      allowList: t.exposeStringList('allowList'),
      blockMessage: t.exposeBoolean('blockMessage'),
      alertChannelId: t.exposeString('alertChannelId', { nullable: true }),
      timeoutSeconds: t.exposeInt('timeoutSeconds', { nullable: true }),
      enabled: t.exposeBoolean('enabled'),
      exemptRoles: t.exposeIDList('exemptRoles'),
      exemptChannels: t.exposeIDList('exemptChannels'),
    }),
  })

const ActivityType = builder
  .objectRef<ReturnType<typeof listActivity>[number]>('Activity')
  .implement({
    fields: (t) => ({
      id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
      type: t.exposeString('type'),
      actorTag: t.exposeString('actorTag', { nullable: true }),
      summary: t.exposeString('summary'),
      createdAt: t.exposeString('createdAt'),
    }),
  })

const DayStatType = builder
  .objectRef<{ date: string; created: number; closed: number }>('DayStat')
  .implement({
    fields: (t) => ({
      date: t.exposeString('date'),
      created: t.exposeInt('created'),
      closed: t.exposeInt('closed'),
    }),
  })

const BotStatusType = builder
  .objectRef<{
    online: boolean
    username: string | null
    guildCount: number
    lastSeen: string
  }>('BotStatus')
  .implement({
    fields: (t) => ({
      online: t.exposeBoolean('online'),
      username: t.exposeString('username', { nullable: true }),
      guildCount: t.exposeInt('guildCount'),
      lastSeen: t.exposeString('lastSeen'),
    }),
  })

const DashboardType = builder
  .objectRef<{
    openTickets: number
    totalTickets: number
    totalWarnings: number
    ticketsCreated: number
    ticketsClosed: number
    modActions: number
    automodCaught: number
    customCommands: number
    reactionRoleCount: number
    recentActivity: ReturnType<typeof listActivity>
    ticketSeries: { date: string; created: number; closed: number }[]
    bot: {
      online: boolean
      username: string | null
      guildCount: number
      lastSeen: string
    }
  }>('Dashboard')
  .implement({
    fields: (t) => ({
      openTickets: t.exposeInt('openTickets'),
      totalTickets: t.exposeInt('totalTickets'),
      totalWarnings: t.exposeInt('totalWarnings'),
      ticketsCreated: t.exposeInt('ticketsCreated'),
      ticketsClosed: t.exposeInt('ticketsClosed'),
      modActions: t.exposeInt('modActions'),
      automodCaught: t.exposeInt('automodCaught'),
      customCommands: t.exposeInt('customCommands'),
      reactionRoleCount: t.exposeInt('reactionRoleCount'),
      recentActivity: t.field({
        type: [ActivityType],
        resolve: (parent) => parent.recentActivity,
      }),
      ticketSeries: t.field({
        type: [DayStatType],
        resolve: (parent) => parent.ticketSeries,
      }),
      bot: t.field({ type: BotStatusType, resolve: (parent) => parent.bot }),
    }),
  })

/* ------------------------------- input types -------------------------------- */

const GuildSettingsInput = builder.inputType('GuildSettingsInput', {
  fields: (t) => ({
    logChannelId: t.id({ required: false }),
    ticketCategoryId: t.id({ required: false }),
    ticketStaffRoleIds: t.idList({ required: false }),
    ticketTranscriptChannelId: t.id({ required: false }),
    ticketPanelTitle: t.string({ required: false }),
    ticketPanelDescription: t.string({ required: false }),
    ticketButtonLabel: t.string({ required: false }),
    ticketModalTitle: t.string({ required: false }),
    ticketSubjectLabel: t.string({ required: false }),
    ticketDescriptionLabel: t.string({ required: false }),
    ticketWelcomeTitle: t.string({ required: false }),
    ticketWelcomeDescription: t.string({ required: false }),
    ticketAccentColor: t.string({ required: false }),
    ticketMaxOpen: t.int({ required: false }),
    ticketPrefix: t.string({ required: false }),
    commandPrefix: t.string({ required: false }),
    ticketDmTranscript: t.boolean({ required: false }),
    automodEnabled: t.boolean({ required: false }),
    automodAlertChannelId: t.id({ required: false }),
    eventLogsEnabled: t.boolean({ required: false }),
    welcomeEnabled: t.boolean({ required: false }),
    welcomeChannelId: t.id({ required: false }),
    welcomeMessage: t.string({ required: false }),
    welcomeImageUrl: t.string({ required: false }),
    welcomeColor: t.string({ required: false }),
    goodbyeEnabled: t.boolean({ required: false }),
    goodbyeChannelId: t.id({ required: false }),
    goodbyeMessage: t.string({ required: false }),
    goodbyeImageUrl: t.string({ required: false }),
    goodbyeColor: t.string({ required: false }),
    autoRoleIds: t.idList({ required: false }),
    levelsEnabled: t.boolean({ required: false }),
    levelsXpMin: t.int({ required: false }),
    levelsXpMax: t.int({ required: false }),
    levelsCooldownSeconds: t.int({ required: false }),
    levelsAnnounceChannelId: t.id({ required: false }),
    levelsAnnounce: t.boolean({ required: false }),
  }),
})

const TicketPanelInput = builder.inputType('TicketPanelInput', {
  fields: (t) => ({
    channelId: t.id({ required: true }),
    title: t.string({ required: true }),
    description: t.string({ required: true }),
    buttonLabel: t.string({ required: true }),
    accentColor: t.string({ required: false }),
  }),
})

const EmbedFieldInput = builder.inputType('EmbedFieldInput', {
  fields: (t) => ({
    name: t.string({ required: true }),
    value: t.string({ required: true }),
    inline: t.boolean({ required: false }),
  }),
})

const EmbedInput = builder.inputType('EmbedInput', {
  fields: (t) => ({
    title: t.string({ required: false }),
    description: t.string({ required: false }),
    color: t.string({ required: false }),
    authorName: t.string({ required: false }),
    authorIconUrl: t.string({ required: false }),
    footerText: t.string({ required: false }),
    footerIconUrl: t.string({ required: false }),
    imageUrl: t.string({ required: false }),
    thumbnailUrl: t.string({ required: false }),
    fields: t.field({ type: [EmbedFieldInput], required: false }),
  }),
})

const SendEmbedInput = builder.inputType('SendEmbedInput', {
  fields: (t) => ({
    channelId: t.id({ required: true }),
    content: t.string({ required: false }),
    embed: t.field({ type: EmbedInput, required: true }),
  }),
})

const ReactionRoleEntryInput = builder.inputType('ReactionRoleEntryInput', {
  fields: (t) => ({
    emoji: t.string({ required: true }),
    roleIds: t.idList({ required: true }),
    label: t.string({ required: false }),
  }),
})

const CreateReactionRoleGroupInput = builder.inputType(
  'CreateReactionRoleGroupInput',
  {
    fields: (t) => ({
      channelId: t.id({ required: true }),
      title: t.string({ required: true }),
      description: t.string({ required: true }),
      color: t.string({ required: false }),
      entries: t.field({ type: [ReactionRoleEntryInput], required: true }),
    }),
  },
)

const CreateDelegatedRoleInput = builder.inputType('CreateDelegatedRoleInput', {
  fields: (t) => ({
    granterRoleId: t.id({ required: true }),
    grantedRoleId: t.id({ required: true }),
  }),
})

const CustomCommandInput = builder.inputType('CustomCommandInput', {
  fields: (t) => ({
    name: t.string({ required: true }),
    response: t.string({ required: true }),
    embedTitle: t.string({ required: false }),
    embedDescription: t.string({ required: false }),
    embedColor: t.string({ required: false }),
    deleteTrigger: t.boolean({ required: true }),
    enabled: t.boolean({ required: true }),
  }),
})

const CustomCommandPatchInput = builder.inputType('CustomCommandPatchInput', {
  fields: (t) => ({
    name: t.string({ required: false }),
    response: t.string({ required: false }),
    embedTitle: t.string({ required: false }),
    embedDescription: t.string({ required: false }),
    embedColor: t.string({ required: false }),
    deleteTrigger: t.boolean({ required: false }),
    enabled: t.boolean({ required: false }),
  }),
})

const AutoModRuleInputType = builder.inputType('AutoModRuleInput', {
  fields: (t) => ({
    name: t.string({ required: true }),
    triggerType: t.int({ required: true }),
    keywordFilter: t.stringList({ required: false }),
    presets: t.intList({ required: false }),
    mentionLimit: t.int({ required: false }),
    allowList: t.stringList({ required: false }),
    blockMessage: t.boolean({ required: true }),
    alertChannelId: t.id({ required: false }),
    timeoutSeconds: t.int({ required: false }),
    enabled: t.boolean({ required: true }),
    exemptRoles: t.idList({ required: false }),
    exemptChannels: t.idList({ required: false }),
  }),
})

/* ---------------------------- features: #1 - #8 types ----------------------- */

const CreateScheduledMessageInput = builder.inputType(
  'CreateScheduledMessageInput',
  {
    fields: (t) => ({
      channelId: t.id({ required: true }),
      content: t.string({ required: true }),
      embedTitle: t.string({ required: false }),
      embedDescription: t.string({ required: false }),
      embedColor: t.string({ required: false }),
      sendAt: t.string({ required: true }),
    }),
  },
)

const CreatePollInput = builder.inputType('CreatePollInput', {
  fields: (t) => ({
    channelId: t.id({ required: true }),
    question: t.string({ required: true }),
    options: t.stringList({ required: true }),
    allowMultiple: t.boolean({ required: true }),
    anonymous: t.boolean({ required: true }),
    endsAt: t.string({ required: false }),
  }),
})

const CreateGiveawayInput = builder.inputType('CreateGiveawayInput', {
  fields: (t) => ({
    channelId: t.id({ required: true }),
    prize: t.string({ required: true }),
    description: t.string({ required: false }),
    winnersCount: t.int({ required: true }),
    endsAt: t.string({ required: true }),
    requiredRoleId: t.id({ required: false }),
    minLevel: t.int({ required: false }),
  }),
})

const TicketSummaryType = builder
  .objectRef<ReturnType<typeof getTicketSummary>>('TicketSummary')
  .implement({
    fields: (t) => ({
      total: t.exposeInt('total'),
      open: t.exposeInt('open'),
      claimed: t.exposeInt('claimed'),
      closed: t.exposeInt('closed'),
      active: t.exposeInt('active'),
      last7Days: t.exposeInt('last7Days'),
      avgClaimMinutes: t.float({
        nullable: true,
        resolve: (parent) => parent.avgClaimMinutes,
      }),
    }),
  })

const TicketSearchResultType = builder
  .objectRef<ReturnType<typeof searchTicketsDb>[number]>('TicketSearchResult')
  .implement({
    fields: (t) => ({
      ticket: t.field({ type: TicketType, resolve: (parent) => parent.ticket }),
      score: t.exposeFloat('score'),
      snippet: t.exposeString('snippet'),
    }),
  })

const TranscriptAttachmentType = builder
  .objectRef<{ url: string; name: string }>('TranscriptAttachment')
  .implement({
    fields: (t) => ({
      url: t.exposeString('url'),
      name: t.exposeString('name'),
    }),
  })

const TranscriptEmbedType = builder
  .objectRef<{
    title?: string
    description?: string
    fields?: { name: string; value: string }[]
  }>('TranscriptEmbed')
  .implement({
    fields: (t) => ({
      title: t.exposeString('title', { nullable: true }),
      description: t.exposeString('description', { nullable: true }),
    }),
  })

const TranscriptMessageType = builder
  .objectRef<{
    authorId: string
    authorTag: string
    authorAvatarUrl?: string | null
    bot?: boolean
    content: string
    timestamp: string
    attachments: { url: string; name: string }[]
    embeds: { title?: string; description?: string }[]
  }>('TranscriptMessage')
  .implement({
    fields: (t) => ({
      authorId: t.exposeID('authorId'),
      authorTag: t.exposeString('authorTag'),
      authorAvatarUrl: t.exposeString('authorAvatarUrl', { nullable: true }),
      bot: t.boolean({
        nullable: true,
        resolve: (parent) => Boolean(parent.bot),
      }),
      content: t.exposeString('content'),
      timestamp: t.exposeString('timestamp'),
      attachments: t.field({
        type: [TranscriptAttachmentType],
        resolve: (parent) => parent.attachments,
      }),
      embeds: t.field({
        type: [TranscriptEmbedType],
        resolve: (parent) => parent.embeds,
      }),
    }),
  })

const TranscriptMarkerType = builder
  .objectRef<ReturnType<typeof listTranscriptMarkers>[number]>(
    'TranscriptMarker',
  )
  .implement({
    fields: (t) => ({
      id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
      messageIndex: t.exposeInt('messageIndex'),
      label: t.exposeString('label'),
      note: t.exposeString('note', { nullable: true }),
      createdByTag: t.exposeString('createdByTag', { nullable: true }),
      createdAt: t.exposeString('createdAt'),
    }),
  })

const TranscriptReferenceType = builder
  .objectRef<ReturnType<typeof listTranscriptReferences>[number]>(
    'TranscriptReference',
  )
  .implement({
    fields: (t) => ({
      id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
      targetTicketNumber: t.exposeInt('targetTicketNumber'),
      note: t.exposeString('note', { nullable: true }),
      createdByTag: t.exposeString('createdByTag', { nullable: true }),
      createdAt: t.exposeString('createdAt'),
    }),
  })

const TranscriptShareType = builder
  .objectRef<ReturnType<typeof listTranscriptShares>[number]>('TranscriptShare')
  .implement({
    fields: (t) => ({
      token: t.exposeString('token'),
      createdByTag: t.exposeString('createdByTag', { nullable: true }),
      createdAt: t.exposeString('createdAt'),
      expiresAt: t.exposeString('expiresAt'),
      url: t.exposeString('url'),
    }),
  })

const TranscriptDetailType = builder
  .objectRef<{
    transcript: Omit<Transcript, 'html'>
    messages: ReturnType<typeof listTicketMessages>
    markers: ReturnType<typeof listTranscriptMarkers>
    references: ReturnType<typeof listTranscriptReferences>
    shares: ReturnType<typeof listTranscriptShares>
  }>('TranscriptDetail')
  .implement({
    fields: (t) => ({
      transcript: t.field({
        type: TranscriptType,
        resolve: (parent) => parent.transcript,
      }),
      messages: t.field({
        type: [TranscriptMessageType],
        resolve: (parent) => parent.messages,
      }),
      markers: t.field({
        type: [TranscriptMarkerType],
        resolve: (parent) => parent.markers,
      }),
      references: t.field({
        type: [TranscriptReferenceType],
        resolve: (parent) => parent.references,
      }),
      shares: t.field({
        type: [TranscriptShareType],
        resolve: (parent) => parent.shares,
      }),
    }),
  })

const EventLogType = builder
  .objectRef<ReturnType<typeof listEventLogs>[number]>('EventLog')
  .implement({
    fields: (t) => ({
      id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
      type: t.exposeString('type'),
      actorId: t.exposeString('actorId', { nullable: true }),
      actorTag: t.exposeString('actorTag', { nullable: true }),
      targetId: t.exposeString('targetId', { nullable: true }),
      targetTag: t.exposeString('targetTag', { nullable: true }),
      channelId: t.exposeString('channelId', { nullable: true }),
      summary: t.exposeString('summary'),
      details: t.exposeString('details', { nullable: true }),
      createdAt: t.exposeString('createdAt'),
    }),
  })

const MemberLevelType = builder
  .objectRef<MemberLevel>('MemberLevel')
  .implement({
    fields: (t) => ({
      guildId: t.exposeID('guildId'),
      userId: t.exposeID('userId'),
      userTag: t.exposeString('userTag'),
      xp: t.exposeInt('xp'),
      level: t.exposeInt('level'),
      messageCount: t.exposeInt('messageCount'),
      lastXpAt: t.exposeString('lastXpAt', { nullable: true }),
      updatedAt: t.exposeString('updatedAt'),
    }),
  })

const LevelRoleType = builder
  .objectRef<ReturnType<typeof listLevelRoles>[number]>('LevelRole')
  .implement({
    fields: (t) => ({
      id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
      level: t.exposeInt('level'),
      roleId: t.exposeID('roleId'),
      createdAt: t.exposeString('createdAt'),
    }),
  })

const ScheduledMessageType = builder
  .objectRef<ScheduledMessage>('ScheduledMessage')
  .implement({
    fields: (t) => ({
      id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
      channelId: t.exposeID('channelId'),
      content: t.exposeString('content'),
      embedTitle: t.exposeString('embedTitle', { nullable: true }),
      embedDescription: t.exposeString('embedDescription', { nullable: true }),
      embedColor: t.exposeString('embedColor', { nullable: true }),
      sendAt: t.exposeString('sendAt'),
      createdByTag: t.exposeString('createdByTag', { nullable: true }),
      status: t.exposeString('status'),
      sentAt: t.exposeString('sentAt', { nullable: true }),
      createdAt: t.exposeString('createdAt'),
    }),
  })

const PollOptionResultType = builder
  .objectRef<{ index: number; label: string; votes: number }>(
    'PollOptionResult',
  )
  .implement({
    fields: (t) => ({
      index: t.exposeInt('index'),
      label: t.exposeString('label'),
      votes: t.exposeInt('votes'),
    }),
  })

const PollType = builder
  .objectRef<NonNullable<ReturnType<typeof getPoll>>>('Poll')
  .implement({
    fields: (t) => ({
      id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
      channelId: t.exposeID('channelId'),
      messageId: t.exposeString('messageId', { nullable: true }),
      question: t.exposeString('question'),
      options: t.exposeStringList('options'),
      allowMultiple: t.exposeBoolean('allowMultiple'),
      anonymous: t.exposeBoolean('anonymous'),
      status: t.exposeString('status'),
      createdByTag: t.exposeString('createdByTag', { nullable: true }),
      createdAt: t.exposeString('createdAt'),
      endsAt: t.exposeString('endsAt', { nullable: true }),
      results: t.field({
        type: [PollOptionResultType],
        resolve: (parent) => parent.results,
      }),
      totalVotes: t.exposeInt('totalVotes'),
    }),
  })

const GiveawayType = builder.objectRef<Giveaway>('Giveaway').implement({
  fields: (t) => ({
    id: t.field({ type: 'ID', resolve: (parent) => String(parent.id) }),
    channelId: t.exposeID('channelId'),
    messageId: t.exposeString('messageId', { nullable: true }),
    prize: t.exposeString('prize'),
    description: t.exposeString('description', { nullable: true }),
    winnersCount: t.exposeInt('winnersCount'),
    endsAt: t.exposeString('endsAt'),
    requiredRoleId: t.exposeString('requiredRoleId', { nullable: true }),
    minLevel: t.exposeInt('minLevel', { nullable: true }),
    status: t.exposeString('status'),
    createdByTag: t.exposeString('createdByTag', { nullable: true }),
    createdAt: t.exposeString('createdAt'),
    endedAt: t.exposeString('endedAt', { nullable: true }),
    winnerIds: t.exposeIDList('winnerIds'),
    entries: t.exposeInt('entries'),
  }),
})

const AutoModPreviewType = builder
  .objectRef<ReturnType<typeof runAutoModPreview>>('AutoModPreview')
  .implement({
    fields: (t) => ({
      matched: t.exposeBoolean('matched'),
      matches: t.exposeStringList('matches'),
      reason: t.exposeString('reason'),
    }),
  })

/* --------------------------------- queries ---------------------------------- */

builder.queryType({
  fields: (t) => ({
    guildSettings: t.field({
      type: GuildSettingsType,
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return getSettings(ctx.db, guildId)
      },
    }),
    guildResources: t.field({
      type: GuildResourcesType,
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { guildId } = requireGuild(ctx, String(args.guildId))
          return ctx.discord.getResources(guildId)
        }),
    }),
    ticketSummary: t.field({
      type: TicketSummaryType,
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return getTicketSummary(ctx.db, guildId)
      },
    }),
    searchTickets: t.field({
      type: [TicketSearchResultType],
      args: {
        guildId: t.arg.id({ required: true }),
        query: t.arg.string({ required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        const query = String(args.query ?? '').slice(0, 200)
        return searchTicketsDb(ctx.db, guildId, query, 25)
      },
    }),
    ticketMessages: t.field({
      type: [TranscriptMessageType],
      args: {
        guildId: t.arg.id({ required: true }),
        ticketId: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        const ticket = getTicketById(ctx.db, Number(args.ticketId))
        if (!ticket || ticket.guildId !== guildId) return []
        return listTicketMessages(ctx.db, ticket.id)
      },
    }),
    transcriptDetail: t.field({
      type: TranscriptDetailType,
      args: {
        guildId: t.arg.id({ required: true }),
        transcriptId: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        const found = getTranscript(ctx.db, guildId, String(args.transcriptId))
        if (!found) fail('La transcripción no existe.')
        const { html: _html, ...transcript } = found
        return {
          transcript,
          messages: listTicketMessages(ctx.db, transcript.ticketId),
          markers: listTranscriptMarkers(ctx.db, guildId, transcript.id),
          references: listTranscriptReferences(ctx.db, guildId, transcript.id),
          shares: listTranscriptShares(ctx.db, guildId, transcript.id),
        }
      },
    }),
    eventLogs: t.field({
      type: [EventLogType],
      args: {
        guildId: t.arg.id({ required: true }),
        type: t.arg.string({ required: false }),
        query: t.arg.string({ required: false }),
        from: t.arg.string({ required: false }),
        to: t.arg.string({ required: false }),
        limit: t.arg.int({ required: false }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listEventLogs(ctx.db, guildId, {
          type: args.type ?? null,
          query: args.query ?? null,
          from: args.from ?? null,
          to: args.to ?? null,
          limit: args.limit ?? 100,
        })
      },
    }),
    memberLevels: t.field({
      type: [MemberLevelType],
      args: {
        guildId: t.arg.id({ required: true }),
        limit: t.arg.int({ required: false }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listMemberLevels(ctx.db, guildId, args.limit ?? 100)
      },
    }),
    levelRoles: t.field({
      type: [LevelRoleType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listLevelRoles(ctx.db, guildId)
      },
    }),
    scheduledMessages: t.field({
      type: [ScheduledMessageType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listScheduledMessages(ctx.db, guildId)
      },
    }),
    polls: t.field({
      type: [PollType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listPolls(ctx.db, guildId)
      },
    }),
    giveaways: t.field({
      type: [GiveawayType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listGiveaways(ctx.db, guildId)
      },
    }),
    ticketPanels: t.field({
      type: [TicketPanelType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listTicketPanels(ctx.db, guildId)
      },
    }),
    tickets: t.field({
      type: [TicketType],
      args: {
        guildId: t.arg.id({ required: true }),
        filter: t.arg.string({ required: false }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        const filter = args.filter ?? 'all'
        if (!['active', 'all', 'open', 'claimed', 'closed'].includes(filter))
          fail('Filtro de tickets inválido.')
        return listTickets(
          ctx.db,
          guildId,
          filter as 'active' | 'all' | 'open' | 'claimed' | 'closed',
        )
      },
    }),
    transcripts: t.field({
      type: [TranscriptType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listTranscripts(ctx.db, guildId)
      },
    }),
    warnings: t.field({
      type: [WarningType],
      args: {
        guildId: t.arg.id({ required: true }),
        userId: t.arg.string({ required: false }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listWarnings(ctx.db, guildId, args.userId ?? null)
      },
    }),
    modCases: t.field({
      type: [ModCaseType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listModCases(ctx.db, guildId)
      },
    }),
    reactionRoleGroups: t.field({
      type: [ReactionRoleGroupType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listReactionRoleGroups(ctx.db, guildId)
      },
    }),
    delegatedRoles: t.field({
      type: [DelegatedRoleType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listDelegatedRoles(ctx.db, guildId)
      },
    }),
    customCommands: t.field({
      type: [CustomCommandType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listCustomCommands(ctx.db, guildId)
      },
    }),
    embedMessages: t.field({
      type: [EmbedMessageType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listEmbedMessages(ctx.db, guildId)
      },
    }),
    automodRules: t.field({
      type: [AutoModRuleType],
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { guildId } = requireGuild(ctx, String(args.guildId))
          return ctx.discord.listAutoModRules(guildId)
        }),
    }),
    activity: t.field({
      type: [ActivityType],
      args: {
        guildId: t.arg.id({ required: true }),
        limit: t.arg.int({ required: false }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return listActivity(
          ctx.db,
          guildId,
          Math.min(Math.max(args.limit ?? 30, 1), 100),
        )
      },
    }),
    dashboard: t.field({
      type: DashboardType,
      args: { guildId: t.arg.id({ required: true }) },
      resolve: (_root, args, ctx) => {
        const { session, guildId } = requireGuild(ctx, String(args.guildId))
        const since = new Date(
          Date.now() - 7 * 24 * 60 * 60 * 1000,
        ).toISOString()
        const counters = getGuildCounters(ctx.db, guildId, since)
        const bot = getBotStatus(ctx.db)
        return {
          openTickets: listTickets(ctx.db, guildId, 'active').length,
          totalTickets: listTickets(ctx.db, guildId, 'all', 100_000).length,
          totalWarnings: listWarnings(ctx.db, guildId, null, 100_000).length,
          ticketsCreated: counters.ticketsCreated,
          ticketsClosed: counters.ticketsClosed,
          modActions: counters.modActions,
          automodCaught: counters.automodCaught,
          customCommands: listCustomCommands(ctx.db, guildId).length,
          reactionRoleCount: listReactionRoles(ctx.db, guildId).length,
          recentActivity: listActivity(ctx.db, guildId, 8),
          ticketSeries: getTicketSeries(ctx.db, guildId, 7),
          bot: session.demo
            ? {
                online: true,
                username: 'Hades (demo)',
                guildCount: 1,
                lastSeen: new Date().toISOString(),
              }
            : {
                online: bot.online,
                username: bot.username,
                guildCount: bot.guildCount,
                lastSeen: bot.lastSeen,
              },
        }
      },
    }),
  }),
})

/* -------------------------------- mutations --------------------------------- */

builder.mutationType({
  fields: (t) => ({
    updateGuildSettings: t.field({
      type: GuildSettingsType,
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: GuildSettingsInput, required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId, session } = requireGuild(ctx, String(args.guildId))
        const patch = buildSettingsPatch(
          args.input as unknown as SettingsInputShape,
          session.demo,
        )
        return updateSettings(ctx.db, guildId, patch)
      },
    }),

    sendTicketPanel: t.field({
      type: TicketPanelType,
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: TicketPanelInput, required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const settings = getSettings(ctx.db, guildId)
          const input = args.input
          const channelId = assertId(
            String(input.channelId),
            'El canal',
            session.demo,
          )
          const title = requiredText(input.title, 'El título', 256)
          const description = requiredText(
            input.description,
            'La descripción',
            2000,
          )
          const buttonLabel = requiredText(
            input.buttonLabel,
            'El texto del botón',
            80,
          )
          const accentColor = validateColor(
            input.accentColor || settings.ticketAccentColor,
          )
          const message = await ctx.discord.sendMessage(channelId, {
            embeds: [
              {
                title,
                description,
                color: hexToInt(accentColor) ?? 0xb7f36b,
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 1,
                    label: buttonLabel,
                    emoji: { name: '🎫' },
                    custom_id: `ticket:open:${guildId}`,
                  },
                ],
              },
            ],
          })
          const panel = createTicketPanel(ctx.db, {
            guildId,
            channelId,
            messageId: message.id,
            title,
            description,
            buttonLabel,
            accentColor,
          })
          addActivity(ctx.db, {
            guildId,
            type: 'panel_sent',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Panel de tickets «${title}» enviado a <#${channelId}>`,
          })
          return panel
        }),
    }),

    deleteTicketPanel: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const panel = listTicketPanels(ctx.db, guildId).find(
            (item) => item.id === String(args.id),
          )
          if (!panel) fail('El panel ya no existe.')
          await ctx.discord.deleteMessage(panel.channelId, panel.messageId)
          dbDeleteTicketPanel(ctx.db, guildId, panel.id)
          addActivity(ctx.db, {
            guildId,
            type: 'panel_deleted',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Panel de tickets «${panel.title}» eliminado`,
          })
          return true
        }),
    }),

    createReactionRoleGroup: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: CreateReactionRoleGroupInput, required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const input = args.input
          const channelId = assertId(
            String(input.channelId),
            'El canal',
            session.demo,
          )
          const title = requiredText(input.title, 'El título', 256)
          const description = requiredText(
            input.description,
            'La descripción',
            2000,
          )
          const color = validateColor(input.color || '#b7f36b')
          const entries = input.entries ?? []
          if (entries.length < 1 || entries.length > 20)
            fail('Publicá entre 1 y 20 roles por reacción.')
          const seen = new Set<string>()
          const parsedEntries = entries.map((entry) => {
            const emoji = normalizeEmojiKey(String(entry.emoji))
            if (!emoji) fail(`El emoji «${entry.emoji}» no es válido.`)
            if (seen.has(emoji)) fail(`El emoji ${emoji} está repetido.`)
            seen.add(emoji)
            const roleIds = [
              ...new Set(
                (entry.roleIds ?? []).map((id) =>
                  assertId(String(id), 'El rol', session.demo),
                ),
              ),
            ]
            if (roleIds.length === 0)
              fail(`Elegí al menos un rol para el emoji ${emoji}.`)
            if (roleIds.length > 15)
              fail('Cada emoji puede tener hasta 15 roles.')
            return {
              emoji,
              roleIds,
              label: optionalText(entry.label, 'La etiqueta', 100) ?? null,
            }
          })
          const message = await ctx.discord.sendMessage(channelId, {
            embeds: [
              {
                title,
                description,
                color: hexToInt(color) ?? 0xb7f36b,
              },
            ],
          })
          try {
            for (const entry of parsedEntries) {
              await ctx.discord.addReaction(channelId, message.id, entry.emoji)
            }
          } catch (error) {
            await ctx.discord
              .deleteMessage(channelId, message.id)
              .catch(() => undefined)
            throw error
          }
          createReactionRoleGroup(ctx.db, {
            guildId,
            channelId,
            messageId: message.id,
            title,
            description,
          })
          for (const entry of parsedEntries) {
            addReactionRole(ctx.db, {
              guildId,
              channelId,
              messageId: message.id,
              ...entry,
            })
          }
          addActivity(ctx.db, {
            guildId,
            type: 'reaction_roles_created',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Roles por reacción «${title}» publicados en <#${channelId}> (${parsedEntries.length} roles)`,
          })
          return true
        }),
    }),

    deleteReactionRoleGroup: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        messageId: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const messageId = String(args.messageId)
          const group = listReactionRoleGroups(ctx.db, guildId).find(
            (item) => item.messageId === messageId,
          )
          if (!group) fail('El grupo de roles ya no existe.')
          const entries = dbDeleteReactionRoleGroup(ctx.db, guildId, messageId)
          await ctx.discord
            .deleteMessage(group.channelId, messageId)
            .catch(() => undefined)
          addActivity(ctx.db, {
            guildId,
            type: 'reaction_roles_deleted',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Roles por reacción «${group.title ?? 'Sin título'}» eliminados (${entries.length} roles)`,
          })
          return true
        }),
    }),

    createDelegatedRole: t.field({
      type: DelegatedRoleType,
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: CreateDelegatedRoleInput, required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const granterRoleId = assertId(
            String(args.input.granterRoleId),
            'El rol de rango',
            session.demo,
          )
          const grantedRoleId = assertId(
            String(args.input.grantedRoleId),
            'El rol que otorga',
            session.demo,
          )
          if (granterRoleId === grantedRoleId)
            fail('Elegí dos roles distintos.')
          const existing = listDelegatedRoles(ctx.db, guildId)
          if (
            existing.some(
              (rule) =>
                rule.granterRoleId === granterRoleId &&
                rule.grantedRoleId === grantedRoleId,
            )
          )
            fail('Esa regla de roles ya existe.')
          const resources = await ctx.discord
            .getResources(guildId)
            .catch(() => null)
          if (resources) {
            const granter = resources.roles.find(
              (role) => role.id === granterRoleId,
            )
            const granted = resources.roles.find(
              (role) => role.id === grantedRoleId,
            )
            if (!granter) fail('El rol de rango no existe en este servidor.')
            if (!granted) fail('El rol que otorga no existe en este servidor.')
            if (granter.managed || granted.managed)
              fail('No se pueden usar roles gestionados por integraciones.')
          }
          const rule = createDelegatedRole(ctx.db, {
            guildId,
            granterRoleId,
            grantedRoleId,
          })
          const granterName =
            resources?.roles.find((role) => role.id === granterRoleId)?.name ??
            granterRoleId
          const grantedName =
            resources?.roles.find((role) => role.id === grantedRoleId)?.name ??
            grantedRoleId
          addActivity(ctx.db, {
            guildId,
            type: 'delegated_role_created',
            actorId: session.userId,
            actorTag: session.username,
            summary: `@${granterName} ahora puede dar @${grantedName} con /amigo`,
          })
          return rule
        }),
    }),

    deleteDelegatedRole: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const rule = listDelegatedRoles(ctx.db, guildId).find(
            (item) => item.id === Number(args.id),
          )
          if (!rule) fail('La regla de roles ya no existe.')
          dbDeleteDelegatedRole(ctx.db, guildId, rule.id)
          const resources = await ctx.discord
            .getResources(guildId)
            .catch(() => null)
          const granterName =
            resources?.roles.find((role) => role.id === rule.granterRoleId)
              ?.name ?? rule.granterRoleId
          const grantedName =
            resources?.roles.find((role) => role.id === rule.grantedRoleId)
              ?.name ?? rule.grantedRoleId
          addActivity(ctx.db, {
            guildId,
            type: 'delegated_role_deleted',
            actorId: session.userId,
            actorTag: session.username,
            summary: `@${granterName} ya no puede dar @${grantedName} con /amigo`,
          })
          return true
        }),
    }),

    createCustomCommand: t.field({
      type: CustomCommandType,
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: CustomCommandInput, required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        const input = args.input
        const name = normalizeCommandName(input.name)
        if (!name)
          fail(
            'El nombre del comando solo puede tener letras minúsculas, números, guiones y guiones bajos (máx. 32).',
          )
        const response = requiredText(input.response, 'La respuesta', 2000)
        const embedTitle = optionalText(
          input.embedTitle,
          'El título del embed',
          256,
        )
        const embedDescription = optionalText(
          input.embedDescription,
          'La descripción del embed',
          4096,
        )
        const embedColor = optionalText(input.embedColor, 'El color', 20)
        if (embedColor) validateColor(embedColor, 'El color del embed')
        if (getCustomCommand(ctx.db, guildId, name))
          fail(`Ya existe un comando llamado «${name}».`)
        return createCustomCommand(ctx.db, {
          guildId,
          name,
          response,
          embedTitle: embedTitle ?? null,
          embedDescription: embedDescription ?? null,
          embedColor: embedColor ?? null,
          deleteTrigger: Boolean(input.deleteTrigger),
          enabled: Boolean(input.enabled),
        })
      },
    }),

    updateCustomCommand: t.field({
      type: CustomCommandType,
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
        input: t.arg({ type: CustomCommandPatchInput, required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        const id = Number(args.id)
        const current = getCustomCommandById(ctx.db, guildId, id)
        if (!current) fail('El comando no existe.')
        const input = args.input
        const patch: Parameters<typeof dbUpdateCustomCommand>[3] = {}
        if (input.name !== undefined && input.name !== null) {
          const name = normalizeCommandName(input.name)
          if (!name) fail('El nombre del comando no es válido.')
          if (
            name !== current.name &&
            getCustomCommand(ctx.db, guildId, name)
          ) {
            fail(`Ya existe un comando llamado «${name}».`)
          }
          patch.name = name
        }
        if (input.response !== undefined && input.response !== null) {
          patch.response = requiredText(input.response, 'La respuesta', 2000)
        }
        if (input.embedTitle !== undefined)
          patch.embedTitle =
            optionalText(input.embedTitle, 'El título del embed', 256) ?? null
        if (input.embedDescription !== undefined) {
          patch.embedDescription =
            optionalText(
              input.embedDescription,
              'La descripción del embed',
              4096,
            ) ?? null
        }
        if (input.embedColor !== undefined) {
          const color = optionalText(input.embedColor, 'El color', 20)
          if (color) validateColor(color, 'El color del embed')
          patch.embedColor = color ?? null
        }
        if (input.deleteTrigger !== undefined && input.deleteTrigger !== null)
          patch.deleteTrigger = Boolean(input.deleteTrigger)
        if (input.enabled !== undefined && input.enabled !== null)
          patch.enabled = Boolean(input.enabled)
        const updated = dbUpdateCustomCommand(ctx.db, guildId, id, patch)
        if (!updated) fail('El comando no existe.')
        return updated
      },
    }),

    deleteCustomCommand: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { session, guildId } = requireGuild(ctx, String(args.guildId))
        const id = Number(args.id)
        const current = getCustomCommandById(ctx.db, guildId, id)
        if (!current) fail('El comando no existe.')
        const deleted = dbDeleteCustomCommand(ctx.db, guildId, id)
        if (deleted) {
          addActivity(ctx.db, {
            guildId,
            type: 'command_deleted',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Comando personalizado «${current.name}» eliminado`,
          })
        }
        return deleted
      },
    }),

    sendEmbedMessage: t.field({
      type: EmbedMessageType,
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: SendEmbedInput, required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const input = args.input
          const channelId = assertId(
            String(input.channelId),
            'El canal',
            session.demo,
          )
          const content =
            optionalText(input.content, 'El contenido', 2000) ?? null
          const embed = parseEmbedInput(input.embed)
          const payload = { content: content ?? undefined, embeds: [embed] }
          const message = await ctx.discord.sendMessage(channelId, payload)
          const record = createEmbedMessage(ctx.db, {
            guildId,
            channelId,
            messageId: message.id,
            title: embed.title ?? null,
            content,
            payload: JSON.stringify(payload),
          })
          addActivity(ctx.db, {
            guildId,
            type: 'embed_sent',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Embed «${embed.title ?? 'Sin título'}» enviado a <#${channelId}>`,
          })
          return record
        }),
    }),

    deleteEmbedMessage: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const record = listEmbedMessages(ctx.db, guildId, 1000).find(
            (item) => item.id === String(args.id),
          )
          if (!record) fail('El mensaje ya no existe.')
          await ctx.discord.deleteMessage(record.channelId, record.messageId)
          dbDeleteEmbedMessage(ctx.db, guildId, record.id)
          addActivity(ctx.db, {
            guildId,
            type: 'embed_deleted',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Embed «${record.title ?? 'Sin título'}» eliminado de <#${record.channelId}>`,
          })
          return true
        }),
    }),

    claimTicket: t.field({
      type: TicketType,
      args: {
        guildId: t.arg.id({ required: true }),
        ticketId: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const ticket = getTicketById(ctx.db, Number(args.ticketId))
          if (!ticket || ticket.guildId !== guildId)
            fail('El ticket no existe.')
          if (ticket.status === 'closed') fail('El ticket ya está cerrado.')
          const updated = claimTicket(
            ctx.db,
            ticket.id,
            session.userId,
            session.username,
          )
          await ctx.discord
            .sendMessage(ticket.channelId, {
              content: `🔒 Ticket reclamado por ${session.username} desde el panel.`,
            })
            .catch((error: unknown) => {
              console.warn('[api] No se pudo avisar el reclamo:', error)
            })
          addActivity(ctx.db, {
            guildId,
            type: 'ticket_claimed',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Ticket #${String(ticket.number).padStart(4, '0')} reclamado desde el panel`,
          })
          return updated ?? ticket
        }),
    }),

    closeTicket: t.field({
      type: TicketType,
      args: {
        guildId: t.arg.id({ required: true }),
        ticketId: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const ticket = getTicketById(ctx.db, Number(args.ticketId))
          if (!ticket || ticket.guildId !== guildId)
            fail('El ticket no existe.')
          if (ticket.status === 'closed') return ticket
          const closedAt = new Date().toISOString()
          const settings = getSettings(ctx.db, guildId)
          let messages: Awaited<
            ReturnType<DiscordService['getChannelMessages']>
          > = []
          try {
            messages = await ctx.discord.getChannelMessages(
              ticket.channelId,
              100,
            )
          } catch (error) {
            console.warn('[api] No se pudieron leer los mensajes:', error)
          }
          saveTicketMessages(ctx.db, guildId, ticket.id, messages)
          const guildName =
            session.guilds.find((guild) => guild.id === guildId)?.name ??
            guildId
          const html = buildTranscriptHtml({
            ticket,
            guildName,
            closedByTag: session.username,
            closedAt,
            messages,
          })
          createTranscript(ctx.db, {
            ticketId: ticket.id,
            guildId,
            channelId: ticket.channelId,
            ticketNumber: ticket.number,
            subject: ticket.subject,
            fileName: transcriptFileName(ticket.number, ticket.userTag),
            html,
          })
          closeTicket(
            ctx.db,
            ticket.id,
            session.userId,
            session.username,
            closedAt,
          )
          try {
            await ctx.discord.deleteChannel(ticket.channelId)
          } catch (error) {
            console.warn(
              '[api] No se pudo eliminar el canal del ticket:',
              error,
            )
          }
          addActivity(ctx.db, {
            guildId,
            type: 'ticket_closed',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Ticket #${String(ticket.number).padStart(4, '0')} cerrado desde el panel (${messages.length} mensajes, prefijo ${settings.ticketPrefix})`,
          })
          return getTicketById(ctx.db, ticket.id) ?? ticket
        }),
    }),

    transferTicket: t.field({
      type: TicketType,
      args: {
        guildId: t.arg.id({ required: true }),
        ticketId: t.arg.id({ required: true }),
        toUserId: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const ticket = getTicketById(ctx.db, Number(args.ticketId))
          if (!ticket || ticket.guildId !== guildId)
            fail('El ticket no existe.')
          if (ticket.status === 'closed') fail('El ticket ya está cerrado.')
          const toId = assertId(
            String(args.toUserId),
            'El usuario destino',
            session.demo,
          )
          const updated = dbTransferTicket(ctx.db, ticket.id, toId, toId)
          await ctx.discord
            .sendMessage(ticket.channelId, {
              content: `➡️ Ticket derivado a <@${toId}> por ${session.username} desde el panel.`,
            })
            .catch((error: unknown) => {
              console.warn('[api] No se pudo avisar la derivación:', error)
            })
          addActivity(ctx.db, {
            guildId,
            type: 'ticket_transferred',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Ticket #${String(ticket.number).padStart(4, '0')} derivado a ${toId}`,
          })
          return updated ?? ticket
        }),
    }),

    addTranscriptMarker: t.field({
      type: TranscriptMarkerType,
      args: {
        guildId: t.arg.id({ required: true }),
        transcriptId: t.arg.id({ required: true }),
        messageIndex: t.arg.int({ required: true }),
        label: t.arg.string({ required: true }),
        note: t.arg.string({ required: false }),
      },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const transcript = getTranscript(
            ctx.db,
            guildId,
            String(args.transcriptId),
          )
          if (!transcript) fail('La transcripción no existe.')
          const label = requiredText(
            String(args.label ?? ''),
            'La etiqueta',
            120,
          )
          const note = optionalText(args.note, 'La nota', 500) ?? null
          if (Number(args.messageIndex) < 0)
            fail('El índice del mensaje no es válido.')
          return createTranscriptMarker(ctx.db, {
            guildId,
            transcriptId: transcript.id,
            messageIndex: Number(args.messageIndex),
            label,
            note,
            createdByTag: session.username,
          })
        }),
    }),

    deleteTranscriptMarker: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return deleteTranscriptMarker(ctx.db, guildId, Number(args.id))
      },
    }),

    addTranscriptReference: t.field({
      type: TranscriptReferenceType,
      args: {
        guildId: t.arg.id({ required: true }),
        transcriptId: t.arg.id({ required: true }),
        targetTicketNumber: t.arg.int({ required: true }),
        note: t.arg.string({ required: false }),
      },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const transcript = getTranscript(
            ctx.db,
            guildId,
            String(args.transcriptId),
          )
          if (!transcript) fail('La transcripción no existe.')
          const target = Number(args.targetTicketNumber)
          if (!Number.isInteger(target) || target < 1)
            fail('El número de ticket no es válido.')
          return createTranscriptReference(ctx.db, {
            guildId,
            transcriptId: transcript.id,
            targetTicketNumber: target,
            note: optionalText(args.note, 'La nota', 500) ?? null,
            createdByTag: session.username,
          })
        }),
    }),

    deleteTranscriptReference: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return deleteTranscriptReference(ctx.db, guildId, Number(args.id))
      },
    }),

    createTranscriptShare: t.field({
      type: TranscriptShareType,
      args: {
        guildId: t.arg.id({ required: true }),
        transcriptId: t.arg.id({ required: true }),
        days: t.arg.int({ required: false }),
      },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const transcript = getTranscript(
            ctx.db,
            guildId,
            String(args.transcriptId),
          )
          if (!transcript) fail('La transcripción no existe.')
          return createTranscriptShare(ctx.db, {
            guildId,
            transcriptId: transcript.id,
            createdByTag: session.username,
            days: args.days ?? 7,
          })
        }),
    }),

    addLevelRole: t.field({
      type: LevelRoleType,
      args: {
        guildId: t.arg.id({ required: true }),
        level: t.arg.int({ required: true }),
        roleId: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const level = Number(args.level)
          if (!Number.isInteger(level) || level < 1 || level > 1000)
            fail('El nivel debe estar entre 1 y 1000.')
          const roleId = assertId(String(args.roleId), 'El rol', session.demo)
          const created = createLevelRole(ctx.db, { guildId, level, roleId })
          addActivity(ctx.db, {
            guildId,
            type: 'level_role_created',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Rol por nivel ${level} agregado`,
          })
          return created
        }),
    }),

    deleteWarning: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { session, guildId } = requireGuild(ctx, String(args.guildId))
        const id = Number(args.id)
        if (!Number.isInteger(id) || id < 1) fail('La advertencia no existe.')
        const deleted = deleteWarning(ctx.db, guildId, id)
        if (!deleted) fail('La advertencia no existe.')
        addActivity(ctx.db, {
          guildId,
          type: 'warning_deleted',
          actorId: session.userId,
          actorTag: session.username,
          summary: `Advertencia #${id} eliminada`,
        })
        return true
      },
    }),

    deleteLevelRole: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { guildId } = requireGuild(ctx, String(args.guildId))
        return deleteLevelRole(ctx.db, guildId, Number(args.id))
      },
    }),

    createScheduledMessage: t.field({
      type: ScheduledMessageType,
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: CreateScheduledMessageInput, required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const input = args.input
          const channelId = assertId(
            String(input.channelId),
            'El canal',
            session.demo,
          )
          const content = requiredText(
            String(input.content ?? ''),
            'El mensaje',
            2000,
          )
          const embedTitle =
            optionalText(input.embedTitle, 'El título del embed', 256) ?? null
          const embedDescription =
            optionalText(
              input.embedDescription,
              'La descripción del embed',
              4000,
            ) ?? null
          const rawColor = input.embedColor?.trim()
          const embedColor = rawColor
            ? validateColor(rawColor, 'El color del embed')
            : null
          if (embedTitle || embedDescription) {
            if (embedDescription && embedDescription.length > 4000) {
              fail('La descripción del embed no puede superar 4000 caracteres.')
            }
          }
          const sendAt = parseIsoDate(
            String(input.sendAt ?? ''),
            'La fecha de envío',
            { future: true },
          )
          const created = createScheduledMessage(ctx.db, {
            guildId,
            channelId,
            content,
            embedTitle,
            embedDescription,
            embedColor,
            sendAt,
            createdBy: session.userId,
            createdByTag: session.username,
          })
          addActivity(ctx.db, {
            guildId,
            type: 'scheduled_created',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Mensaje programado para <#${channelId}>`,
          })
          return created
        }),
    }),

    cancelScheduledMessage: t.field({
      type: ScheduledMessageType,
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { guildId } = requireGuild(ctx, String(args.guildId))
          const cancelled = cancelScheduledMessage(
            ctx.db,
            guildId,
            Number(args.id),
          )
          if (!cancelled) fail('El mensaje programado no existe.')
          return cancelled
        }),
    }),

    createPoll: t.field({
      type: PollType,
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: CreatePollInput, required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const input = args.input
          const channelId = assertId(
            String(input.channelId),
            'El canal',
            session.demo,
          )
          const question = requiredText(
            String(input.question ?? ''),
            'La pregunta',
            300,
          )
          const options = (input.options ?? [])
            .map((option) => String(option).trim())
            .filter(Boolean)
            .map((option, index) => {
              if (option.length > 80)
                fail(`La opción ${index + 1} no puede superar 80 caracteres.`)
              return option
            })
          if (options.length < 2 || options.length > 5)
            fail('La encuesta necesita entre 2 y 5 opciones.')
          if (
            new Set(options.map((option) => option.toLowerCase())).size !==
            options.length
          ) {
            fail('Las opciones no pueden repetirse.')
          }
          const endsAt = input.endsAt
            ? parseIsoDate(String(input.endsAt), 'El cierre', {
                future: true,
              })
            : null
          const created = createPoll(ctx.db, {
            guildId,
            channelId,
            question,
            options,
            allowMultiple: Boolean(input.allowMultiple),
            anonymous: Boolean(input.anonymous),
            createdByTag: session.username,
            endsAt,
          })
          addActivity(ctx.db, {
            guildId,
            type: 'poll_created',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Encuesta «${question}» publicada en <#${channelId}>`,
          })
          return created
        }),
    }),

    closePoll: t.field({
      type: PollType,
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { guildId } = requireGuild(ctx, String(args.guildId))
          const existing = getPoll(ctx.db, Number(args.id))
          if (!existing || existing.guildId !== guildId)
            fail('La encuesta no existe.')
          return closePoll(ctx.db, existing.id) ?? existing
        }),
    }),

    createGiveaway: t.field({
      type: GiveawayType,
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: CreateGiveawayInput, required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const input = args.input
          const channelId = assertId(
            String(input.channelId),
            'El canal',
            session.demo,
          )
          const prize = requiredText(
            String(input.prize ?? ''),
            'El premio',
            200,
          )
          const winnersCount = Number(input.winnersCount)
          if (
            !Number.isInteger(winnersCount) ||
            winnersCount < 1 ||
            winnersCount > 20
          )
            fail('La cantidad de ganadores debe estar entre 1 y 20.')
          const endsAt = parseIsoDate(
            String(input.endsAt ?? ''),
            'El cierre del sorteo',
            { future: true },
          )
          const requiredRoleId =
            optionalId(
              input.requiredRoleId,
              'El rol requerido',
              session.demo,
            ) ?? null
          const minLevel =
            input.minLevel === null || input.minLevel === undefined
              ? null
              : Number(input.minLevel)
          if (
            minLevel !== null &&
            (!Number.isInteger(minLevel) || minLevel < 0 || minLevel > 1000)
          )
            fail('El nivel mínimo debe estar entre 0 y 1000.')
          const created = createGiveaway(ctx.db, {
            guildId,
            channelId,
            prize,
            description:
              optionalText(input.description, 'La descripción', 1000) ?? null,
            winnersCount,
            endsAt,
            requiredRoleId,
            minLevel,
            createdByTag: session.username,
          })
          addActivity(ctx.db, {
            guildId,
            type: 'giveaway_created',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Sorteo «${prize}» publicado en <#${channelId}>`,
          })
          return created
        }),
    }),

    endGiveaway: t.field({
      type: GiveawayType,
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
        action: t.arg.string({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(() => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const giveaway = getGiveaway(ctx.db, Number(args.id))
          if (!giveaway || giveaway.guildId !== guildId)
            fail('El sorteo no existe.')
          if (giveaway.status !== 'open') fail('El sorteo ya está cerrado.')
          const action = String(args.action)
          if (action !== 'end' && action !== 'cancel')
            fail('La acción del sorteo no es válida.')
          const winners =
            action === 'end' ? pickGiveawayWinners(ctx.db, giveaway.id) : []
          const updated = closeGiveaway(
            ctx.db,
            giveaway.id,
            winners,
            action === 'end' ? 'ended' : 'cancelled',
          )
          addActivity(ctx.db, {
            guildId,
            type: 'giveaway_closed',
            actorId: session.userId,
            actorTag: session.username,
            summary:
              action === 'end'
                ? `Sorteo «${giveaway.prize}» cerrado con ${winners.length} ganador(es)`
                : `Sorteo «${giveaway.prize}» cancelado`,
          })
          return updated ?? giveaway
        }),
    }),

    previewAutoMod: t.field({
      type: AutoModPreviewType,
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: AutoModRuleInputType, required: true }),
        text: t.arg.string({ required: true }),
      },
      resolve: (_root, args, ctx) => {
        const { session } = requireGuild(ctx, String(args.guildId))
        const input = parseAutoModInput(
          args.input as unknown as AutoModRuleInput,
          session.demo,
        )
        const text = String(args.text ?? '').slice(0, 2000)
        return runAutoModPreview(input, text)
      },
    }),

    createAutoModRule: t.field({
      type: AutoModRuleType,
      args: {
        guildId: t.arg.id({ required: true }),
        input: t.arg({ type: AutoModRuleInputType, required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const input = parseAutoModInput(
            args.input as unknown as AutoModRuleInput,
            session.demo,
          )
          const rule = await ctx.discord.createAutoModRule(guildId, input)
          addActivity(ctx.db, {
            guildId,
            type: 'automod_rule_created',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Regla de AutoMod «${rule.name}» creada`,
          })
          return rule
        }),
    }),

    updateAutoModRule: t.field({
      type: AutoModRuleType,
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
        input: t.arg({ type: AutoModRuleInputType, required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          const input = parseAutoModInput(
            args.input as unknown as AutoModRuleInput,
            session.demo,
          )
          const rule = await ctx.discord.updateAutoModRule(
            guildId,
            String(args.id),
            input,
          )
          addActivity(ctx.db, {
            guildId,
            type: 'automod_rule_updated',
            actorId: session.userId,
            actorTag: session.username,
            summary: `Regla de AutoMod «${rule.name}» actualizada`,
          })
          return rule
        }),
    }),

    deleteAutoModRule: t.field({
      type: 'Boolean',
      args: {
        guildId: t.arg.id({ required: true }),
        id: t.arg.id({ required: true }),
      },
      resolve: (_root, args, ctx) =>
        guard(async () => {
          const { session, guildId } = requireGuild(ctx, String(args.guildId))
          await ctx.discord.deleteAutoModRule(guildId, String(args.id))
          addActivity(ctx.db, {
            guildId,
            type: 'automod_rule_deleted',
            actorId: session.userId,
            actorTag: session.username,
            summary: 'Regla de AutoMod eliminada',
          })
          return true
        }),
    }),
  }),
})

export const schema = builder.toSchema()
