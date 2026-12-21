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
