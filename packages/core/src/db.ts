import { Database } from 'bun:sqlite'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import type {
  Activity,
  BotStatus,
  CustomCommand,
  DelegatedRole,
  EmbedMessage,
  GuildSettings,
  GuildSettingsPatch,
  ModAction,
  ModCase,
  ReactionRole,
  ReactionRoleGroup,
  Session,
  SessionGuild,
  Ticket,
  TicketPanel,
  TicketStatus,
  Transcript,
  Warning,
} from './types.ts'

export type Db = Database

const now = () => new Date().toISOString()

export const SETTING_DEFAULTS = {
  ticketPanelTitle: '¿Necesitás ayuda?',
  ticketPanelDescription:
    'Abrí un ticket y el equipo te responde lo antes posible.',
  ticketButtonLabel: 'Abrir ticket',
  ticketModalTitle: 'Abrir ticket',
  ticketSubjectLabel: 'Asunto',
  ticketDescriptionLabel: 'Contanos qué necesitás',
  ticketWelcomeTitle: 'Ticket abierto',
  ticketWelcomeDescription:
    'Un miembro del equipo te va a atender pronto. Mientras esperás, contanos todo lo que necesitemos saber.',
  ticketAccentColor: '#b7f36b',
  ticketMaxOpen: 1,
  ticketPrefix: 'ticket-',
  commandPrefix: '!',
  ticketDmTranscript: false,
  eventLogsEnabled: true,
  welcomeEnabled: false,
  welcomeChannelId: null,
  welcomeMessage: '¡Bienvenido/a a {server}, {user}!',
  welcomeImageUrl: null,
  welcomeColor: '#b7f36b',
  goodbyeEnabled: false,
  goodbyeChannelId: null,
  goodbyeMessage: 'Hasta luego, {username}.',
  goodbyeImageUrl: null,
  goodbyeColor: '#ff8585',
  autoRoleIds: [],
  levelsEnabled: false,
  levelsXpMin: 15,
  levelsXpMax: 25,
  levelsCooldownSeconds: 60,
  levelsAnnounceChannelId: null,
  levelsAnnounce: true,
} as const

const SCHEMA = `
CREATE TABLE IF NOT EXISTS guild_settings (
  guild_id TEXT PRIMARY KEY,
  log_channel_id TEXT,
  ticket_category_id TEXT,
  ticket_staff_role_id TEXT,
  ticket_staff_role_ids TEXT,
  ticket_transcript_channel_id TEXT,
  ticket_panel_title TEXT NOT NULL DEFAULT '¿Necesitás ayuda?',
  ticket_panel_description TEXT NOT NULL DEFAULT 'Abrí un ticket y el equipo te responde lo antes posible.',
  ticket_button_label TEXT NOT NULL DEFAULT 'Abrir ticket',
  ticket_modal_title TEXT NOT NULL DEFAULT 'Abrir ticket',
  ticket_subject_label TEXT NOT NULL DEFAULT 'Asunto',
  ticket_description_label TEXT NOT NULL DEFAULT 'Contanos qué necesitás',
  ticket_welcome_title TEXT NOT NULL DEFAULT 'Ticket abierto',
  ticket_welcome_description TEXT NOT NULL DEFAULT 'Un miembro del equipo te va a atender pronto. Mientras esperás, contanos todo lo que necesitemos saber.',
  ticket_accent_color TEXT NOT NULL DEFAULT '#b7f36b',
  ticket_max_open INTEGER NOT NULL DEFAULT 1,
  ticket_prefix TEXT NOT NULL DEFAULT 'ticket-',
  command_prefix TEXT NOT NULL DEFAULT '!',
  ticket_dm_transcript INTEGER NOT NULL DEFAULT 0,
  ticket_counter INTEGER NOT NULL DEFAULT 0,
  automod_enabled INTEGER NOT NULL DEFAULT 0,
  automod_alert_channel_id TEXT,
  event_logs_enabled INTEGER NOT NULL DEFAULT 1,
  welcome_enabled INTEGER NOT NULL DEFAULT 0,
  welcome_channel_id TEXT,
  welcome_message TEXT NOT NULL DEFAULT '¡Bienvenido/a a {server}, {user}!',
  welcome_image_url TEXT,
  welcome_color TEXT NOT NULL DEFAULT '#b7f36b',
  goodbye_enabled INTEGER NOT NULL DEFAULT 0,
  goodbye_channel_id TEXT,
  goodbye_message TEXT NOT NULL DEFAULT 'Hasta luego, {username}.',
  goodbye_image_url TEXT,
  goodbye_color TEXT NOT NULL DEFAULT '#ff8585',
  auto_role_ids TEXT NOT NULL DEFAULT '[]',
  levels_enabled INTEGER NOT NULL DEFAULT 0,
  levels_xp_min INTEGER NOT NULL DEFAULT 15,
  levels_xp_max INTEGER NOT NULL DEFAULT 25,
  levels_cooldown_seconds INTEGER NOT NULL DEFAULT 60,
  levels_announce_channel_id TEXT,
  levels_announce INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ticket_panels (
  id TEXT PRIMARY KEY,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  button_label TEXT NOT NULL,
  accent_color TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  number INTEGER NOT NULL,
  channel_id TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  user_tag TEXT NOT NULL,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  claimed_by TEXT,
  claimed_by_tag TEXT,
  welcome_message_id TEXT,
  created_at TEXT NOT NULL,
  closed_at TEXT,
  closed_by TEXT,
  closed_by_tag TEXT
);
CREATE INDEX IF NOT EXISTS tickets_guild_status ON tickets (guild_id, status);

CREATE TABLE IF NOT EXISTS transcripts (
  id TEXT PRIMARY KEY,
  ticket_id INTEGER NOT NULL,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  ticket_number INTEGER NOT NULL,
  subject TEXT NOT NULL,
  file_name TEXT NOT NULL,
  html TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS warnings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_tag TEXT NOT NULL,
  moderator_id TEXT NOT NULL,
  moderator_tag TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mod_cases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  action TEXT NOT NULL,
  user_id TEXT,
  user_tag TEXT,
  moderator_id TEXT NOT NULL,
  moderator_tag TEXT NOT NULL,
  reason TEXT,
  duration_seconds INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mod_cases_guild ON mod_cases (guild_id, created_at);

CREATE TABLE IF NOT EXISTS reaction_role_groups (
  guild_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  title TEXT,
  description TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (guild_id, message_id)
);

CREATE TABLE IF NOT EXISTS reaction_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  emoji TEXT NOT NULL,
  label TEXT,
  role_id TEXT NOT NULL,
  role_ids TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (guild_id, message_id, emoji)
);

CREATE TABLE IF NOT EXISTS delegated_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  granter_role_id TEXT NOT NULL,
  granted_role_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (guild_id, granter_role_id, granted_role_id)
);

CREATE TABLE IF NOT EXISTS custom_commands (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  name TEXT NOT NULL,
  response TEXT NOT NULL,
  embed_title TEXT,
  embed_description TEXT,
  embed_color TEXT,
  delete_trigger INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (guild_id, name)
);

CREATE TABLE IF NOT EXISTS embed_messages (
  id TEXT PRIMARY KEY,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  title TEXT,
  content TEXT,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  type TEXT NOT NULL,
  actor_id TEXT,
  actor_tag TEXT,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS activity_guild ON activity (guild_id, created_at);

CREATE TABLE IF NOT EXISTS bot_status (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_seen TEXT NOT NULL,
  username TEXT,
  guild_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  global_name TEXT,
  avatar TEXT,
  access_token TEXT NOT NULL,
  guilds TEXT NOT NULL,
  demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS demo_store (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  ticket_id INTEGER NOT NULL,
  message_index INTEGER NOT NULL,
  author_id TEXT NOT NULL,
  author_tag TEXT NOT NULL,
  author_avatar_url TEXT,
  bot INTEGER NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  attachments_json TEXT NOT NULL DEFAULT '[]',
  embeds_json TEXT NOT NULL DEFAULT '[]',
  UNIQUE (ticket_id, message_index)
);
CREATE INDEX IF NOT EXISTS ticket_messages_guild ON ticket_messages (guild_id, ticket_id);

CREATE TABLE IF NOT EXISTS transcript_markers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  transcript_id TEXT NOT NULL,
  message_index INTEGER NOT NULL DEFAULT 0,
  label TEXT NOT NULL,
  note TEXT,
  created_by_tag TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS transcript_markers_transcript ON transcript_markers (transcript_id);

CREATE TABLE IF NOT EXISTS transcript_references (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  transcript_id TEXT NOT NULL,
  target_ticket_number INTEGER NOT NULL,
  note TEXT,
  created_by_tag TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transcript_shares (
  token TEXT PRIMARY KEY,
  guild_id TEXT NOT NULL,
  transcript_id TEXT NOT NULL,
  created_by_tag TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  type TEXT NOT NULL,
  actor_id TEXT,
  actor_tag TEXT,
  target_id TEXT,
  target_tag TEXT,
  channel_id TEXT,
  summary TEXT NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS event_logs_guild ON event_logs (guild_id, created_at);

CREATE TABLE IF NOT EXISTS member_levels (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_tag TEXT NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 0,
  message_count INTEGER NOT NULL DEFAULT 0,
  last_xp_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (guild_id, user_id)
);

CREATE TABLE IF NOT EXISTS level_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  level INTEGER NOT NULL,
  role_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (guild_id, level, role_id)
);

CREATE TABLE IF NOT EXISTS scheduled_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  content TEXT NOT NULL,
  embed_title TEXT,
  embed_description TEXT,
  embed_color TEXT,
  send_at TEXT NOT NULL,
  created_by TEXT,
  created_by_tag TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  sent_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS scheduled_messages_due ON scheduled_messages (status, send_at);

CREATE TABLE IF NOT EXISTS polls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT,
  question TEXT NOT NULL,
  options TEXT NOT NULL,
  allow_multiple INTEGER NOT NULL DEFAULT 0,
  anonymous INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  created_by_tag TEXT,
  created_at TEXT NOT NULL,
  ends_at TEXT
);

CREATE TABLE IF NOT EXISTS poll_votes (
  poll_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  option_index INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (poll_id, user_id, option_index)
);

CREATE TABLE IF NOT EXISTS giveaways (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT,
  prize TEXT NOT NULL,
  description TEXT,
  winners_count INTEGER NOT NULL DEFAULT 1,
  ends_at TEXT NOT NULL,
  required_role_id TEXT,
  min_level INTEGER,
  status TEXT NOT NULL DEFAULT 'open',
  created_by_tag TEXT,
  created_at TEXT NOT NULL,
  ended_at TEXT,
  winner_ids TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS giveaway_entries (
  giveaway_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  user_tag TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (giveaway_id, user_id)
);
`

export function openDb(
  path = process.env.DATABASE_PATH ?? './data/hades.db',
): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new Database(path, { create: true })
  if (path !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;')
    db.exec('PRAGMA busy_timeout = 5000;')
  }
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec(SCHEMA)
  migrate(db)
  return db
}

function parseIdList(raw: string | null | undefined): string[] | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as unknown
    if (!Array.isArray(value)) return null
    return value.filter((item): item is string => typeof item === 'string')
  } catch {
    return null
  }
}

/** Migraciones simples para bases creadas con versiones anteriores. */
function migrate(db: Db): void {
  const hasColumn = (table: string, column: string): boolean => {
    const columns = db.query(`PRAGMA table_info(${table})`).all() as {
      name: string
    }[]
    return columns.some((item) => item.name === column)
  }
  if (!hasColumn('guild_settings', 'ticket_staff_role_ids')) {
    db.exec('ALTER TABLE guild_settings ADD COLUMN ticket_staff_role_ids TEXT')
  }
  if (!hasColumn('reaction_roles', 'role_ids')) {
    db.exec('ALTER TABLE reaction_roles ADD COLUMN role_ids TEXT')
  }
  const addSettingColumn = (column: string, definition: string): void => {
    if (!hasColumn('guild_settings', column)) {
      db.exec(`ALTER TABLE guild_settings ADD COLUMN ${column} ${definition}`)
    }
  }
  addSettingColumn('event_logs_enabled', 'INTEGER NOT NULL DEFAULT 1')
  addSettingColumn('welcome_enabled', 'INTEGER NOT NULL DEFAULT 0')
  addSettingColumn('welcome_channel_id', 'TEXT')
  addSettingColumn(
    'welcome_message',
    "TEXT NOT NULL DEFAULT '¡Bienvenido/a a {server}, {user}!'",
  )
  addSettingColumn('welcome_image_url', 'TEXT')
  addSettingColumn('welcome_color', "TEXT NOT NULL DEFAULT '#b7f36b'")
  addSettingColumn('goodbye_enabled', 'INTEGER NOT NULL DEFAULT 0')
  addSettingColumn('goodbye_channel_id', 'TEXT')
  addSettingColumn(
    'goodbye_message',
    "TEXT NOT NULL DEFAULT 'Hasta luego, {username}.'",
  )
  addSettingColumn('goodbye_image_url', 'TEXT')
  addSettingColumn('goodbye_color', "TEXT NOT NULL DEFAULT '#ff8585'")
  addSettingColumn('auto_role_ids', "TEXT NOT NULL DEFAULT '[]'")
  addSettingColumn('levels_enabled', 'INTEGER NOT NULL DEFAULT 0')
  addSettingColumn('levels_xp_min', 'INTEGER NOT NULL DEFAULT 15')
  addSettingColumn('levels_xp_max', 'INTEGER NOT NULL DEFAULT 25')
  addSettingColumn('levels_cooldown_seconds', 'INTEGER NOT NULL DEFAULT 60')
  addSettingColumn('levels_announce_channel_id', 'TEXT')
  addSettingColumn('levels_announce', 'INTEGER NOT NULL DEFAULT 1')
  const legacySettings = db
    .query(
      'SELECT guild_id, ticket_staff_role_id FROM guild_settings WHERE ticket_staff_role_ids IS NULL AND ticket_staff_role_id IS NOT NULL',
    )
    .all() as { guild_id: string; ticket_staff_role_id: string }[]
  for (const row of legacySettings) {
    db.query(
      'UPDATE guild_settings SET ticket_staff_role_ids = ? WHERE guild_id = ?',
    ).run(JSON.stringify([row.ticket_staff_role_id]), row.guild_id)
  }
  const legacyRoles = db
    .query(
      'SELECT id, role_id FROM reaction_roles WHERE role_ids IS NULL AND role_id IS NOT NULL',
    )
    .all() as { id: number; role_id: string }[]
  for (const row of legacyRoles) {
    db.query('UPDATE reaction_roles SET role_ids = ? WHERE id = ?').run(
      JSON.stringify([row.role_id]),
      row.id,
    )
  }
}

/* ---------------------------------- settings --------------------------------- */

interface SettingsRow {
  guild_id: string
  log_channel_id: string | null
  ticket_category_id: string | null
  ticket_staff_role_id: string | null
  ticket_staff_role_ids: string | null
  ticket_transcript_channel_id: string | null
  ticket_panel_title: string | null
  ticket_panel_description: string | null
  ticket_button_label: string | null
  ticket_modal_title: string | null
  ticket_subject_label: string | null
  ticket_description_label: string | null
  ticket_welcome_title: string | null
  ticket_welcome_description: string | null
  ticket_accent_color: string | null
  ticket_max_open: number | null
  ticket_prefix: string | null
  command_prefix: string | null
  ticket_dm_transcript: number | null
  ticket_counter: number | null
  automod_enabled: number | null
  automod_alert_channel_id: string | null
  event_logs_enabled: number | null
  welcome_enabled: number | null
  welcome_channel_id: string | null
  welcome_message: string | null
  welcome_image_url: string | null
  welcome_color: string | null
  goodbye_enabled: number | null
  goodbye_channel_id: string | null
  goodbye_message: string | null
  goodbye_image_url: string | null
  goodbye_color: string | null
  auto_role_ids: string | null
  levels_enabled: number | null
  levels_xp_min: number | null
  levels_xp_max: number | null
  levels_cooldown_seconds: number | null
  levels_announce_channel_id: string | null
  levels_announce: number | null
  updated_at: string
}

function mapSettings(row: SettingsRow): GuildSettings {
  return {
    guildId: row.guild_id,
    logChannelId: row.log_channel_id,
    ticketCategoryId: row.ticket_category_id,
    ticketStaffRoleIds:
      parseIdList(row.ticket_staff_role_ids) ??
      (row.ticket_staff_role_id ? [row.ticket_staff_role_id] : []),
    ticketTranscriptChannelId: row.ticket_transcript_channel_id,
    ticketPanelTitle:
      row.ticket_panel_title ?? SETTING_DEFAULTS.ticketPanelTitle,
    ticketPanelDescription:
      row.ticket_panel_description ?? SETTING_DEFAULTS.ticketPanelDescription,
    ticketButtonLabel:
      row.ticket_button_label ?? SETTING_DEFAULTS.ticketButtonLabel,
    ticketModalTitle:
      row.ticket_modal_title ?? SETTING_DEFAULTS.ticketModalTitle,
    ticketSubjectLabel:
      row.ticket_subject_label ?? SETTING_DEFAULTS.ticketSubjectLabel,
    ticketDescriptionLabel:
      row.ticket_description_label ?? SETTING_DEFAULTS.ticketDescriptionLabel,
    ticketWelcomeTitle:
      row.ticket_welcome_title ?? SETTING_DEFAULTS.ticketWelcomeTitle,
    ticketWelcomeDescription:
      row.ticket_welcome_description ??
      SETTING_DEFAULTS.ticketWelcomeDescription,
    ticketAccentColor:
      row.ticket_accent_color ?? SETTING_DEFAULTS.ticketAccentColor,
    ticketMaxOpen: row.ticket_max_open ?? SETTING_DEFAULTS.ticketMaxOpen,
    ticketPrefix: row.ticket_prefix ?? SETTING_DEFAULTS.ticketPrefix,
    commandPrefix: row.command_prefix ?? SETTING_DEFAULTS.commandPrefix,
    ticketDmTranscript: Boolean(row.ticket_dm_transcript),
    ticketCounter: row.ticket_counter ?? 0,
    automodEnabled: Boolean(row.automod_enabled),
    automodAlertChannelId: row.automod_alert_channel_id,
    eventLogsEnabled:
      row.event_logs_enabled === null
        ? SETTING_DEFAULTS.eventLogsEnabled
        : Boolean(row.event_logs_enabled),
    welcomeEnabled: Boolean(row.welcome_enabled),
    welcomeChannelId: row.welcome_channel_id,
    welcomeMessage: row.welcome_message ?? SETTING_DEFAULTS.welcomeMessage,
    welcomeImageUrl: row.welcome_image_url,
    welcomeColor: row.welcome_color ?? SETTING_DEFAULTS.welcomeColor,
    goodbyeEnabled: Boolean(row.goodbye_enabled),
    goodbyeChannelId: row.goodbye_channel_id,
    goodbyeMessage: row.goodbye_message ?? SETTING_DEFAULTS.goodbyeMessage,
    goodbyeImageUrl: row.goodbye_image_url,
    goodbyeColor: row.goodbye_color ?? SETTING_DEFAULTS.goodbyeColor,
    autoRoleIds: parseIdList(row.auto_role_ids) ?? [],
    levelsEnabled: Boolean(row.levels_enabled),
    levelsXpMin: row.levels_xp_min ?? SETTING_DEFAULTS.levelsXpMin,
    levelsXpMax: row.levels_xp_max ?? SETTING_DEFAULTS.levelsXpMax,
    levelsCooldownSeconds:
      row.levels_cooldown_seconds ?? SETTING_DEFAULTS.levelsCooldownSeconds,
    levelsAnnounceChannelId: row.levels_announce_channel_id,
    levelsAnnounce:
      row.levels_announce === null
        ? SETTING_DEFAULTS.levelsAnnounce
        : Boolean(row.levels_announce),
    updatedAt: row.updated_at,
  }
}

export function ensureSettings(db: Db, guildId: string): void {
  db.query(
    'INSERT OR IGNORE INTO guild_settings (guild_id, updated_at) VALUES (?, ?)',
  ).run(guildId, now())
}

export function getSettings(db: Db, guildId: string): GuildSettings {
  ensureSettings(db, guildId)
  const row = db
    .query('SELECT * FROM guild_settings WHERE guild_id = ?')
    .get(guildId) as SettingsRow
  return mapSettings(row)
}

const SETTING_COLUMNS: Record<keyof GuildSettingsPatch, string> = {
  logChannelId: 'log_channel_id',
  ticketCategoryId: 'ticket_category_id',
  ticketStaffRoleIds: 'ticket_staff_role_ids',
  ticketTranscriptChannelId: 'ticket_transcript_channel_id',
  ticketPanelTitle: 'ticket_panel_title',
  ticketPanelDescription: 'ticket_panel_description',
  ticketButtonLabel: 'ticket_button_label',
  ticketModalTitle: 'ticket_modal_title',
  ticketSubjectLabel: 'ticket_subject_label',
  ticketDescriptionLabel: 'ticket_description_label',
  ticketWelcomeTitle: 'ticket_welcome_title',
  ticketWelcomeDescription: 'ticket_welcome_description',
  ticketAccentColor: 'ticket_accent_color',
  ticketMaxOpen: 'ticket_max_open',
  ticketPrefix: 'ticket_prefix',
  commandPrefix: 'command_prefix',
  ticketDmTranscript: 'ticket_dm_transcript',
  automodEnabled: 'automod_enabled',
  automodAlertChannelId: 'automod_alert_channel_id',
  eventLogsEnabled: 'event_logs_enabled',
  welcomeEnabled: 'welcome_enabled',
  welcomeChannelId: 'welcome_channel_id',
  welcomeMessage: 'welcome_message',
  welcomeImageUrl: 'welcome_image_url',
  welcomeColor: 'welcome_color',
  goodbyeEnabled: 'goodbye_enabled',
  goodbyeChannelId: 'goodbye_channel_id',
  goodbyeMessage: 'goodbye_message',
  goodbyeImageUrl: 'goodbye_image_url',
  goodbyeColor: 'goodbye_color',
  autoRoleIds: 'auto_role_ids',
  levelsEnabled: 'levels_enabled',
  levelsXpMin: 'levels_xp_min',
  levelsXpMax: 'levels_xp_max',
  levelsCooldownSeconds: 'levels_cooldown_seconds',
  levelsAnnounceChannelId: 'levels_announce_channel_id',
  levelsAnnounce: 'levels_announce',
}

export function updateSettings(
  db: Db,
  guildId: string,
  patch: GuildSettingsPatch,
): GuildSettings {
  ensureSettings(db, guildId)
  const sets: string[] = []
  const values: (string | number | null)[] = []
  for (const [key, column] of Object.entries(SETTING_COLUMNS) as [
    keyof GuildSettingsPatch,
    string,
  ][]) {
    const value = patch[key]
    if (value === undefined) continue
    sets.push(`${column} = ?`)
    if (typeof value === 'boolean') values.push(value ? 1 : 0)
    else if (Array.isArray(value)) values.push(JSON.stringify(value))
    else values.push(value)
  }
  if (sets.length > 0) {
    sets.push('updated_at = ?')
    values.push(now(), guildId)
    db.query(
      `UPDATE guild_settings SET ${sets.join(', ')} WHERE guild_id = ?`,
    ).run(...values)
  }
  return getSettings(db, guildId)
}

/* -------------------------------- ticket panels ------------------------------- */

interface PanelRow {
  id: string
  guild_id: string
  channel_id: string
  message_id: string
  title: string
  description: string
  button_label: string
  accent_color: string
  created_at: string
}

const mapPanel = (row: PanelRow): TicketPanel => ({
  id: row.id,
  guildId: row.guild_id,
  channelId: row.channel_id,
  messageId: row.message_id,
  title: row.title,
  description: row.description,
  buttonLabel: row.button_label,
  accentColor: row.accent_color,
  createdAt: row.created_at,
})

export function createTicketPanel(
  db: Db,
  input: Omit<TicketPanel, 'id' | 'createdAt'>,
): TicketPanel {
  const panel: TicketPanel = { ...input, id: randomUUID(), createdAt: now() }
  db.query(
    `INSERT INTO ticket_panels (id, guild_id, channel_id, message_id, title, description, button_label, accent_color, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    panel.id,
    panel.guildId,
    panel.channelId,
    panel.messageId,
    panel.title,
    panel.description,
    panel.buttonLabel,
    panel.accentColor,
    panel.createdAt,
  )
  return panel
}

export function listTicketPanels(db: Db, guildId: string): TicketPanel[] {
  const rows = db
    .query(
      'SELECT * FROM ticket_panels WHERE guild_id = ? ORDER BY created_at DESC',
    )
    .all(guildId) as PanelRow[]
  return rows.map(mapPanel)
}

export function deleteTicketPanel(
  db: Db,
  guildId: string,
  id: string,
): TicketPanel | null {
  const row = db
    .query('SELECT * FROM ticket_panels WHERE guild_id = ? AND id = ?')
    .get(guildId, id) as PanelRow | null
  if (!row) return null
  db.query('DELETE FROM ticket_panels WHERE id = ?').run(id)
  return mapPanel(row)
}

/* ----------------------------------- tickets ---------------------------------- */

interface TicketRow {
  id: number
  guild_id: string
  number: number
  channel_id: string
  user_id: string
  user_tag: string
  subject: string
  description: string
  status: TicketStatus
  claimed_by: string | null
  claimed_by_tag: string | null
  welcome_message_id: string | null
  created_at: string
  closed_at: string | null
  closed_by: string | null
  closed_by_tag: string | null
}

const mapTicket = (row: TicketRow): Ticket => ({
  id: row.id,
  guildId: row.guild_id,
  number: row.number,
  channelId: row.channel_id,
  userId: row.user_id,
  userTag: row.user_tag,
  subject: row.subject,
  description: row.description,
  status: row.status,
  claimedBy: row.claimed_by,
  claimedByTag: row.claimed_by_tag,
  welcomeMessageId: row.welcome_message_id,
  createdAt: row.created_at,
  closedAt: row.closed_at,
  closedBy: row.closed_by,
  closedByTag: row.closed_by_tag,
})

export function createTicket(
  db: Db,
  input: {
    guildId: string
    channelId: string
    userId: string
    userTag: string
    subject: string
    description: string
    welcomeMessageId?: string | null
  },
): Ticket {
  ensureSettings(db, input.guildId)
  db.exec('BEGIN IMMEDIATE')
  try {
    const counterRow = db
      .query('SELECT ticket_counter FROM guild_settings WHERE guild_id = ?')
      .get(input.guildId) as { ticket_counter: number }
    const number = counterRow.ticket_counter + 1
    db.query(
      'UPDATE guild_settings SET ticket_counter = ?, updated_at = ? WHERE guild_id = ?',
    ).run(number, now(), input.guildId)
    const result = db
      .query(
        `INSERT INTO tickets (guild_id, number, channel_id, user_id, user_tag, subject, description, welcome_message_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.guildId,
        number,
        input.channelId,
        input.userId,
        input.userTag,
        input.subject,
        input.description,
        input.welcomeMessageId ?? null,
        now(),
      )
    db.exec('COMMIT')
    const ticket = getTicketById(db, Number(result.lastInsertRowid))
    if (!ticket) throw new Error('No se pudo crear el ticket')
    return ticket
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function getTicketById(db: Db, id: number): Ticket | null {
  const row = db
    .query('SELECT * FROM tickets WHERE id = ?')
    .get(id) as TicketRow | null
  return row ? mapTicket(row) : null
}

export function getTicketByChannel(db: Db, channelId: string): Ticket | null {
  const row = db
    .query('SELECT * FROM tickets WHERE channel_id = ?')
    .get(channelId) as TicketRow | null
  return row ? mapTicket(row) : null
}

export function listTickets(
  db: Db,
  guildId: string,
  filter: 'active' | 'all' | TicketStatus = 'all',
  limit = 100,
): Ticket[] {
  let rows: TicketRow[]
  if (filter === 'active') {
    rows = db
      .query(
        "SELECT * FROM tickets WHERE guild_id = ? AND status != 'closed' ORDER BY created_at DESC LIMIT ?",
      )
      .all(guildId, limit) as TicketRow[]
  } else if (filter === 'all') {
    rows = db
      .query(
        'SELECT * FROM tickets WHERE guild_id = ? ORDER BY created_at DESC LIMIT ?',
      )
      .all(guildId, limit) as TicketRow[]
  } else {
    rows = db
      .query(
        'SELECT * FROM tickets WHERE guild_id = ? AND status = ? ORDER BY created_at DESC LIMIT ?',
      )
      .all(guildId, filter, limit) as TicketRow[]
  }
  return rows.map(mapTicket)
}

export function countActiveTicketsForUser(
  db: Db,
  guildId: string,
  userId: string,
): number {
  const row = db
    .query(
      "SELECT COUNT(*) AS count FROM tickets WHERE guild_id = ? AND user_id = ? AND status != 'closed'",
    )
    .get(guildId, userId) as { count: number }
  return row.count
}

export function setTicketWelcomeMessage(
  db: Db,
  ticketId: number,
  messageId: string,
): void {
  db.query('UPDATE tickets SET welcome_message_id = ? WHERE id = ?').run(
    messageId,
    ticketId,
  )
}

export function claimTicket(
  db: Db,
  ticketId: number,
  claimedBy: string,
  claimedByTag: string,
): Ticket | null {
  db.query(
    "UPDATE tickets SET claimed_by = ?, claimed_by_tag = ?, status = 'claimed' WHERE id = ? AND status != 'closed'",
  ).run(claimedBy, claimedByTag, ticketId)
  return getTicketById(db, ticketId)
}

export function closeTicket(
  db: Db,
  ticketId: number,
  closedBy: string | null,
  closedByTag: string | null,
  closedAt = now(),
): Ticket | null {
  db.query(
    "UPDATE tickets SET status = 'closed', closed_at = ?, closed_by = ?, closed_by_tag = ? WHERE id = ? AND status != 'closed'",
  ).run(closedAt, closedBy, closedByTag, ticketId)
  return getTicketById(db, ticketId)
}

/* --------------------------------- transcripts -------------------------------- */

interface TranscriptRow {
  id: string
  ticket_id: number
  guild_id: string
  channel_id: string
  ticket_number: number
  subject: string
  file_name: string
  html: string
  created_at: string
}

const mapTranscript = (row: TranscriptRow): Transcript => ({
  id: row.id,
  ticketId: row.ticket_id,
  guildId: row.guild_id,
  channelId: row.channel_id,
  ticketNumber: row.ticket_number,
  subject: row.subject,
  fileName: row.file_name,
  html: row.html,
  createdAt: row.created_at,
})

export function createTranscript(
  db: Db,
  input: Omit<Transcript, 'id' | 'createdAt'>,
): Transcript {
  const transcript: Transcript = {
    ...input,
    id: randomUUID(),
    createdAt: now(),
  }
  db.query(
    `INSERT INTO transcripts (id, ticket_id, guild_id, channel_id, ticket_number, subject, file_name, html, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    transcript.id,
    transcript.ticketId,
    transcript.guildId,
    transcript.channelId,
    transcript.ticketNumber,
    transcript.subject,
    transcript.fileName,
    transcript.html,
    transcript.createdAt,
  )
  return transcript
}

export function listTranscripts(
  db: Db,
  guildId: string,
  limit = 50,
): Omit<Transcript, 'html'>[] {
  const rows = db
    .query(
      'SELECT id, ticket_id, guild_id, channel_id, ticket_number, subject, file_name, created_at FROM transcripts WHERE guild_id = ? ORDER BY created_at DESC LIMIT ?',
    )
    .all(guildId, limit) as Omit<TranscriptRow, 'html'>[]
  return rows.map((row) => ({
    id: row.id,
    ticketId: row.ticket_id,
    guildId: row.guild_id,
    channelId: row.channel_id,
    ticketNumber: row.ticket_number,
    subject: row.subject,
    fileName: row.file_name,
    createdAt: row.created_at,
  }))
}

export function getTranscript(
  db: Db,
  guildId: string,
  id: string,
): Transcript | null {
  const row = db
    .query('SELECT * FROM transcripts WHERE guild_id = ? AND id = ?')
    .get(guildId, id) as TranscriptRow | null
  return row ? mapTranscript(row) : null
}

export function getTranscriptById(db: Db, id: string): Transcript | null {
  const row = db
    .query('SELECT * FROM transcripts WHERE id = ?')
    .get(id) as TranscriptRow | null
  return row ? mapTranscript(row) : null
}

/* ----------------------------- warnings & mod cases --------------------------- */

interface WarningRow {
  id: number
  guild_id: string
  user_id: string
  user_tag: string
  moderator_id: string
  moderator_tag: string
  reason: string
  created_at: string
}

export function addWarning(
  db: Db,
  input: Omit<Warning, 'id' | 'createdAt'>,
): Warning {
  const result = db
    .query(
      `INSERT INTO warnings (guild_id, user_id, user_tag, moderator_id, moderator_tag, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.guildId,
      input.userId,
      input.userTag,
      input.moderatorId,
      input.moderatorTag,
      input.reason,
      now(),
    )
  const row = db
    .query('SELECT * FROM warnings WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as WarningRow
  return {
    id: row.id,
    guildId: row.guild_id,
    userId: row.user_id,
    userTag: row.user_tag,
    moderatorId: row.moderator_id,
    moderatorTag: row.moderator_tag,
    reason: row.reason,
    createdAt: row.created_at,
  }
}

export function listWarnings(
  db: Db,
  guildId: string,
  userId?: string | null,
  limit = 100,
): Warning[] {
  const rows = userId
    ? (db
        .query(
          'SELECT * FROM warnings WHERE guild_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT ?',
        )
        .all(guildId, userId, limit) as WarningRow[])
    : (db
        .query(
          'SELECT * FROM warnings WHERE guild_id = ? ORDER BY created_at DESC LIMIT ?',
        )
        .all(guildId, limit) as WarningRow[])
  return rows.map((row) => ({
    id: row.id,
    guildId: row.guild_id,
    userId: row.user_id,
    userTag: row.user_tag,
    moderatorId: row.moderator_id,
    moderatorTag: row.moderator_tag,
    reason: row.reason,
    createdAt: row.created_at,
  }))
}

export function getWarning(
  db: Db,
  guildId: string,
  id: number,
): Warning | null {
  const row = db
    .query('SELECT * FROM warnings WHERE guild_id = ? AND id = ?')
    .get(guildId, id) as WarningRow | null
  if (!row) return null
  return {
    id: row.id,
    guildId: row.guild_id,
    userId: row.user_id,
    userTag: row.user_tag,
    moderatorId: row.moderator_id,
    moderatorTag: row.moderator_tag,
    reason: row.reason,
    createdAt: row.created_at,
  }
}

export function deleteWarning(db: Db, guildId: string, id: number): boolean {
  const result = db
    .query('DELETE FROM warnings WHERE guild_id = ? AND id = ?')
    .run(guildId, id)
  return result.changes > 0
}

export function deleteWarningsForUser(
  db: Db,
  guildId: string,
  userId: string,
): number {
  const result = db
    .query('DELETE FROM warnings WHERE guild_id = ? AND user_id = ?')
    .run(guildId, userId)
  return Number(result.changes)
}

export function addModCase(
  db: Db,
  input: {
    guildId: string
    action: ModAction
    userId?: string | null
    userTag?: string | null
    moderatorId: string
    moderatorTag: string
    reason?: string | null
    durationSeconds?: number | null
  },
): ModCase {
  const result = db
    .query(
      `INSERT INTO mod_cases (guild_id, action, user_id, user_tag, moderator_id, moderator_tag, reason, duration_seconds, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.guildId,
      input.action,
      input.userId ?? null,
      input.userTag ?? null,
      input.moderatorId,
      input.moderatorTag,
      input.reason ?? null,
      input.durationSeconds ?? null,
      now(),
    )
  return getModCase(db, Number(result.lastInsertRowid)) as ModCase
}

export function getModCase(db: Db, id: number): ModCase | null {
  const row = db
    .query('SELECT * FROM mod_cases WHERE id = ?')
    .get(id) as Record<string, unknown> | null
  if (!row) return null
  return {
    id: row.id as number,
    guildId: row.guild_id as string,
    action: row.action as ModAction,
    userId: (row.user_id as string | null) ?? null,
    userTag: (row.user_tag as string | null) ?? null,
    moderatorId: row.moderator_id as string,
    moderatorTag: row.moderator_tag as string,
    reason: (row.reason as string | null) ?? null,
    durationSeconds: (row.duration_seconds as number | null) ?? null,
    createdAt: row.created_at as string,
  }
}

export function listModCases(db: Db, guildId: string, limit = 100): ModCase[] {
  const rows = db
    .query(
      'SELECT * FROM mod_cases WHERE guild_id = ? ORDER BY created_at DESC LIMIT ?',
    )
    .all(guildId, limit) as Record<string, unknown>[]
  return rows.map((row) => ({
    id: row.id as number,
    guildId: row.guild_id as string,
    action: row.action as ModAction,
    userId: (row.user_id as string | null) ?? null,
    userTag: (row.user_tag as string | null) ?? null,
    moderatorId: row.moderator_id as string,
    moderatorTag: row.moderator_tag as string,
    reason: (row.reason as string | null) ?? null,
    durationSeconds: (row.duration_seconds as number | null) ?? null,
    createdAt: row.created_at as string,
  }))
}

/* ------------------------------- reaction roles ------------------------------- */

interface ReactionRoleRow {
  id: number
  guild_id: string
  channel_id: string
  message_id: string
  emoji: string
  label: string | null
  role_id: string
  role_ids: string | null
  created_at: string
}

const mapReactionRole = (row: ReactionRoleRow): ReactionRole => ({
  id: row.id,
  guildId: row.guild_id,
  channelId: row.channel_id,
  messageId: row.message_id,
  emoji: row.emoji,
  label: row.label,
  roleIds: parseIdList(row.role_ids) ?? (row.role_id ? [row.role_id] : []),
  createdAt: row.created_at,
})

export function addReactionRole(
  db: Db,
  input: Omit<ReactionRole, 'id' | 'createdAt'>,
): ReactionRole {
  const result = db
    .query(
      `INSERT INTO reaction_roles (guild_id, channel_id, message_id, emoji, label, role_id, role_ids, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.guildId,
      input.channelId,
      input.messageId,
      input.emoji,
      input.label,
      input.roleIds[0] ?? '',
      JSON.stringify(input.roleIds),
      now(),
    )
  const row = db
    .query('SELECT * FROM reaction_roles WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as ReactionRoleRow
  return mapReactionRole(row)
}

export function listReactionRoles(db: Db, guildId: string): ReactionRole[] {
  const rows = db
    .query(
      'SELECT * FROM reaction_roles WHERE guild_id = ? ORDER BY created_at DESC, id ASC',
    )
    .all(guildId) as ReactionRoleRow[]
  return rows.map(mapReactionRole)
}

export function getReactionRole(
  db: Db,
  guildId: string,
  messageId: string,
  emoji: string,
): ReactionRole | null {
  const row = db
    .query(
      'SELECT * FROM reaction_roles WHERE guild_id = ? AND message_id = ? AND emoji = ?',
    )
    .get(guildId, messageId, emoji) as ReactionRoleRow | null
  return row ? mapReactionRole(row) : null
}

export function createReactionRoleGroup(
  db: Db,
  input: {
    guildId: string
    channelId: string
    messageId: string
    title: string | null
    description: string | null
  },
): void {
  db.query(
    `INSERT INTO reaction_role_groups (guild_id, message_id, channel_id, title, description, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(guild_id, message_id) DO UPDATE SET channel_id = excluded.channel_id, title = excluded.title, description = excluded.description`,
  ).run(
    input.guildId,
    input.messageId,
    input.channelId,
    input.title,
    input.description,
    now(),
  )
}

export function listReactionRoleGroups(
  db: Db,
  guildId: string,
): ReactionRoleGroup[] {
  const groups = db
    .query(
      'SELECT * FROM reaction_role_groups WHERE guild_id = ? ORDER BY created_at DESC',
    )
    .all(guildId) as {
    guild_id: string
    message_id: string
    channel_id: string
    title: string | null
    description: string | null
    created_at: string
  }[]
  const entries = listReactionRoles(db, guildId)
  return groups.map((group) => ({
    guildId: group.guild_id,
    channelId: group.channel_id,
    messageId: group.message_id,
    title: group.title,
    description: group.description,
    createdAt: group.created_at,
    entries: entries.filter((entry) => entry.messageId === group.message_id),
  }))
}

export function deleteReactionRoleGroup(
  db: Db,
  guildId: string,
  messageId: string,
): ReactionRole[] {
  const rows = listReactionRoles(db, guildId).filter(
    (entry) => entry.messageId === messageId,
  )
  db.query(
    'DELETE FROM reaction_roles WHERE guild_id = ? AND message_id = ?',
  ).run(guildId, messageId)
  db.query(
    'DELETE FROM reaction_role_groups WHERE guild_id = ? AND message_id = ?',
  ).run(guildId, messageId)
  return rows
}

/* ------------------------------ delegated roles ------------------------------- */

interface DelegatedRoleRow {
  id: number
  guild_id: string
  granter_role_id: string
  granted_role_id: string
  created_at: string
}

function mapDelegatedRole(row: DelegatedRoleRow): DelegatedRole {
  return {
    id: row.id,
    guildId: row.guild_id,
    granterRoleId: row.granter_role_id,
    grantedRoleId: row.granted_role_id,
    createdAt: row.created_at,
  }
}

export function listDelegatedRoles(db: Db, guildId: string): DelegatedRole[] {
  const rows = db
    .query(
      'SELECT * FROM delegated_roles WHERE guild_id = ? ORDER BY created_at ASC, id ASC',
    )
    .all(guildId) as DelegatedRoleRow[]
  return rows.map(mapDelegatedRole)
}

export function createDelegatedRole(
  db: Db,
  input: {
    guildId: string
    granterRoleId: string
    grantedRoleId: string
  },
): DelegatedRole {
  const result = db
    .query(
      `INSERT INTO delegated_roles (guild_id, granter_role_id, granted_role_id, created_at)
       VALUES (?, ?, ?, ?)`,
    )
    .run(input.guildId, input.granterRoleId, input.grantedRoleId, now())
  const row = db
    .query('SELECT * FROM delegated_roles WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as DelegatedRoleRow
  return mapDelegatedRole(row)
}

export function deleteDelegatedRole(
  db: Db,
  guildId: string,
  id: number,
): boolean {
  const result = db
    .query('DELETE FROM delegated_roles WHERE id = ? AND guild_id = ?')
    .run(id, guildId)
  return result.changes > 0
}

/** Reglas de roles delegados que aplican a un miembro con los roles dados. */
export function listDelegatedRolesForGranterRoles(
  db: Db,
  guildId: string,
  roleIds: string[],
): DelegatedRole[] {
  if (roleIds.length === 0) return []
  const placeholders = roleIds.map(() => '?').join(', ')
  const rows = db
    .query(
      `SELECT * FROM delegated_roles WHERE guild_id = ? AND granter_role_id IN (${placeholders}) ORDER BY id ASC`,
    )
    .all(guildId, ...roleIds) as DelegatedRoleRow[]
  return rows.map(mapDelegatedRole)
}

/* ------------------------------ custom commands ------------------------------- */

interface CustomCommandRow {
  id: number
  guild_id: string
  name: string
  response: string
  embed_title: string | null
  embed_description: string | null
  embed_color: string | null
  delete_trigger: number
  enabled: number
  created_at: string
  updated_at: string
}

const mapCustomCommand = (row: CustomCommandRow): CustomCommand => ({
  id: row.id,
  guildId: row.guild_id,
  name: row.name,
  response: row.response,
  embedTitle: row.embed_title,
  embedDescription: row.embed_description,
  embedColor: row.embed_color,
  deleteTrigger: Boolean(row.delete_trigger),
  enabled: Boolean(row.enabled),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

export function listCustomCommands(db: Db, guildId: string): CustomCommand[] {
  const rows = db
    .query('SELECT * FROM custom_commands WHERE guild_id = ? ORDER BY name ASC')
    .all(guildId) as CustomCommandRow[]
  return rows.map(mapCustomCommand)
}

export function getCustomCommand(
  db: Db,
  guildId: string,
  name: string,
): CustomCommand | null {
  const row = db
    .query('SELECT * FROM custom_commands WHERE guild_id = ? AND name = ?')
    .get(guildId, name) as CustomCommandRow | null
  return row ? mapCustomCommand(row) : null
}

export function getCustomCommandById(
  db: Db,
  guildId: string,
  id: number,
): CustomCommand | null {
  const row = db
    .query('SELECT * FROM custom_commands WHERE guild_id = ? AND id = ?')
    .get(guildId, id) as CustomCommandRow | null
  return row ? mapCustomCommand(row) : null
}

function cleanText(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

export function createCustomCommand(
  db: Db,
  input: Omit<CustomCommand, 'id' | 'createdAt' | 'updatedAt'>,
): CustomCommand {
  const timestamp = now()
  const result = db
    .query(
      `INSERT INTO custom_commands (guild_id, name, response, embed_title, embed_description, embed_color, delete_trigger, enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.guildId,
      input.name,
      input.response,
      cleanText(input.embedTitle),
      cleanText(input.embedDescription),
      cleanText(input.embedColor),
      input.deleteTrigger ? 1 : 0,
      input.enabled ? 1 : 0,
      timestamp,
      timestamp,
    )
  return getCustomCommandById(
    db,
    input.guildId,
    Number(result.lastInsertRowid),
  ) as CustomCommand
}

export function updateCustomCommand(
  db: Db,
  guildId: string,
  id: number,
  patch: Partial<
    Omit<CustomCommand, 'id' | 'guildId' | 'createdAt' | 'updatedAt'>
  >,
): CustomCommand | null {
  const current = getCustomCommandById(db, guildId, id)
  if (!current) return null
  const next = { ...current, ...patch, updatedAt: now() }
  db.query(
    `UPDATE custom_commands
     SET name = ?, response = ?, embed_title = ?, embed_description = ?, embed_color = ?, delete_trigger = ?, enabled = ?, updated_at = ?
     WHERE guild_id = ? AND id = ?`,
  ).run(
    next.name,
    next.response,
    cleanText(next.embedTitle),
    cleanText(next.embedDescription),
    cleanText(next.embedColor),
    next.deleteTrigger ? 1 : 0,
    next.enabled ? 1 : 0,
    next.updatedAt,
    guildId,
    id,
  )
  return getCustomCommandById(db, guildId, id)
}

export function deleteCustomCommand(
  db: Db,
  guildId: string,
  id: number,
): boolean {
  const result = db
    .query('DELETE FROM custom_commands WHERE guild_id = ? AND id = ?')
    .run(guildId, id)
  return result.changes > 0
}

/* -------------------------------- embed messages ------------------------------ */

interface EmbedRow {
  id: string
  guild_id: string
  channel_id: string
  message_id: string
  title: string | null
  content: string | null
  payload: string
  created_at: string
}

const mapEmbed = (row: EmbedRow): EmbedMessage => ({
  id: row.id,
  guildId: row.guild_id,
  channelId: row.channel_id,
  messageId: row.message_id,
  title: row.title,
  content: row.content,
  payload: row.payload,
  createdAt: row.created_at,
})

export function createEmbedMessage(
  db: Db,
  input: Omit<EmbedMessage, 'id' | 'createdAt'>,
): EmbedMessage {
  const embed: EmbedMessage = { ...input, id: randomUUID(), createdAt: now() }
  db.query(
    `INSERT INTO embed_messages (id, guild_id, channel_id, message_id, title, content, payload, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    embed.id,
    embed.guildId,
    embed.channelId,
    embed.messageId,
    embed.title,
    embed.content,
    embed.payload,
    embed.createdAt,
  )
  return embed
}

export function listEmbedMessages(
  db: Db,
  guildId: string,
  limit = 30,
): EmbedMessage[] {
  const rows = db
    .query(
      'SELECT * FROM embed_messages WHERE guild_id = ? ORDER BY created_at DESC LIMIT ?',
    )
    .all(guildId, limit) as EmbedRow[]
  return rows.map(mapEmbed)
}

export function deleteEmbedMessage(
  db: Db,
  guildId: string,
  id: string,
): EmbedMessage | null {
  const row = db
    .query('SELECT * FROM embed_messages WHERE guild_id = ? AND id = ?')
    .get(guildId, id) as EmbedRow | null
  if (!row) return null
  db.query('DELETE FROM embed_messages WHERE id = ?').run(id)
  return mapEmbed(row)
}

/* ---------------------------------- activity ---------------------------------- */

export function addActivity(
  db: Db,
  input: {
    guildId: string
    type: string
    actorId?: string | null
    actorTag?: string | null
    summary: string
  },
): void {
  db.query(
    'INSERT INTO activity (guild_id, type, actor_id, actor_tag, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(
    input.guildId,
    input.type,
    input.actorId ?? null,
    input.actorTag ?? null,
    input.summary,
    now(),
  )
}

export function listActivity(db: Db, guildId: string, limit = 30): Activity[] {
  const rows = db
    .query(
      'SELECT * FROM activity WHERE guild_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
    )
    .all(guildId, limit) as Record<string, unknown>[]
  return rows.map((row) => ({
    id: row.id as number,
    guildId: row.guild_id as string,
    type: row.type as string,
    actorId: (row.actor_id as string | null) ?? null,
    actorTag: (row.actor_tag as string | null) ?? null,
    summary: row.summary as string,
    createdAt: row.created_at as string,
  }))
}

/* ---------------------------------- bot status -------------------------------- */

export function setBotStatus(
  db: Db,
  username: string,
  guildCount: number,
): void {
  db.query(
    `INSERT INTO bot_status (id, last_seen, username, guild_count) VALUES (1, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET last_seen = excluded.last_seen, username = excluded.username, guild_count = excluded.guild_count`,
  ).run(now(), username, guildCount)
}

export function getBotStatus(db: Db): BotStatus {
  const row = db.query('SELECT * FROM bot_status WHERE id = 1').get() as {
    last_seen: string
    username: string | null
    guild_count: number
  } | null
  if (!row)
    return { lastSeen: '', username: null, guildCount: 0, online: false }
  const online = Date.now() - new Date(row.last_seen).getTime() < 90_000
  return {
    lastSeen: row.last_seen,
    username: row.username,
    guildCount: row.guild_count,
    online,
  }
}

/* ----------------------------------- stats ------------------------------------ */

function countQuery(
  db: Db,
  sql: string,
  ...params: (string | number)[]
): number {
  const row = db.query(sql).get(...params) as { count: number } | null
  return row?.count ?? 0
}

export function getGuildCounters(
  db: Db,
  guildId: string,
  sinceIso: string,
): {
  ticketsCreated: number
  ticketsClosed: number
  modActions: number
  automodCaught: number
  warnings: number
} {
  return {
    ticketsCreated: countQuery(
      db,
      'SELECT COUNT(*) AS count FROM tickets WHERE guild_id = ? AND created_at >= ?',
      guildId,
      sinceIso,
    ),
    ticketsClosed: countQuery(
      db,
      'SELECT COUNT(*) AS count FROM tickets WHERE guild_id = ? AND closed_at IS NOT NULL AND closed_at >= ?',
      guildId,
      sinceIso,
    ),
    modActions: countQuery(
      db,
      'SELECT COUNT(*) AS count FROM mod_cases WHERE guild_id = ? AND created_at >= ?',
      guildId,
      sinceIso,
    ),
    automodCaught: countQuery(
      db,
      "SELECT COUNT(*) AS count FROM activity WHERE guild_id = ? AND type = 'automod_caught' AND created_at >= ?",
      guildId,
      sinceIso,
    ),
    warnings: countQuery(
      db,
      'SELECT COUNT(*) AS count FROM warnings WHERE guild_id = ? AND created_at >= ?',
      guildId,
      sinceIso,
    ),
  }
}

export function getTicketSeries(
  db: Db,
  guildId: string,
  days: number,
  endDate = new Date(),
): { date: string; created: number; closed: number }[] {
  const series: { date: string; created: number; closed: number }[] = []
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(
      Date.UTC(
        endDate.getUTCFullYear(),
        endDate.getUTCMonth(),
        endDate.getUTCDate() - offset,
      ),
    )
    const date = day.toISOString().slice(0, 10)
    series.push({
      date,
      created: countQuery(
        db,
        'SELECT COUNT(*) AS count FROM tickets WHERE guild_id = ? AND substr(created_at, 1, 10) = ?',
        guildId,
        date,
      ),
      closed: countQuery(
        db,
        'SELECT COUNT(*) AS count FROM tickets WHERE guild_id = ? AND closed_at IS NOT NULL AND substr(closed_at, 1, 10) = ?',
        guildId,
        date,
      ),
    })
  }
  return series
}

/* ---------------------------------- sessions ---------------------------------- */

interface SessionRow {
  id: string
  user_id: string
  username: string
  global_name: string | null
  avatar: string | null
  access_token: string
  guilds: string
  demo: number
  created_at: string
  expires_at: string
}

export function createSession(
  db: Db,
  input: {
    userId: string
    username: string
    globalName?: string | null
    avatar?: string | null
    accessToken?: string
    guilds: SessionGuild[]
    demo?: boolean
    ttlMs?: number
  },
): Session {
  const id = randomBytes(32).toString('hex')
  const created = new Date()
  const expires = new Date(
    created.getTime() + (input.ttlMs ?? 7 * 24 * 60 * 60 * 1000),
  )
  db.query(
    `INSERT INTO sessions (id, user_id, username, global_name, avatar, access_token, guilds, demo, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.userId,
    input.username,
    input.globalName ?? null,
    input.avatar ?? null,
    input.accessToken ?? '',
    JSON.stringify(input.guilds),
    input.demo ? 1 : 0,
    created.toISOString(),
    expires.toISOString(),
  )
  return getSession(db, id) as Session
}

export function getSession(db: Db, id: string): Session | null {
  if (!/^[a-f0-9]{64}$/.test(id)) return null
  const row = db
    .query('SELECT * FROM sessions WHERE id = ?')
    .get(id) as SessionRow | null
  if (!row) return null
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.query('DELETE FROM sessions WHERE id = ?').run(id)
    return null
  }
  let guilds: SessionGuild[] = []
  try {
    guilds = JSON.parse(row.guilds) as SessionGuild[]
  } catch {
    guilds = []
  }
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    globalName: row.global_name,
    avatar: row.avatar,
    accessToken: row.access_token,
    guilds,
    demo: Boolean(row.demo),
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  }
}

export function deleteSession(db: Db, id: string): void {
  db.query('DELETE FROM sessions WHERE id = ?').run(id)
}

/* --------------------------------- oauth state -------------------------------- */

export function createOAuthState(
  db: Db,
  state: string,
  ttlMs = 10 * 60 * 1000,
): void {
  db.query('DELETE FROM oauth_states WHERE expires_at < ?').run(now())
  db.query('INSERT INTO oauth_states (state, expires_at) VALUES (?, ?)').run(
    state,
    new Date(Date.now() + ttlMs).toISOString(),
  )
}

export function consumeOAuthState(db: Db, state: string): boolean {
  const row = db
    .query('SELECT expires_at FROM oauth_states WHERE state = ?')
    .get(state) as { expires_at: string } | null
  if (!row) return false
  db.query('DELETE FROM oauth_states WHERE state = ?').run(state)
  return new Date(row.expires_at).getTime() > Date.now()
}

/* --------------------------------- demo store --------------------------------- */

export function getDemoStore<T>(db: Db, key: string, fallback: T): T {
  const row = db
    .query('SELECT value FROM demo_store WHERE key = ?')
    .get(key) as {
    value: string
  } | null
  if (!row) return fallback
  try {
    return JSON.parse(row.value) as T
  } catch {
    return fallback
  }
}

export function setDemoStore(db: Db, key: string, value: unknown): void {
  db.query(
    'INSERT INTO demo_store (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, JSON.stringify(value))
}
