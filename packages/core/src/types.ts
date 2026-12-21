export interface GuildSettings {
  guildId: string
  logChannelId: string | null
  ticketCategoryId: string | null
  ticketStaffRoleIds: string[]
  ticketTranscriptChannelId: string | null
  ticketPanelTitle: string
  ticketPanelDescription: string
  ticketButtonLabel: string
  ticketModalTitle: string
  ticketSubjectLabel: string
  ticketDescriptionLabel: string
  ticketWelcomeTitle: string
  ticketWelcomeDescription: string
  ticketAccentColor: string
  ticketMaxOpen: number
  ticketPrefix: string
  commandPrefix: string
  ticketDmTranscript: boolean
  ticketCounter: number
  automodEnabled: boolean
  automodAlertChannelId: string | null
  eventLogsEnabled: boolean
  welcomeEnabled: boolean
  welcomeChannelId: string | null
  welcomeMessage: string
  welcomeImageUrl: string | null
  welcomeColor: string
  goodbyeEnabled: boolean
  goodbyeChannelId: string | null
  goodbyeMessage: string
  goodbyeImageUrl: string | null
  goodbyeColor: string
  autoRoleIds: string[]
  levelsEnabled: boolean
  levelsXpMin: number
  levelsXpMax: number
  levelsCooldownSeconds: number
  levelsAnnounceChannelId: string | null
  levelsAnnounce: boolean
  updatedAt: string
}

export type GuildSettingsPatch = Partial<
  Omit<GuildSettings, 'guildId' | 'updatedAt' | 'ticketCounter'>
>

export interface TicketPanel {
  id: string
  guildId: string
  channelId: string
  messageId: string
  title: string
  description: string
  buttonLabel: string
  accentColor: string
  createdAt: string
}

export type TicketStatus = 'open' | 'claimed' | 'closed'

export interface Ticket {
  id: number
  guildId: string
  number: number
  channelId: string
  userId: string
  userTag: string
  subject: string
  description: string
  status: TicketStatus
  claimedBy: string | null
  claimedByTag: string | null
  welcomeMessageId: string | null
  createdAt: string
  closedAt: string | null
  closedBy: string | null
  closedByTag: string | null
}

export interface Transcript {
  id: string
  ticketId: number
  guildId: string
  channelId: string
  ticketNumber: number
  subject: string
  fileName: string
  html: string
  createdAt: string
}

export interface Warning {
  id: number
  guildId: string
  userId: string
  userTag: string
  moderatorId: string
  moderatorTag: string
  reason: string
  createdAt: string
}

export type ModAction =
  | 'ban'
  | 'kick'
  | 'timeout'
  | 'untimeout'
  | 'warn'
  | 'purge'
  | 'slowmode'
  | 'lock'
  | 'unlock'

export interface ModCase {
  id: number
  guildId: string
  action: ModAction
  userId: string | null
  userTag: string | null
  moderatorId: string
  moderatorTag: string
  reason: string | null
  durationSeconds: number | null
  createdAt: string
}

export interface ReactionRole {
  id: number
  guildId: string
  channelId: string
  messageId: string
  emoji: string
  label: string | null
  roleIds: string[]
  createdAt: string
}

export interface ReactionRoleGroup {
  guildId: string
  channelId: string
  messageId: string
  title: string | null
  description: string | null
  createdAt: string
  entries: ReactionRole[]
}

export interface DelegatedRole {
  id: number
  guildId: string
  granterRoleId: string
  grantedRoleId: string
  createdAt: string
}

export interface CustomCommand {
  id: number
  guildId: string
  name: string
  response: string
  embedTitle: string | null
  embedDescription: string | null
  embedColor: string | null
  deleteTrigger: boolean
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export interface EmbedMessage {
  id: string
  guildId: string
  channelId: string
  messageId: string
  title: string | null
  content: string | null
  payload: string
  createdAt: string
}

export interface Activity {
  id: number
  guildId: string
  type: string
  actorId: string | null
  actorTag: string | null
  summary: string
  createdAt: string
}

export interface BotStatus {
  lastSeen: string
  username: string | null
  guildCount: number
  online: boolean
}

export interface Session {
  id: string
  userId: string
  username: string
  globalName: string | null
  avatar: string | null
  accessToken: string
  guilds: SessionGuild[]
  demo: boolean
  createdAt: string
  expiresAt: string
}

export interface SessionGuild {
  id: string
  name: string
  icon: string | null
  owner: boolean
  permissions: string
}

export interface TranscriptMessage {
  authorId: string
  authorTag: string
  authorAvatarUrl?: string | null
  bot?: boolean
  timestamp: string
  content: string
  attachments: { url: string; name: string }[]
  embeds: {
    title?: string
    description?: string
    fields?: { name: string; value: string }[]
  }[]
}

export interface EmbedFieldInput {
  name: string
  value: string
  inline?: boolean
}

export interface EmbedInput {
  title?: string | null
  description?: string | null
  color?: string | null
  authorName?: string | null
  authorIconUrl?: string | null
  footerText?: string | null
  footerIconUrl?: string | null
  imageUrl?: string | null
  thumbnailUrl?: string | null
  fields?: EmbedFieldInput[] | null
}

export interface DiscordEmbedPayload {
  title?: string
  description?: string
  color?: number
  author?: { name: string; icon_url?: string }
  footer?: { text: string; icon_url?: string }
  image?: { url: string }
  thumbnail?: { url: string }
  fields?: { name: string; value: string; inline: boolean }[]
  timestamp?: string
}

/* --------------------------- tickets: summary & search --------------------------- */

export interface TicketSummary {
  total: number
  open: number
  claimed: number
  closed: number
  active: number
  last7Days: number
  avgClaimMinutes: number | null
}

export interface TicketSearchResult {
  ticket: Ticket
  score: number
  snippet: string
}

/* ------------------------------ transcript extras ------------------------------ */

export interface TranscriptMarker {
  id: number
  guildId: string
  transcriptId: string
  messageIndex: number
  label: string
  note: string | null
  createdByTag: string | null
  createdAt: string
}

export interface TranscriptReference {
  id: number
  guildId: string
  transcriptId: string
  targetTicketNumber: number
  note: string | null
  createdByTag: string | null
  createdAt: string
}

export interface TranscriptShare {
  token: string
  guildId: string
  transcriptId: string
  createdByTag: string | null
  createdAt: string
  expiresAt: string
  url: string
}

/* --------------------------------- event logs ---------------------------------- */

export interface EventLog {
  id: number
  guildId: string
  type: string
  actorId: string | null
  actorTag: string | null
  targetId: string | null
  targetTag: string | null
  channelId: string | null
  summary: string
  details: string | null
  createdAt: string
}

/* ------------------------------- levels & roles -------------------------------- */

export interface MemberLevel {
  guildId: string
  userId: string
  userTag: string
  xp: number
  level: number
  messageCount: number
  lastXpAt: string | null
  updatedAt: string
}

export interface LevelRole {
  id: number
  guildId: string
  level: number
  roleId: string
  createdAt: string
}

export interface XpResult {
  before: MemberLevel
  after: MemberLevel
  leveledUp: boolean
}

/* ---------------------------- scheduled messages ----------------------------- */

export type ScheduledStatus = 'pending' | 'sent' | 'cancelled' | 'failed'

export interface ScheduledMessage {
  id: number
  guildId: string
  channelId: string
  content: string
  embedTitle: string | null
  embedDescription: string | null
  embedColor: string | null
  sendAt: string
  createdBy: string | null
  createdByTag: string | null
  status: ScheduledStatus
  sentAt: string | null
  createdAt: string
}

/* ------------------------------ polls & giveaways ------------------------------ */

export interface PollOptionResult {
  index: number
  label: string
  votes: number
}

export interface Poll {
  id: number
  guildId: string
  channelId: string
  messageId: string | null
  question: string
  options: string[]
  allowMultiple: boolean
  anonymous: boolean
  status: 'open' | 'closed'
  createdByTag: string | null
  createdAt: string
  endsAt: string | null
  results: PollOptionResult[]
  totalVotes: number
}

export interface Giveaway {
  id: number
  guildId: string
  channelId: string
  messageId: string | null
  prize: string
  description: string | null
  winnersCount: number
  endsAt: string
  requiredRoleId: string | null
  minLevel: number | null
  status: 'open' | 'ended' | 'cancelled'
  createdByTag: string | null
  createdAt: string
  endedAt: string | null
  winnerIds: string[]
  entries: number
}
