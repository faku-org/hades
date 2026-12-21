import { describe, expect, test } from 'bun:test'
import {
  addEventLog,
  addMemberXp,
  cancelScheduledMessage,
  claimTicket,
  closeGiveaway,
  closePoll,
  closeTicket,
  createGiveaway,
  createLevelRole,
  createPoll,
  createScheduledMessage,
  createTicket,
  createTranscript,
  createTranscriptMarker,
  createTranscriptReference,
  createTranscriptShare,
  deleteLevelRole,
  deleteTranscriptMarker,
  getDueGiveaways,
  getDueScheduledMessages,
  getMemberLevel,
  getPoll,
  getSettings,
  getTranscriptShare,
  getTicketById,
  getTicketSummary,
  joinGiveaway,
  levelForXp,
  listEventLogs,
  listGiveaways,
  listLevelRoles,
  listMemberLevels,
  listPolls,
  listScheduledMessages,
  listTicketMessages,
  listTranscriptMarkers,
  listTranscriptReferences,
  listTranscriptShares,
  markScheduledMessage,
  openDb,
  pickGiveawayWinners,
  previewAutoMod,
  saveTicketMessages,
  searchTickets,
  togglePollVote,
  transferTicket,
  updateSettings,
  xpForLevel,
} from '../src/index.ts'

const G = 'guild-1'
const now = () => new Date().toISOString()
const future = (ms: number) => new Date(Date.now() + ms).toISOString()

describe('settings nuevas', () => {
  test('persiste bienvenida, despedida, autoroles y niveles', () => {
    const db = openDb(':memory:')
    const defaults = getSettings(db, G)
    expect(defaults.eventLogsEnabled).toBe(true)
    expect(defaults.welcomeEnabled).toBe(false)
    expect(defaults.autoRoleIds).toEqual([])
    expect(defaults.levelsXpMin).toBe(15)

    updateSettings(db, G, {
      welcomeEnabled: true,
      welcomeChannelId: 'ch-1',
      welcomeMessage: 'Hola {user}',
      welcomeImageUrl: 'https://example.com/a.png',
      welcomeColor: '#112233',
      goodbyeEnabled: true,
      goodbyeChannelId: 'ch-2',
      goodbyeMessage: 'Chau {username}',
      goodbyeColor: '#445566',
      autoRoleIds: ['r-1', 'r-2'],
      levelsEnabled: true,
      levelsXpMin: 10,
      levelsXpMax: 20,
      levelsCooldownSeconds: 30,
      levelsAnnounceChannelId: 'ch-3',
      levelsAnnounce: false,
    })
    const saved = getSettings(db, G)
    expect(saved.welcomeEnabled).toBe(true)
    expect(saved.welcomeMessage).toBe('Hola {user}')
    expect(saved.welcomeChannelId).toBe('ch-1')
    expect(saved.goodbyeColor).toBe('#445566')
    expect(saved.autoRoleIds).toEqual(['r-1', 'r-2'])
    expect(saved.levelsEnabled).toBe(true)
    expect(saved.levelsXpMax).toBe(20)
    expect(saved.levelsAnnounce).toBe(false)
    db.close()
  })
})

describe('tickets: resumen, búsqueda y acciones', () => {
  test('resumen, búsqueda en mensajes y transferencia', () => {
    const db = openDb(':memory:')
    const t1 = createTicket(db, {
      guildId: G,
      channelId: 'ch-1',
      userId: 'u-1',
      userTag: 'ana',
      subject: 'Error al subir la postulación',
      description: 'El formulario me da error 500 con el CV en PDF.',
      welcomeMessageId: 'w-1',
    })
    const t2 = createTicket(db, {
      guildId: G,
      channelId: 'ch-2',
      userId: 'u-2',
      userTag: 'bruno',
      subject: 'Consulta torneo',
      description: '¿Cuándo es el torneo del sábado?',
      welcomeMessageId: 'w-2',
    })
    void t2
    saveTicketMessages(db, G, t1.id, [
      {
        authorId: 'u-1',
        authorTag: 'ana',
        timestamp: now(),
        content: 'Adjunto captura del error del formulario',
        attachments: [{ url: 'https://example.com/a.png', name: 'a.png' }],
        embeds: [],
      },
    ])
    expect(listTicketMessages(db, t1.id)).toHaveLength(1)

    const summary = getTicketSummary(db, G)
    expect(summary.total).toBe(2)
    expect(summary.open).toBe(2)
    expect(summary.active).toBe(2)

    const results = searchTickets(db, G, 'problema formulario', 10)
    expect(results[0]?.ticket.id).toBe(t1.id)
    expect(results[0]?.snippet.length).toBeGreaterThan(0)

    claimTicket(db, t1.id, 'mod-1', 'Moderadores')
    const moved = transferTicket(db, t1.id, 'mod-2', 'Otro mod')
    expect(moved?.status).toBe('claimed')
    expect(moved?.claimedBy).toBe('mod-2')
    closeTicket(db, t1.id, 'mod-2', 'Otro mod')
    expect(getTicketById(db, t1.id)?.status).toBe('closed')
    expect(getTicketSummary(db, G).closed).toBe(1)
    db.close()
  })
})

describe('transcripciones: marcadores, referencias y shares', () => {
  test('crea, lista, elimina y valida el share', () => {
    const db = openDb(':memory:')
    const t = createTicket(db, {
      guildId: G,
      channelId: 'ch-1',
      userId: 'u-1',
      userTag: 'ana',
      subject: 'Asunto',
      description: 'Desc',
      welcomeMessageId: 'w-1',
    })
    const transcript = createTranscript(db, {
      ticketId: t.id,
      guildId: G,
      channelId: 'ch-1',
      ticketNumber: t.number,
      subject: t.subject,
      fileName: 't.html',
      html: '<p>hola</p>',
    })
    const marker = createTranscriptMarker(db, {
      guildId: G,
      transcriptId: transcript.id,
      messageIndex: 2,
      label: 'Clave',
      note: 'nota',
      createdByTag: 'mod',
    })
    expect(listTranscriptMarkers(db, G, transcript.id)).toHaveLength(1)
    expect(deleteTranscriptMarker(db, G, marker.id)).toBe(true)
    expect(listTranscriptMarkers(db, G, transcript.id)).toHaveLength(0)

    const reference = createTranscriptReference(db, {
      guildId: G,
      transcriptId: transcript.id,
      targetTicketNumber: 7,
      note: 'relacionado',
    })
    expect(
      listTranscriptReferences(db, G, transcript.id)[0]?.targetTicketNumber,
    ).toBe(7)
    expect(
      listTranscriptReferences(db, G, transcript.id).length,
    ).toBeGreaterThan(0)
    void reference

    const share = createTranscriptShare(db, {
      guildId: G,
      transcriptId: transcript.id,
      createdByTag: 'mod',
      days: 7,
    })
    expect(listTranscriptShares(db, G, transcript.id)).toHaveLength(1)
    expect(getTranscriptShare(db, share.token)?.transcriptId).toBe(
      transcript.id,
    )
    db.query('UPDATE transcript_shares SET expires_at = ? WHERE token = ?').run(
      '2020-01-01T00:00:00.000Z',
      share.token,
    )
    expect(getTranscriptShare(db, share.token)).toBeNull()
    db.close()
  })
})

describe('logs de eventos', () => {
  test('filtra por tipo, texto y fecha', () => {
    const db = openDb(':memory:')
    const old = addEventLog(db, {
      guildId: G,
      type: 'member_join',
      actorId: null,
      actorTag: null,
      targetId: 'u-1',
      targetTag: 'ana',
      channelId: null,
      summary: 'ana entró',
      details: null,
    })
    db.query('UPDATE event_logs SET created_at = ? WHERE id = ?').run(
      '2026-01-01T00:00:00.000Z',
      old.id,
    )
    addEventLog(db, {
      guildId: G,
      type: 'message_delete',
      actorId: 'u-2',
      actorTag: 'bruno',
      targetId: null,
      targetTag: null,
      channelId: 'ch-1',
      summary: 'Mensaje eliminado en #general',
      details: 'spam',
    })
    expect(listEventLogs(db, G, { type: 'message_delete' })).toHaveLength(1)
    expect(listEventLogs(db, G, { query: 'spam' })).toHaveLength(1)
    expect(
      listEventLogs(db, G, { from: '2026-06-01T00:00:00.000Z' }),
    ).toHaveLength(1)
    expect(
      listEventLogs(db, G, { to: '2026-06-01T00:00:00.000Z' }),
    ).toHaveLength(1)
    db.close()
  })
})

describe('niveles y XP', () => {
  test('sube de nivel, cuenta mensajes y asigna roles', () => {
    const db = openDb(':memory:')
    expect(levelForXp(0)).toBe(0)
    expect(levelForXp(99)).toBe(0)
    expect(levelForXp(100)).toBe(1)
    expect(xpForLevel(2)).toBe(400)

    const first = addMemberXp(db, {
      guildId: G,
      userId: 'u-1',
      userTag: 'ana',
      xp: 60,
    })
    expect(first.leveledUp).toBe(false)
    const second = addMemberXp(db, {
      guildId: G,
      userId: 'u-1',
      userTag: 'ana',
      xp: 50,
    })
    expect(second.leveledUp).toBe(true)
    expect(second.after.level).toBe(1)
    expect(second.after.messageCount).toBe(2)
    expect(getMemberLevel(db, G, 'u-1')?.xp).toBe(110)
    addMemberXp(db, { guildId: G, userId: 'u-2', userTag: 'bruno', xp: 500 })
    expect(listMemberLevels(db, G).map((m) => m.userId)).toEqual(['u-2', 'u-1'])

    const role = createLevelRole(db, { guildId: G, level: 2, roleId: 'r-1' })
    expect(listLevelRoles(db, G)).toHaveLength(1)
    expect(() =>
      createLevelRole(db, { guildId: G, level: 2, roleId: 'r-1' }),
    ).toThrow()
    expect(deleteLevelRole(db, G, role.id)).toBe(true)
    expect(listLevelRoles(db, G)).toHaveLength(0)
    db.close()
  })
})

describe('mensajes programados', () => {
  test('due, cancelación y envío', () => {
    const db = openDb(':memory:')
    const due = createScheduledMessage(db, {
      guildId: G,
      channelId: 'ch-1',
      content: 'Hola',
      embedTitle: null,
      embedDescription: null,
      embedColor: null,
      sendAt: future(-60_000),
      createdBy: 'u-1',
      createdByTag: 'ana',
    })
    const later = createScheduledMessage(db, {
      guildId: G,
      channelId: 'ch-1',
      content: 'Después',
      embedTitle: 'Título',
      embedDescription: 'Desc',
      embedColor: '#b7f36b',
      sendAt: future(3_600_000),
      createdBy: 'u-1',
      createdByTag: 'ana',
    })
    expect(getDueScheduledMessages(db).map((m) => m.id)).toEqual([due.id])
    markScheduledMessage(db, due.id, 'sent')
    expect(getDueScheduledMessages(db)).toHaveLength(0)
    const cancelled = cancelScheduledMessage(db, G, later.id)
    expect(cancelled?.status).toBe('cancelled')
    expect(listScheduledMessages(db, G)).toHaveLength(2)
    db.close()
  })
})

describe('encuestas y sorteos', () => {
  test('votos, cierre y sorteo con ganadores', () => {
    const db = openDb(':memory:')
    const poll = createPoll(db, {
      guildId: G,
      channelId: 'ch-1',
      question: '¿Sí o no?',
      options: ['Sí', 'No'],
      allowMultiple: false,
      anonymous: false,
      createdByTag: 'ana',
    })
    togglePollVote(db, poll.id, 'u-1', 0)
    togglePollVote(db, poll.id, 'u-2', 0)
    const toggled = togglePollVote(db, poll.id, 'u-3', 1)
    expect(toggled.added).toBe(true)
    const voted = togglePollVote(db, poll.id, 'u-1', 1)
    expect(voted.poll.results[0]?.votes).toBe(1)
    expect(getPoll(db, poll.id)?.totalVotes).toBe(3)
    const closedPoll = closePoll(db, poll.id)
    expect(closedPoll?.status).toBe('closed')
    expect(() => togglePollVote(db, poll.id, 'u-4', 0)).toThrow()
    expect(listPolls(db, G)).toHaveLength(1)

    const giveaway = createGiveaway(db, {
      guildId: G,
      channelId: 'ch-1',
      prize: 'Nitro',
      winnersCount: 2,
      endsAt: future(-1000),
      requiredRoleId: null,
      minLevel: null,
      createdByTag: 'ana',
    })
    expect(joinGiveaway(db, giveaway.id, 'u-1', 'ana').joined).toBe(true)
    expect(joinGiveaway(db, giveaway.id, 'u-1', 'ana').joined).toBe(false)
    joinGiveaway(db, giveaway.id, 'u-2', 'bruno')
    expect(getDueGiveaways(db).map((g) => g.id)).toEqual([giveaway.id])
    const winners = pickGiveawayWinners(db, giveaway.id)
    expect(winners).toHaveLength(2)
    const ended = closeGiveaway(db, giveaway.id, winners, 'ended')
    expect(ended?.status).toBe('ended')
    expect(ended?.winnerIds).toEqual(winners)
    expect(getDueGiveaways(db)).toHaveLength(0)
    expect(listGiveaways(db, G)[0]?.entries).toBe(2)
    db.close()
  })
})

describe('vista previa de AutoMod', () => {
  test('detecta enlaces, menciones masivas y allowlist', () => {
    const link = previewAutoMod(
      { triggerType: 6, allowList: [] },
      'entrá a https://discord.gg/abc ya',
    )
    expect(link.matched).toBe(true)
    expect(link.matches.length).toBeGreaterThan(0)

    const mention = previewAutoMod(
      { triggerType: 5, mentionLimit: 3 },
      '<@1> <@2> <@3> hola',
    )
    expect(mention.matched).toBe(true)

    const allowed = previewAutoMod(
      { triggerType: 6, allowList: ['discord.gg'] },
      'entrá a https://discord.gg/abc',
    )
    expect(allowed.matched).toBe(false)
  })
})
