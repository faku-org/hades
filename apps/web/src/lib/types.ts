export interface User {
  id: string
  username: string
  globalName: string | null
  avatar: string | null
  demo: boolean
}

export interface SessionGuild {
  id: string
  name: string
  icon: string | null
  owner: boolean
  permissions: string
}

export interface BotStatus {
  online: boolean
  username: string | null
  guildCount: number
  lastSeen: string
}

export interface MeResponse {
  user: User
  guilds: SessionGuild[]
  inviteUrl: string | null
  config: {
    demoMode: boolean
    oauthConfigured: boolean
    botConfigured: boolean
  }
  bot: BotStatus
}

export interface PublicConfig {
  oauthConfigured: boolean
  demoMode: boolean
  inviteUrl: string | null
}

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

export interface Channel {
  id: string
  name: string
  type: 'text' | 'category' | 'voice' | 'forum' | 'announcement' | 'other'
  parentId: string | null
  position: number
}

export interface Role {
  id: string
  name: string
  color: number
  position: number
  managed: boolean
}

export interface ResourceEmoji {
  id: string
  name: string
  animated: boolean
  url: string | null
}

export interface GuildResources {
  channels: Channel[]
  roles: Role[]
  emojis: ResourceEmoji[]
}

export interface TicketPanel {
  id: string
  channelId: string
  messageId: string
  title: string
  description: string
  buttonLabel: string
  accentColor: string
  createdAt: string
}

export interface Ticket {
  id: string
  number: number
  channelId: string
  userId: string
  userTag: string
  subject: string
  description: string
  status: 'open' | 'claimed' | 'closed'
  claimedBy: string | null
  claimedByTag: string | null
  createdAt: string
  closedAt: string | null
  closedByTag: string | null
}

export interface Transcript {
  id: string
  ticketNumber: number
  subject: string
  fileName: string
  createdAt: string
  url: string
}

export interface Warning {
  id: string
  userId: string
  userTag: string
  moderatorTag: string
  reason: string
  createdAt: string
}

export interface ModCase {
  id: string
  action: string
  userId: string | null
  userTag: string | null
  moderatorTag: string
  reason: string | null
  durationSeconds: number | null
  createdAt: string
}

export interface ReactionRoleEntry {
  id: string
  emoji: string
  label: string | null
  roleIds: string[]
}

export interface ReactionRoleGroup {
  messageId: string
  channelId: string
  title: string | null
  description: string | null
  createdAt: string
  entries: ReactionRoleEntry[]
}

export interface DelegatedRole {
  id: string
  granterRoleId: string
  grantedRoleId: string
  createdAt: string
}

export interface CustomCommand {
  id: string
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

export interface EmbedField {
  name: string
  value: string
  inline?: boolean | null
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
  fields?: EmbedField[] | null
}

export interface EmbedMessage {
  id: string
  channelId: string
  messageId: string
  title: string | null
  content: string | null
  payload: string
  createdAt: string
}

export interface AutoModRule {
  id: string
  name: string
  triggerType: number
  keywordFilter: string[]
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

export interface Activity {
  id: string
  type: string
  actorTag: string | null
  summary: string
  createdAt: string
}

export interface DayStat {
  date: string
  created: number
  closed: number
}

export interface Dashboard {
  openTickets: number
  totalTickets: number
  totalWarnings: number
  ticketsCreated: number
  ticketsClosed: number
  modActions: number
  automodCaught: number
  customCommands: number
  reactionRoleCount: number
  recentActivity: Activity[]
  ticketSeries: DayStat[]
  bot: BotStatus
}

/* --------------------------- tickets & transcripciones --------------------------- */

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
  score: number
  snippet: string
  ticket: Ticket
}

export interface MessageAttachment {
  url: string
  name: string
}

export interface MessageEmbed {
  title: string | null
  description: string | null
}

export interface TranscriptMessage {
  authorId: string
  authorTag: string
  authorAvatarUrl: string | null
  bot: boolean
  content: string
  timestamp: string
  attachments: MessageAttachment[]
  embeds: MessageEmbed[]
}

export interface TranscriptMarker {
  id: string
  messageIndex: number
  label: string
  note: string | null
  createdByTag: string
  createdAt: string
}

export interface TranscriptReference {
  id: string
  targetTicketNumber: number
  note: string | null
  createdByTag: string
  createdAt: string
}

export interface TranscriptShare {
  token: string
  createdAt: string
  expiresAt: string
  url: string
}

export interface TranscriptDetail {
  transcript: Transcript
  messages: TranscriptMessage[]
  markers: TranscriptMarker[]
  references: TranscriptReference[]
  shares: TranscriptShare[]
}

/* ----------------------------------- logs ------------------------------------ */

export interface EventLog {
  id: string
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

/* ---------------------------------- niveles ---------------------------------- */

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
  id: string
  level: number
  roleId: string
  createdAt: string
}

/* ------------------------------ mensajes programados ------------------------------ */

export interface ScheduledMessage {
  id: string
  channelId: string
  content: string
  embedTitle: string | null
  embedDescription: string | null
  embedColor: string | null
  sendAt: string
  createdByTag: string
  status: string
  sentAt: string | null
  createdAt: string
}

export interface CreateScheduledMessageInput {
  channelId: string
  content: string
  embedTitle?: string | null
  embedDescription?: string | null
  embedColor?: string | null
  sendAt: string
}

/* --------------------------- encuestas y sorteos --------------------------- */

export interface PollResult {
  index: number
  label: string
  votes: number
}

export interface Poll {
  id: string
  channelId: string
  messageId: string | null
  question: string
  options: string[]
  allowMultiple: boolean
  anonymous: boolean
  status: string
  createdByTag: string
  createdAt: string
  endsAt: string | null
  results: PollResult[]
  totalVotes: number
}

export interface CreatePollInput {
  channelId: string
  question: string
  options: string[]
  allowMultiple: boolean
  anonymous: boolean
  endsAt?: string | null
}

export interface Giveaway {
  id: string
  channelId: string
  messageId: string | null
  prize: string
  description: string | null
  winnersCount: number
  endsAt: string
  requiredRoleId: string | null
  minLevel: number | null
  status: string
  createdByTag: string
  createdAt: string
  endedAt: string | null
  winnerIds: string[]
  entries: number
}

export interface CreateGiveawayInput {
  channelId: string
  prize: string
  description?: string | null
  winnersCount: number
  endsAt: string
  requiredRoleId?: string | null
  minLevel?: number | null
}

export interface AutoModPreview {
  matched: boolean
  matches: string[]
  reason: string
}
