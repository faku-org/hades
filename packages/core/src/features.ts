import { randomBytes } from 'node:crypto'
import { getTicketById, type Db } from './db.ts'
import type {
  EventLog,
  Giveaway,
  LevelRole,
  MemberLevel,
  Poll,
  PollOptionResult,
  ScheduledMessage,
  ScheduledStatus,
  Ticket,
  TicketSearchResult,
  TicketSummary,
  TranscriptMarker,
  TranscriptMessage,
  TranscriptReference,
  TranscriptShare,
  XpResult,
} from './types.ts'

const now = () => new Date().toISOString()

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/* ------------------------------ ticket messages ------------------------------ */

export function saveTicketMessages(
  db: Db,
  guildId: string,
  ticketId: number,
  messages: TranscriptMessage[],
): void {
  db.query('DELETE FROM ticket_messages WHERE ticket_id = ?').run(ticketId)
  db.exec('BEGIN IMMEDIATE')
  try {
    const insert = db.query(
      `INSERT INTO ticket_messages
        (guild_id, ticket_id, message_index, author_id, author_tag, author_avatar_url, bot, content, timestamp, attachments_json, embeds_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    messages.forEach((message, index) => {
      insert.run(
        guildId,
        ticketId,
        index,
        message.authorId,
        message.authorTag,
        message.authorAvatarUrl ?? null,
        message.bot ? 1 : 0,
        message.content,
        message.timestamp,
        JSON.stringify(message.attachments ?? []),
        JSON.stringify(message.embeds ?? []),
      )
    })
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

interface TicketMessageRow {
  author_id: string
  author_tag: string
  author_avatar_url: string | null
  bot: number
  content: string
  timestamp: string
  attachments_json: string
  embeds_json: string
}

export function listTicketMessages(
  db: Db,
  ticketId: number,
): TranscriptMessage[] {
  const rows = db
    .query(
      'SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY message_index ASC',
    )
    .all(ticketId) as TicketMessageRow[]
  return rows.map((row) => ({
    authorId: row.author_id,
    authorTag: row.author_tag,
    authorAvatarUrl: row.author_avatar_url,
    bot: Boolean(row.bot),
    content: row.content,
    timestamp: row.timestamp,
    attachments: parseJson(row.attachments_json, []),
    embeds: parseJson(row.embeds_json, []),
  }))
}

/* ----------------------------- ticket summary/search ----------------------------- */

export function getTicketSummary(db: Db, guildId: string): TicketSummary {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const row = db
    .query(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open,
        SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) AS claimed,
        SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) AS closed,
        SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS last7
       FROM tickets WHERE guild_id = ?`,
    )
    .get(since, guildId) as {
    total: number
    open: number | null
    claimed: number | null
    closed: number | null
    last7: number | null
  }
  const open = row.open ?? 0
  const claimed = row.claimed ?? 0
  const closed = row.closed ?? 0
  return {
    total: row.total ?? 0,
    open,
    claimed,
    closed,
    active: open + claimed,
    last7Days: row.last7 ?? 0,
    avgClaimMinutes: null,
  }
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2)
}

const SEMANTIC_GROUPS: string[][] = [
  [
    'acceso',
    'verificar',
    'cuenta',
    'entrar',
    'login',
    'contrasena',
    'ingresar',
    'no puedo',
  ],
  ['error', 'falla', 'bug', 'problema', '500', 'no funciona', 'roto', 'carga'],
  ['torneo', 'evento', 'inscripcion', 'sabado', 'torneos', 'competencias'],
  ['reporte', 'usuario', 'denuncia', 'privado', 'acoso', 'insulto', 'reportar'],
  ['pago', 'factura', 'suscripcion', 'precio', 'plan', 'cobro'],
  ['rol', 'roles', 'permiso', 'permisos', 'acceso', 'canal', 'canales'],
  ['equipo', 'staff', 'moderador', 'ayuda', 'soporte'],
]

function expandQuery(query: string): { tokens: string[]; phrases: string[] } {
  const normalized = normalizeText(query.trim())
  const tokens = tokenize(query)
  const expanded = new Set(tokens)
  for (const token of tokens) {
    for (const group of SEMANTIC_GROUPS) {
      if (
        group.some(
          (term) =>
            normalizeText(term).includes(token) ||
            token.includes(normalizeText(term)),
        )
      ) {
        for (const term of group) expanded.add(normalizeText(term))
      }
    }
  }
  return {
    tokens: [...expanded],
    phrases: normalized ? normalized.split(/\s+/).filter(Boolean) : [],
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function searchTickets(
  db: Db,
  guildId: string,
  query: string,
  limit = 25,
): TicketSearchResult[] {
  const tickets = db
    .query(
      'SELECT * FROM tickets WHERE guild_id = ? ORDER BY created_at DESC LIMIT 500',
    )
    .all(guildId) as Record<string, unknown>[]
  const q = normalizeText(query.trim())
  if (!q) {
    return tickets.slice(0, limit).map((row) => ({
      ticket: mapTicketRow(row),
      score: 1,
      snippet: String(row.description ?? '').slice(0, 160),
    }))
  }
  const { tokens, phrases } = expandQuery(query)
  const transcriptRows = db
    .query('SELECT ticket_id, html FROM transcripts WHERE guild_id = ?')
    .all(guildId) as { ticket_id: number; html: string }[]
  const transcriptByTicket = new Map<number, string>()
  for (const row of transcriptRows) {
    const prev = transcriptByTicket.get(row.ticket_id) ?? ''
    transcriptByTicket.set(row.ticket_id, `${prev} ${stripHtml(row.html)}`)
  }

  const results: TicketSearchResult[] = []
  for (const row of tickets) {
    const ticket = mapTicketRow(row)
    const messages = listTicketMessages(db, ticket.id)
    const haystack = normalizeText(
      [
        `#${String(ticket.number).padStart(4, '0')}`,
        ticket.subject,
        ticket.description,
        ticket.userTag,
        ticket.claimedByTag ?? '',
        ...messages.map((message) => `${message.authorTag} ${message.content}`),
        transcriptByTicket.get(ticket.id) ?? '',
      ].join(' '),
    )
    let score = 0
    if (haystack.includes(q)) score += 12
    for (const phrase of phrases) {
      if (phrase.length >= 3 && haystack.includes(phrase)) score += 4
    }
    let matchedTokens = 0
    for (const token of tokens) {
      if (haystack.includes(token)) {
        matchedTokens += 1
        score += token.length >= 5 ? 2 : 1
      }
    }
    if (matchedTokens === 0) continue
    const bestMessage = messages.find((message) =>
      tokens.some((token) => normalizeText(message.content).includes(token)),
    )
    const snippetSource =
      bestMessage?.content ?? ticket.description ?? ticket.subject
    const snippet =
      snippetSource.length > 160
        ? `${snippetSource.slice(0, 157)}…`
        : snippetSource
    results.push({ ticket, score, snippet })
  }
  results.sort(
    (a, b) =>
      b.score - a.score || b.ticket.createdAt.localeCompare(a.ticket.createdAt),
  )
  return results.slice(0, limit)
}

function mapTicketRow(row: Record<string, unknown>): Ticket {
  return {
    id: Number(row.id),
    guildId: String(row.guild_id),
    number: Number(row.number),
    channelId: String(row.channel_id),
    userId: String(row.user_id),
    userTag: String(row.user_tag),
    subject: String(row.subject),
    description: String(row.description),
    status: String(row.status) as Ticket['status'],
    claimedBy: row.claimed_by ? String(row.claimed_by) : null,
    claimedByTag: row.claimed_by_tag ? String(row.claimed_by_tag) : null,
    welcomeMessageId: row.welcome_message_id
      ? String(row.welcome_message_id)
      : null,
    createdAt: String(row.created_at),
    closedAt: row.closed_at ? String(row.closed_at) : null,
    closedBy: row.closed_by ? String(row.closed_by) : null,
    closedByTag: row.closed_by_tag ? String(row.closed_by_tag) : null,
  }
}

export function transferTicket(
  db: Db,
  ticketId: number,
  toUserId: string,
  toUserTag: string,
): Ticket | null {
  db.query(
    "UPDATE tickets SET claimed_by = ?, claimed_by_tag = ?, status = 'claimed' WHERE id = ? AND status != 'closed'",
  ).run(toUserId, toUserTag, ticketId)
  return getTicketById(db, ticketId)
}

/* ------------------------------ transcript extras ------------------------------ */

interface MarkerRow {
  id: number
  guild_id: string
  transcript_id: string
  message_index: number
  label: string
  note: string | null
  created_by_tag: string | null
  created_at: string
}

const mapMarker = (row: MarkerRow): TranscriptMarker => ({
  id: row.id,
  guildId: row.guild_id,
  transcriptId: row.transcript_id,
  messageIndex: row.message_index,
  label: row.label,
  note: row.note,
  createdByTag: row.created_by_tag,
  createdAt: row.created_at,
})

export function listTranscriptMarkers(
  db: Db,
  guildId: string,
  transcriptId: string,
): TranscriptMarker[] {
  const rows = db
    .query(
      'SELECT * FROM transcript_markers WHERE guild_id = ? AND transcript_id = ? ORDER BY message_index ASC, id ASC',
    )
    .all(guildId, transcriptId) as MarkerRow[]
  return rows.map(mapMarker)
}

export function createTranscriptMarker(
  db: Db,
  input: {
    guildId: string
    transcriptId: string
    messageIndex: number
    label: string
    note?: string | null
    createdByTag?: string | null
  },
): TranscriptMarker {
  const createdAt = now()
  const result = db
    .query(
      `INSERT INTO transcript_markers
        (guild_id, transcript_id, message_index, label, note, created_by_tag, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.guildId,
      input.transcriptId,
      input.messageIndex,
      input.label,
      input.note ?? null,
      input.createdByTag ?? null,
      createdAt,
    )
  const row = db
    .query('SELECT * FROM transcript_markers WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as MarkerRow
  return mapMarker(row)
}

export function deleteTranscriptMarker(
  db: Db,
  guildId: string,
  id: number,
): boolean {
  const result = db
    .query('DELETE FROM transcript_markers WHERE guild_id = ? AND id = ?')
    .run(guildId, id)
  return result.changes > 0
}

interface ReferenceRow {
  id: number
  guild_id: string
  transcript_id: string
  target_ticket_number: number
  note: string | null
  created_by_tag: string | null
  created_at: string
}

const mapReference = (row: ReferenceRow): TranscriptReference => ({
  id: row.id,
  guildId: row.guild_id,
  transcriptId: row.transcript_id,
  targetTicketNumber: row.target_ticket_number,
  note: row.note,
  createdByTag: row.created_by_tag,
  createdAt: row.created_at,
})

export function listTranscriptReferences(
  db: Db,
  guildId: string,
  transcriptId: string,
): TranscriptReference[] {
  const rows = db
    .query(
      'SELECT * FROM transcript_references WHERE guild_id = ? AND transcript_id = ? ORDER BY id ASC',
    )
    .all(guildId, transcriptId) as ReferenceRow[]
  return rows.map(mapReference)
}

export function createTranscriptReference(
  db: Db,
  input: {
    guildId: string
    transcriptId: string
    targetTicketNumber: number
    note?: string | null
    createdByTag?: string | null
  },
): TranscriptReference {
  const result = db
    .query(
      `INSERT INTO transcript_references
        (guild_id, transcript_id, target_ticket_number, note, created_by_tag, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.guildId,
      input.transcriptId,
      input.targetTicketNumber,
      input.note ?? null,
      input.createdByTag ?? null,
      now(),
    )
  const row = db
    .query('SELECT * FROM transcript_references WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as ReferenceRow
  return mapReference(row)
}

export function deleteTranscriptReference(
  db: Db,
  guildId: string,
  id: number,
): boolean {
  const result = db
    .query('DELETE FROM transcript_references WHERE guild_id = ? AND id = ?')
    .run(guildId, id)
  return result.changes > 0
}

interface ShareRow {
  token: string
  guild_id: string
  transcript_id: string
  created_by_tag: string | null
  created_at: string
  expires_at: string
}

const mapShare = (row: ShareRow): TranscriptShare => ({
  token: row.token,
  guildId: row.guild_id,
  transcriptId: row.transcript_id,
  createdByTag: row.created_by_tag,
  createdAt: row.created_at,
  expiresAt: row.expires_at,
  url: `/transcripts/share/${row.token}`,
})

export function createTranscriptShare(
  db: Db,
  input: {
    guildId: string
    transcriptId: string
    createdByTag?: string | null
    days?: number
  },
): TranscriptShare {
  const token = randomBytes(18).toString('base64url')
  const createdAt = now()
  const days = Math.min(Math.max(input.days ?? 7, 1), 30)
  const expiresAt = new Date(
    Date.now() + days * 24 * 60 * 60 * 1000,
  ).toISOString()
  db.query(
    `INSERT INTO transcript_shares (token, guild_id, transcript_id, created_by_tag, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    token,
    input.guildId,
    input.transcriptId,
    input.createdByTag ?? null,
    createdAt,
    expiresAt,
  )
  return mapShare({
    token,
    guild_id: input.guildId,
    transcript_id: input.transcriptId,
    created_by_tag: input.createdByTag ?? null,
    created_at: createdAt,
    expires_at: expiresAt,
  })
}

export function listTranscriptShares(
  db: Db,
  guildId: string,
  transcriptId: string,
): TranscriptShare[] {
  const rows = db
    .query(
      'SELECT * FROM transcript_shares WHERE guild_id = ? AND transcript_id = ? ORDER BY created_at DESC',
    )
    .all(guildId, transcriptId) as ShareRow[]
  return rows.map(mapShare)
}

export function getTranscriptShare(
  db: Db,
  token: string,
): TranscriptShare | null {
  const row = db
    .query('SELECT * FROM transcript_shares WHERE token = ?')
    .get(token) as ShareRow | null
  if (!row) return null
  if (row.expires_at <= now()) return null
  return mapShare(row)
}

/* --------------------------------- event logs ---------------------------------- */

interface EventLogRow {
  id: number
  guild_id: string
  type: string
  actor_id: string | null
  actor_tag: string | null
  target_id: string | null
  target_tag: string | null
  channel_id: string | null
  summary: string
  details: string | null
  created_at: string
}

const mapEventLog = (row: EventLogRow): EventLog => ({
  id: row.id,
  guildId: row.guild_id,
  type: row.type,
  actorId: row.actor_id,
  actorTag: row.actor_tag,
  targetId: row.target_id,
  targetTag: row.target_tag,
  channelId: row.channel_id,
  summary: row.summary,
  details: row.details,
  createdAt: row.created_at,
})

export function addEventLog(
  db: Db,
  input: Omit<EventLog, 'id' | 'createdAt'>,
): EventLog {
  const result = db
    .query(
      `INSERT INTO event_logs
        (guild_id, type, actor_id, actor_tag, target_id, target_tag, channel_id, summary, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.guildId,
      input.type,
      input.actorId,
      input.actorTag,
      input.targetId,
      input.targetTag,
      input.channelId,
      input.summary,
      input.details,
      now(),
    )
  const row = db
    .query('SELECT * FROM event_logs WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as EventLogRow
  return mapEventLog(row)
}

export function listEventLogs(
  db: Db,
  guildId: string,
  options: {
    type?: string | null
    query?: string | null
    from?: string | null
    to?: string | null
    limit?: number
  } = {},
): EventLog[] {
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 500)
  const clauses = ['guild_id = ?']
  const params: (string | number)[] = [guildId]
  if (options.type && options.type !== 'all') {
    clauses.push('type = ?')
    params.push(options.type)
  }
  if (options.query?.trim()) {
    const like = `%${options.query.trim()}%`
    clauses.push(
      '(summary LIKE ? OR details LIKE ? OR actor_tag LIKE ? OR target_tag LIKE ?)',
    )
    params.push(like, like, like, like)
  }
  if (options.from) {
    clauses.push('created_at >= ?')
    params.push(options.from)
  }
  if (options.to) {
    clauses.push('created_at <= ?')
    params.push(options.to)
  }
  params.push(limit)
  const rows = db
    .query(
      `SELECT * FROM event_logs WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC, id DESC LIMIT ?`,
    )
    .all(...params) as EventLogRow[]
  return rows.map(mapEventLog)
}

export function clearEventLogs(db: Db, guildId: string): number {
  const result = db
    .query('DELETE FROM event_logs WHERE guild_id = ?')
    .run(guildId)
  return result.changes
}

/* ---------------------------------- levels ------------------------------------- */

export function levelForXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 100))
}

export function xpForLevel(level: number): number {
  return 100 * Math.max(0, Math.trunc(level)) ** 2
}

export function xpForNextLevel(xp: number): number {
  return xpForLevel(levelForXp(xp) + 1)
}

interface MemberLevelRow {
  guild_id: string
  user_id: string
  user_tag: string
  xp: number
  level: number
  message_count: number
  last_xp_at: string | null
  updated_at: string
}

const mapMemberLevel = (row: MemberLevelRow): MemberLevel => ({
  guildId: row.guild_id,
  userId: row.user_id,
  userTag: row.user_tag,
  xp: row.xp,
  level: row.level,
  messageCount: row.message_count,
  lastXpAt: row.last_xp_at,
  updatedAt: row.updated_at,
})

export function getMemberLevel(
  db: Db,
  guildId: string,
  userId: string,
): MemberLevel | null {
  const row = db
    .query('SELECT * FROM member_levels WHERE guild_id = ? AND user_id = ?')
    .get(guildId, userId) as MemberLevelRow | null
  return row ? mapMemberLevel(row) : null
}

export function addMemberXp(
  db: Db,
  input: {
    guildId: string
    userId: string
    userTag: string
    xp: number
    at?: string
  },
): XpResult {
  const at = input.at ?? now()
  const existing = getMemberLevel(db, input.guildId, input.userId)
  const before: MemberLevel = existing ?? {
    guildId: input.guildId,
    userId: input.userId,
    userTag: input.userTag,
    xp: 0,
    level: 0,
    messageCount: 0,
    lastXpAt: null,
    updatedAt: at,
  }
  const xp = Math.max(0, before.xp + Math.trunc(input.xp))
  const level = levelForXp(xp)
  db.query(
    `INSERT INTO member_levels (guild_id, user_id, user_tag, xp, level, message_count, last_xp_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(guild_id, user_id) DO UPDATE SET
       user_tag = excluded.user_tag,
       xp = excluded.xp,
       level = excluded.level,
       message_count = member_levels.message_count + 1,
       last_xp_at = excluded.last_xp_at,
       updated_at = excluded.updated_at`,
  ).run(input.guildId, input.userId, input.userTag, xp, level, 1, at, at)
  const after = getMemberLevel(db, input.guildId, input.userId) ?? {
    ...before,
    xp,
    level,
  }
  return { before, after, leveledUp: level > before.level }
}

export function listMemberLevels(
  db: Db,
  guildId: string,
  limit = 100,
): MemberLevel[] {
  const rows = db
    .query(
      'SELECT * FROM member_levels WHERE guild_id = ? ORDER BY xp DESC, user_id ASC LIMIT ?',
    )
    .all(guildId, Math.min(Math.max(limit, 1), 500)) as MemberLevelRow[]
  return rows.map(mapMemberLevel)
}

interface LevelRoleRow {
  id: number
  guild_id: string
  level: number
  role_id: string
  created_at: string
}

const mapLevelRole = (row: LevelRoleRow): LevelRole => ({
  id: row.id,
  guildId: row.guild_id,
  level: row.level,
  roleId: row.role_id,
  createdAt: row.created_at,
})

export function listLevelRoles(db: Db, guildId: string): LevelRole[] {
  const rows = db
    .query(
      'SELECT * FROM level_roles WHERE guild_id = ? ORDER BY level ASC, id ASC',
    )
    .all(guildId) as LevelRoleRow[]
  return rows.map(mapLevelRole)
}

export function createLevelRole(
  db: Db,
  input: { guildId: string; level: number; roleId: string },
): LevelRole {
  const result = db
    .query(
      'INSERT INTO level_roles (guild_id, level, role_id, created_at) VALUES (?, ?, ?, ?)',
    )
    .run(input.guildId, input.level, input.roleId, now())
  const row = db
    .query('SELECT * FROM level_roles WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as LevelRoleRow
  return mapLevelRole(row)
}

export function deleteLevelRole(db: Db, guildId: string, id: number): boolean {
  const result = db
    .query('DELETE FROM level_roles WHERE guild_id = ? AND id = ?')
    .run(guildId, id)
  return result.changes > 0
}

/* ---------------------------- scheduled messages ----------------------------- */

interface ScheduledRow {
  id: number
  guild_id: string
  channel_id: string
  content: string
  embed_title: string | null
  embed_description: string | null
  embed_color: string | null
  send_at: string
  created_by: string | null
  created_by_tag: string | null
  status: ScheduledStatus
  sent_at: string | null
  created_at: string
}

const mapScheduled = (row: ScheduledRow): ScheduledMessage => ({
  id: row.id,
  guildId: row.guild_id,
  channelId: row.channel_id,
  content: row.content,
  embedTitle: row.embed_title,
  embedDescription: row.embed_description,
  embedColor: row.embed_color,
  sendAt: row.send_at,
  createdBy: row.created_by,
  createdByTag: row.created_by_tag,
  status: row.status,
  sentAt: row.sent_at,
  createdAt: row.created_at,
})

export function createScheduledMessage(
  db: Db,
  input: Omit<ScheduledMessage, 'id' | 'status' | 'sentAt' | 'createdAt'>,
): ScheduledMessage {
  const result = db
    .query(
      `INSERT INTO scheduled_messages
        (guild_id, channel_id, content, embed_title, embed_description, embed_color, send_at, created_by, created_by_tag, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.guildId,
      input.channelId,
      input.content,
      input.embedTitle,
      input.embedDescription,
      input.embedColor,
      input.sendAt,
      input.createdBy,
      input.createdByTag,
      now(),
    )
  const row = db
    .query('SELECT * FROM scheduled_messages WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as ScheduledRow
  return mapScheduled(row)
}

export function listScheduledMessages(
  db: Db,
  guildId: string,
  limit = 100,
): ScheduledMessage[] {
  const rows = db
    .query(
      'SELECT * FROM scheduled_messages WHERE guild_id = ? ORDER BY send_at DESC, id DESC LIMIT ?',
    )
    .all(guildId, limit) as ScheduledRow[]
  return rows.map(mapScheduled)
}

export function cancelScheduledMessage(
  db: Db,
  guildId: string,
  id: number,
): ScheduledMessage | null {
  db.query(
    "UPDATE scheduled_messages SET status = 'cancelled' WHERE guild_id = ? AND id = ? AND status = 'pending'",
  ).run(guildId, id)
  const row = db
    .query('SELECT * FROM scheduled_messages WHERE guild_id = ? AND id = ?')
    .get(guildId, id) as ScheduledRow | null
  return row ? mapScheduled(row) : null
}

export function getDueScheduledMessages(
  db: Db,
  at = now(),
): ScheduledMessage[] {
  const rows = db
    .query(
      "SELECT * FROM scheduled_messages WHERE status = 'pending' AND send_at <= ? ORDER BY send_at ASC LIMIT 20",
    )
    .all(at) as ScheduledRow[]
  return rows.map(mapScheduled)
}

export function markScheduledMessage(
  db: Db,
  id: number,
  status: ScheduledStatus,
  sentAt: string | null = status === 'sent' ? now() : null,
): ScheduledMessage | null {
  db.query(
    "UPDATE scheduled_messages SET status = ?, sent_at = ? WHERE id = ? AND status = 'pending'",
  ).run(status, sentAt, id)
  const row = db
    .query('SELECT * FROM scheduled_messages WHERE id = ?')
    .get(id) as ScheduledRow | null
  return row ? mapScheduled(row) : null
}

/* ----------------------------------- polls ------------------------------------- */

interface PollRow {
  id: number
  guild_id: string
  channel_id: string
  message_id: string | null
  question: string
  options: string
  allow_multiple: number
  anonymous: number
  status: 'open' | 'closed'
  created_by_tag: string | null
  created_at: string
  ends_at: string | null
}

function mapPoll(db: Db, row: PollRow): Poll {
  const options = parseJson<string[]>(row.options, [])
  const counts = db
    .query(
      'SELECT option_index, COUNT(*) AS count FROM poll_votes WHERE poll_id = ? GROUP BY option_index',
    )
    .all(row.id) as { option_index: number; count: number }[]
  const countMap = new Map(
    counts.map((item) => [item.option_index, item.count]),
  )
  const results: PollOptionResult[] = options.map((label, index) => ({
    index,
    label,
    votes: countMap.get(index) ?? 0,
  }))
  return {
    id: row.id,
    guildId: row.guild_id,
    channelId: row.channel_id,
    messageId: row.message_id,
    question: row.question,
    options,
    allowMultiple: Boolean(row.allow_multiple),
    anonymous: Boolean(row.anonymous),
    status: row.status,
    createdByTag: row.created_by_tag,
    createdAt: row.created_at,
    endsAt: row.ends_at,
    results,
    totalVotes: results.reduce((sum, item) => sum + item.votes, 0),
  }
}

export function getPoll(db: Db, id: number): Poll | null {
  const row = db
    .query('SELECT * FROM polls WHERE id = ?')
    .get(id) as PollRow | null
  return row ? mapPoll(db, row) : null
}

export function listPolls(db: Db, guildId: string, limit = 50): Poll[] {
  const rows = db
    .query(
      'SELECT * FROM polls WHERE guild_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
    )
    .all(guildId, limit) as PollRow[]
  return rows.map((row) => mapPoll(db, row))
}

export function createPoll(
  db: Db,
  input: {
    guildId: string
    channelId: string
    question: string
    options: string[]
    allowMultiple: boolean
    anonymous: boolean
    createdByTag?: string | null
    endsAt?: string | null
  },
): Poll {
  const result = db
    .query(
      `INSERT INTO polls (guild_id, channel_id, question, options, allow_multiple, anonymous, created_by_tag, created_at, ends_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.guildId,
      input.channelId,
      input.question,
      JSON.stringify(input.options),
      input.allowMultiple ? 1 : 0,
      input.anonymous ? 1 : 0,
      input.createdByTag ?? null,
      now(),
      input.endsAt ?? null,
    )
  return getPoll(db, Number(result.lastInsertRowid))!
}

export function setPollMessageId(db: Db, id: number, messageId: string): void {
  db.query('UPDATE polls SET message_id = ? WHERE id = ?').run(messageId, id)
}

export function togglePollVote(
  db: Db,
  pollId: number,
  userId: string,
  optionIndex: number,
): { poll: Poll; added: boolean } {
  const poll = getPoll(db, pollId)
  if (!poll) throw new Error('La encuesta no existe.')
  if (poll.status !== 'open') throw new Error('La encuesta ya está cerrada.')
  if (optionIndex < 0 || optionIndex >= poll.options.length)
    throw new Error('La opción no existe.')
  const existing = db
    .query(
      'SELECT 1 AS found FROM poll_votes WHERE poll_id = ? AND user_id = ? AND option_index = ?',
    )
    .get(pollId, userId, optionIndex) as { found: number } | null
  if (existing) {
    db.query(
      'DELETE FROM poll_votes WHERE poll_id = ? AND user_id = ? AND option_index = ?',
    ).run(pollId, userId, optionIndex)
    return { poll: getPoll(db, pollId)!, added: false }
  }
  if (!poll.allowMultiple) {
    db.query('DELETE FROM poll_votes WHERE poll_id = ? AND user_id = ?').run(
      pollId,
      userId,
    )
  }
  db.query(
    'INSERT INTO poll_votes (poll_id, user_id, option_index, created_at) VALUES (?, ?, ?, ?)',
  ).run(pollId, userId, optionIndex, now())
  return { poll: getPoll(db, pollId)!, added: true }
}

export function closePoll(db: Db, pollId: number): Poll | null {
  db.query("UPDATE polls SET status = 'closed' WHERE id = ?").run(pollId)
  return getPoll(db, pollId)
}

/* --------------------------------- giveaways ----------------------------------- */

interface GiveawayRow {
  id: number
  guild_id: string
  channel_id: string
  message_id: string | null
  prize: string
  description: string | null
  winners_count: number
  ends_at: string
  required_role_id: string | null
  min_level: number | null
  status: 'open' | 'ended' | 'cancelled'
  created_by_tag: string | null
  created_at: string
  ended_at: string | null
  winner_ids: string
}

function mapGiveaway(db: Db, row: GiveawayRow): Giveaway {
  const entries = db
    .query(
      'SELECT COUNT(*) AS count FROM giveaway_entries WHERE giveaway_id = ?',
    )
    .get(row.id) as { count: number }
  return {
    id: row.id,
    guildId: row.guild_id,
    channelId: row.channel_id,
    messageId: row.message_id,
    prize: row.prize,
    description: row.description,
    winnersCount: row.winners_count,
    endsAt: row.ends_at,
    requiredRoleId: row.required_role_id,
    minLevel: row.min_level,
    status: row.status,
    createdByTag: row.created_by_tag,
    createdAt: row.created_at,
    endedAt: row.ended_at,
    winnerIds: parseJson<string[]>(row.winner_ids, []),
    entries: entries.count,
  }
}

export function getGiveaway(db: Db, id: number): Giveaway | null {
  const row = db
    .query('SELECT * FROM giveaways WHERE id = ?')
    .get(id) as GiveawayRow | null
  return row ? mapGiveaway(db, row) : null
}

export function listGiveaways(db: Db, guildId: string, limit = 50): Giveaway[] {
  const rows = db
    .query(
      'SELECT * FROM giveaways WHERE guild_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
    )
    .all(guildId, limit) as GiveawayRow[]
  return rows.map((row) => mapGiveaway(db, row))
}

export function createGiveaway(
  db: Db,
  input: {
    guildId: string
    channelId: string
    prize: string
    description?: string | null
    winnersCount: number
    endsAt: string
    requiredRoleId?: string | null
    minLevel?: number | null
    createdByTag?: string | null
  },
): Giveaway {
  const result = db
    .query(
      `INSERT INTO giveaways
        (guild_id, channel_id, prize, description, winners_count, ends_at, required_role_id, min_level, created_by_tag, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.guildId,
      input.channelId,
      input.prize,
      input.description ?? null,
      input.winnersCount,
      input.endsAt,
      input.requiredRoleId ?? null,
      input.minLevel ?? null,
      input.createdByTag ?? null,
      now(),
    )
  return getGiveaway(db, Number(result.lastInsertRowid))!
}

export function setGiveawayMessageId(
  db: Db,
  id: number,
  messageId: string,
): void {
  db.query('UPDATE giveaways SET message_id = ? WHERE id = ?').run(
    messageId,
    id,
  )
}

export function joinGiveaway(
  db: Db,
  giveawayId: number,
  userId: string,
  userTag: string,
): { giveaway: Giveaway; joined: boolean } {
  const giveaway = getGiveaway(db, giveawayId)
  if (!giveaway) throw new Error('El sorteo no existe.')
  if (giveaway.status !== 'open') throw new Error('El sorteo ya está cerrado.')
  const existing = db
    .query(
      'SELECT 1 AS found FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?',
    )
    .get(giveawayId, userId) as { found: number } | null
  if (existing) return { giveaway, joined: false }
  db.query(
    'INSERT INTO giveaway_entries (giveaway_id, user_id, user_tag, created_at) VALUES (?, ?, ?, ?)',
  ).run(giveawayId, userId, userTag, now())
  return { giveaway: getGiveaway(db, giveawayId)!, joined: true }
}

export function listGiveawayEntries(
  db: Db,
  giveawayId: number,
): { userId: string; userTag: string; createdAt: string }[] {
  const rows = db
    .query(
      'SELECT user_id, user_tag, created_at FROM giveaway_entries WHERE giveaway_id = ? ORDER BY created_at ASC',
    )
    .all(giveawayId) as {
    user_id: string
    user_tag: string
    created_at: string
  }[]
  return rows.map((row) => ({
    userId: row.user_id,
    userTag: row.user_tag,
    createdAt: row.created_at,
  }))
}

export function pickGiveawayWinners(db: Db, giveawayId: number): string[] {
  const giveaway = getGiveaway(db, giveawayId)
  if (!giveaway) return []
  const entries = listGiveawayEntries(db, giveawayId)
  for (let i = entries.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const current = entries[i]!
    entries[i] = entries[j]!
    entries[j] = current
  }
  return entries
    .slice(0, Math.max(1, giveaway.winnersCount))
    .map((entry) => entry.userId)
}

export function closeGiveaway(
  db: Db,
  giveawayId: number,
  winnerIds: string[],
  status: 'ended' | 'cancelled' = 'ended',
): Giveaway | null {
  db.query(
    'UPDATE giveaways SET status = ?, winner_ids = ?, ended_at = ? WHERE id = ?',
  ).run(status, JSON.stringify(winnerIds), now(), giveawayId)
  return getGiveaway(db, giveawayId)
}

export function getDueGiveaways(db: Db, at = now()): Giveaway[] {
  const rows = db
    .query(
      "SELECT * FROM giveaways WHERE status = 'open' AND ends_at <= ? ORDER BY ends_at ASC LIMIT 20",
    )
    .all(at) as GiveawayRow[]
  return rows.map((row) => mapGiveaway(db, row))
}

/* -------------------------------- automod preview ------------------------------- */

export interface AutoModPreviewInput {
  triggerType: number
  keywordFilter?: string[] | null
  regexPatterns?: string[] | null
  presets?: number[] | null
  mentionLimit?: number | null
  allowList?: string[] | null
}

export interface AutoModPreviewResult {
  matched: boolean
  matches: string[]
  reason: string
}

const PRESET_WORDS: Record<number, string[]> = {
  1: ['puto', 'mierda', 'carajo', 'idiota', 'pelotudo', 'imbecil'],
  2: ['porno', 'xxx', 'sexo', 'desnudo'],
  3: ['nazi', 'raza inferior', 'hitler'],
}

function keywordToRegex(keyword: string): RegExp {
  const escaped = keyword
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\\*/g, '.*')
  return new RegExp(escaped, 'gi')
}

export function previewAutoMod(
  input: AutoModPreviewInput,
  text: string,
): AutoModPreviewResult {
  const matches: string[] = []
  const allowList = (input.allowList ?? [])
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
  let allowed = false
  for (const term of allowList) {
    if (term && text.toLowerCase().includes(term)) {
      allowed = true
      break
    }
  }
  if (allowed) {
    return {
      matched: false,
      matches: [],
      reason: 'El texto coincide con una excepción permitida (allowlist).',
    }
  }
  if (input.triggerType === 6) {
    const urls =
      text.match(
        /\b(?:https?:\/\/|www\.)[^\s<>()]+|\b[a-z0-9-]+\.(?:com|net|org|gg|io|uy|edu|gov|info|xyz|link|site|me)(?:\/[^\s<>()]*)?/gi,
      ) ?? []
    for (const url of urls) matches.push(`Enlace detectado: ${url}`)
    if (/discord(?:app)?\.(?:com|gg)\/invite\//i.test(text))
      matches.push('Invitación a otro servidor de Discord')
  } else if (input.triggerType === 1) {
    for (const keyword of input.keywordFilter ?? []) {
      if (!keyword.trim()) continue
      try {
        const found = text.match(keywordToRegex(keyword))
        if (found?.length)
          matches.push(`Palabra clave «${keyword}»: ${found[0]}`)
      } catch {
        if (text.toLowerCase().includes(keyword.toLowerCase()))
          matches.push(`Palabra clave «${keyword}»`)
      }
    }
    for (const pattern of input.regexPatterns ?? []) {
      if (!pattern.trim()) continue
      try {
        const regex = new RegExp(pattern, 'i')
        const found = text.match(regex)
        if (found?.length) matches.push(`Expresión «${pattern}»: ${found[0]}`)
      } catch {
        matches.push(`Expresión inválida: ${pattern}`)
      }
    }
  } else if (input.triggerType === 3) {
    if (/(.)\1{7,}/.test(text))
      matches.push('Spam: 8 o más caracteres repetidos seguidos')
    const words = text.toLowerCase().split(/\s+/).filter(Boolean)
    for (let i = 0; i + 3 < words.length; i += 1) {
      if (
        words[i] === words[i + 1] &&
        words[i] === words[i + 2] &&
        words[i] === words[i + 3]
      ) {
        matches.push(`Spam: repetición de «${words[i]}»`)
        break
      }
    }
  } else if (input.triggerType === 4) {
    const lower = normalizeText(text)
    for (const preset of input.presets ?? []) {
      for (const word of PRESET_WORDS[preset] ?? []) {
        if (lower.includes(normalizeText(word)))
          matches.push(`Contenido predefinido: «${word}»`)
      }
    }
  } else if (input.triggerType === 5) {
    const mentions = text.match(/<@!?\d+>/g) ?? []
    const limit = input.mentionLimit ?? 5
    if (mentions.length >= limit)
      matches.push(`${mentions.length} menciones (límite ${limit})`)
    if (/@everyone|@here/i.test(text))
      matches.push('Mención masiva @everyone/@here')
  }
  return {
    matched: matches.length > 0,
    matches,
    reason: matches.length > 0 ? matches.join(' · ') : 'Sin coincidencias.',
  }
}
