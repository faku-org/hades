import {
  addActivity,
  addEventLog,
  addModCase,
  addReactionRole,
  addWarning,
  buildTranscriptHtml,
  claimTicket,
  closeGiveaway,
  closePoll,
  closeTicket,
  createCustomCommand,
  createEmbedMessage,
  createGiveaway,
  createLevelRole,
  createPoll,
  createReactionRoleGroup,
  createScheduledMessage,
  createTicket,
  createTranscript,
  createTranscriptMarker,
  createTranscriptReference,
  createTranscriptShare,
  type Db,
  ensureSettings,
  joinGiveaway,
  levelForXp,
  normalizeEmbed,
  saveTicketMessages,
  setGiveawayMessageId,
  setPollMessageId,
  togglePollVote,
  transcriptFileName,
  updateSettings,
} from '@hades/core'
import { DEMO_GUILD_ID } from './fixtures.ts'

function isoDaysAgo(days: number, hours = 0, minutes = 0): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() - days)
  date.setUTCHours(12, 0, 0, 0)
  date.setUTCMinutes(minutes)
  date.setUTCHours(12 - hours)
  return date.toISOString()
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString()
}

function backdate(
  db: Db,
  table:
    | 'tickets'
    | 'warnings'
    | 'mod_cases'
    | 'activity'
    | 'ticket_panels'
    | 'embed_messages'
    | 'reaction_role_groups'
    | 'reaction_roles'
    | 'event_logs',
  id: number | string,
  column: string,
  value: string,
): void {
  db.query(`UPDATE ${table} SET ${column} = ? WHERE id = ?`).run(value, id)
}

export function seedDemo(db: Db): string {
  const guildId = DEMO_GUILD_ID
  ensureSettings(db, guildId)
  const existing = db
    .query('SELECT COUNT(*) AS count FROM tickets WHERE guild_id = ?')
    .get(guildId) as { count: number }
  if (existing.count > 0) return guildId

  updateSettings(db, guildId, {
    logChannelId: 'ch-registros',
    ticketCategoryId: 'cat-tickets',
    ticketStaffRoleIds: ['role-staff'],
    ticketTranscriptChannelId: 'ch-transcripciones',
    ticketDmTranscript: true,
    automodEnabled: true,
    automodAlertChannelId: 'ch-alertas',
    ticketPrefix: 'ticket-',
    ticketMaxOpen: 1,
    eventLogsEnabled: true,
    welcomeEnabled: true,
    welcomeChannelId: 'ch-general',
    welcomeMessage:
      '¡Bienvenido/a a {server}, {user}! Ya sos parte de la comunidad.',
    welcomeColor: '#b7f36b',
    goodbyeEnabled: true,
    goodbyeChannelId: 'ch-general',
    goodbyeMessage: 'Hasta luego, {username}. Te vamos a extrañar.',
    goodbyeColor: '#ff8585',
    autoRoleIds: ['role-avisos'],
    levelsEnabled: true,
    levelsXpMin: 15,
    levelsXpMax: 25,
    levelsCooldownSeconds: 60,
    levelsAnnounce: true,
  })

  /* tickets */
  const t1 = createTicket(db, {
    guildId,
    channelId: 'ch-ticket-0001',
    userId: 'demo-faku',
    userTag: 'faku',
    subject: 'No puedo verificar mi cuenta',
    description:
      'Cuando entro al servidor me pide verificar de nuevo y el bot no me deja.',
    welcomeMessageId: 'demo-welcome-1',
  })
  backdate(db, 'tickets', t1.id, 'created_at', isoDaysAgo(5, 3))
  claimTicket(db, t1.id, 'demo-mod', 'Moderadores')
  backdate(db, 'tickets', t1.id, 'created_at', isoDaysAgo(5, 3))

  const t2 = createTicket(db, {
    guildId,
    channelId: 'ch-ticket-0002',
    userId: 'demo-lu',
    userTag: 'lu.uy',
    subject: 'Reporte de usuario',
    description:
      'Un usuario está mandando mensajes raros por privado después de una partida.',
    welcomeMessageId: 'demo-welcome-2',
  })
  backdate(db, 'tickets', t2.id, 'created_at', isoDaysAgo(2, 5))

  const t3 = createTicket(db, {
    guildId,
    channelId: 'ch-ticket-0003',
    userId: 'demo-sofi',
    userTag: 'sofi',
    subject: 'Consulta sobre eventos',
    description: '¿Cómo me anoto para el torneo del sábado?',
    welcomeMessageId: 'demo-welcome-3',
  })
  backdate(db, 'tickets', t3.id, 'created_at', isoDaysAgo(4, 2))
  claimTicket(db, t3.id, 'demo-mod', 'Moderadores')
  const closedAt = isoDaysAgo(3, 6)
  closeTicket(db, t3.id, 'demo-mod', 'Moderadores', closedAt)
  backdate(db, 'tickets', t3.id, 'created_at', isoDaysAgo(4, 2))

  const transcriptHtml = buildTranscriptHtml({
    ticket: { ...t3, createdAt: isoDaysAgo(4, 2) },
    guildName: 'Servidor Demo',
    closedByTag: 'Moderadores',
    closedAt,
    messages: [
      {
        authorId: 'demo-sofi',
        authorTag: 'sofi',
        timestamp: isoDaysAgo(4, 2),
        content: '¡Hola! ¿Cómo me anoto para el torneo del sábado?',
        attachments: [],
        embeds: [],
      },
      {
        authorId: 'demo-mod',
        authorTag: 'Moderadores',
        timestamp: isoDaysAgo(4, 1),
        content:
          '¡Hola Sofi! Entrá a #eventos y reaccioná con 🎉 al mensaje del torneo. Te asignamos el rol automáticamente.',
        attachments: [],
        embeds: [],
      },
      {
        authorId: 'demo-sofi',
        authorTag: 'sofi',
        timestamp: isoDaysAgo(3, 8),
        content: 'Listo, ya me anoté. ¡Gracias!',
        attachments: [],
        embeds: [],
      },
    ],
  })
  const fileName = transcriptFileName(t3.number, t3.userTag)
  const transcript = createTranscript(db, {
    ticketId: t3.id,
    guildId,
    channelId: t3.channelId,
    ticketNumber: t3.number,
    subject: t3.subject,
    fileName,
    html: transcriptHtml,
  })
  db.query('UPDATE transcripts SET created_at = ? WHERE id = ?').run(
    closedAt,
    transcript.id,
  )

  const t4 = createTicket(db, {
    guildId,
    channelId: 'ch-ticket-0004',
    userId: 'demo-nico',
    userTag: 'nico_uy',
    subject: 'Error al subir mi postulación',
    description:
      'El formulario me tira un error 500 cuando adjunto el CV en PDF.',
    welcomeMessageId: 'demo-welcome-4',
  })
  backdate(db, 'tickets', t4.id, 'created_at', hoursAgo(5))

  /* warnings */
  const warnings: [string, string, string, number][] = [
    ['demo-lu', 'lu.uy', 'Spam de stickers en #general', 6],
    ['demo-nico', 'nico_uy', 'Lenguaje ofensivo en el chat de voz', 4],
    ['demo-lu', 'lu.uy', 'Publicidad por privado', 1],
  ]
  for (const [userId, tag, reason, days] of warnings) {
    const warning = addWarning(db, {
      guildId,
      userId,
      userTag: tag,
      moderatorId: 'demo-mod',
      moderatorTag: 'Moderadores',
      reason,
    })
    backdate(db, 'warnings', warning.id, 'created_at', isoDaysAgo(days, 2))
  }

  /* mod cases */
  const cases: {
    action: 'ban' | 'kick' | 'timeout' | 'warn' | 'purge' | 'slowmode'
    userId?: string
    userTag?: string
    reason: string
    durationSeconds?: number
    days: number
  }[] = [
    {
      action: 'ban',
      userId: 'demo-raider',
      userTag: 'raider_01',
      reason: 'Raid coordinado con cuentas nuevas',
      days: 6,
    },
    {
      action: 'timeout',
      userId: 'demo-lu',
      userTag: 'lu.uy',
      reason: 'Spam de stickers',
      durationSeconds: 600,
      days: 6,
    },
    {
      action: 'warn',
      userId: 'demo-nico',
      userTag: 'nico_uy',
      reason: 'Lenguaje ofensivo',
      days: 4,
    },
    {
      action: 'purge',
      reason: 'Limpieza de 40 mensajes fuera de contexto',
      days: 3,
    },
    {
      action: 'timeout',
      userId: 'demo-lu',
      userTag: 'lu.uy',
      reason: 'Publicidad por privado',
      durationSeconds: 86_400,
      days: 1,
    },
    {
      action: 'slowmode',
      reason: 'Slowmode de 15 segundos en #general',
      days: 0,
    },
  ]
  for (const item of cases) {
    const modCase = addModCase(db, {
      guildId,
      action: item.action,
      userId: item.userId ?? null,
      userTag: item.userTag ?? null,
      moderatorId: 'demo-mod',
      moderatorTag: 'Moderadores',
      reason: item.reason,
      durationSeconds: item.durationSeconds ?? null,
    })
    backdate(
      db,
      'mod_cases',
      modCase.id,
      'created_at',
      item.days === 0 ? hoursAgo(4) : isoDaysAgo(item.days, 1),
    )
  }

  /* custom commands */
  createCustomCommand(db, {
    guildId,
    name: 'reglas',
    response:
      'Leé las reglas en {channel} antes de participar. Cualquier duda, abrí un ticket.',
    embedTitle: null,
    embedDescription: null,
    embedColor: null,
    deleteTrigger: false,
    enabled: true,
  })
  createCustomCommand(db, {
    guildId,
    name: 'redes',
    response: '',
    embedTitle: 'Nuestras redes',
    embedDescription:
      'Seguinos para enterarte de torneos, sorteos y novedades del servidor.',
    embedColor: '#8ecbff',
    deleteTrigger: true,
    enabled: true,
  })
  createCustomCommand(db, {
    guildId,
    name: 'soporte',
    response:
      'Para hablar con el staff, abrí un ticket en {channel}. Ya te atendemos.',
    embedTitle: null,
    embedDescription: null,
    embedColor: null,
    deleteTrigger: false,
    enabled: true,
  })

  /* embed messages */
  const welcomeEmbed = normalizeEmbed({
    title: 'Bienvenido a Servidor Demo',
    description:
      'Pasá por #reglas, elegí tus roles en #elegir-roles y presentate en #general.',
    color: '#b7f36b',
    footerText: 'Hades · Comunidad',
    fields: [
      { name: 'Torneos', value: 'Todos los sábados a las 21:00', inline: true },
      {
        name: 'Soporte',
        value: 'Abrí un ticket en #abrir-ticket',
        inline: true,
      },
    ],
  })
  const embedMsg = createEmbedMessage(db, {
    guildId,
    channelId: 'ch-general',
    messageId: 'demo-embed-1',
    title: welcomeEmbed.title ?? null,
    content: null,
    payload: JSON.stringify({ embeds: [welcomeEmbed] }),
  })
  backdate(db, 'embed_messages', embedMsg.id, 'created_at', isoDaysAgo(7, 2))

  /* ticket panel */
  db.query(
    `INSERT INTO ticket_panels (id, guild_id, channel_id, message_id, title, description, button_label, accent_color, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    'demo-panel-1',
    guildId,
    'ch-abrir-ticket',
    'demo-panel-msg-1',
    '¿Necesitás ayuda?',
    'Abrí un ticket y el equipo te responde lo antes posible. Contanos tu caso con el mayor detalle posible.',
    'Abrir ticket',
    '#b7f36b',
    isoDaysAgo(8, 1),
  )

  /* reaction roles */
  createReactionRoleGroup(db, {
    guildId,
    channelId: 'ch-roles',
    messageId: 'demo-roles-1',
    title: 'Elegí tus roles',
    description:
      'Reaccioná con el emoji que quieras para recibir el rol. Podés quitarlo sacando la reacción.',
  })
  const roleEntries: [string, string, string][] = [
    ['📣', 'Avisos', 'role-avisos'],
    ['🎉', 'Eventos', 'role-eventos'],
    ['🎮', 'Gaming', 'role-gaming'],
  ]
  for (const [emoji, label, roleId] of roleEntries) {
    const entry = addReactionRole(db, {
      guildId,
      channelId: 'ch-roles',
      messageId: 'demo-roles-1',
      emoji,
      label,
      roleIds: [roleId],
    })
    backdate(db, 'reaction_roles', entry.id, 'created_at', isoDaysAgo(7, 5))
  }
  db.query(
    'UPDATE reaction_role_groups SET created_at = ? WHERE guild_id = ? AND message_id = ?',
  ).run(isoDaysAgo(7, 5), guildId, 'demo-roles-1')

  /* -------------------------- #1/#2 mensajes y transcripción ------------------- */
  saveTicketMessages(db, guildId, t1.id, [
    {
      authorId: 'demo-faku',
      authorTag: 'faku',
      timestamp: isoDaysAgo(5, 3),
      content:
        'Cuando entro al servidor me pide verificar de nuevo y el bot no me deja avanzar.',
      attachments: [],
      embeds: [],
    },
    {
      authorId: 'demo-mod',
      authorTag: 'Moderadores',
      timestamp: isoDaysAgo(5, 2),
      content:
        'Hola Faku, ya estamos revisando tu verificación. ¿Probaste cerrar sesión y volver a entrar?',
      attachments: [],
      embeds: [],
    },
    {
      authorId: 'demo-faku',
      authorTag: 'faku',
      timestamp: isoDaysAgo(5, 1),
      content:
        'Sí, sigue igual. Me aparece el mensaje de cuenta no verificada.',
      attachments: [],
      embeds: [],
    },
  ])
  saveTicketMessages(db, guildId, t2.id, [
    {
      authorId: 'demo-lu',
      authorTag: 'lu.uy',
      timestamp: isoDaysAgo(2, 5),
      content:
        'Un usuario me escribió por privado después de una partida con enlaces raros.',
      attachments: [],
      embeds: [],
    },
    {
      authorId: 'demo-mod',
      authorTag: 'Moderadores',
      timestamp: isoDaysAgo(2, 4),
      content:
        'Gracias por el reporte, pasanos captura por acá y lo revisamos.',
      attachments: [],
      embeds: [],
    },
  ])
  saveTicketMessages(db, guildId, t3.id, [
    {
      authorId: 'demo-sofi',
      authorTag: 'sofi',
      timestamp: isoDaysAgo(4, 2),
      content: '¡Hola! ¿Cómo me anoto para el torneo del sábado?',
      attachments: [],
      embeds: [],
    },
    {
      authorId: 'demo-mod',
      authorTag: 'Moderadores',
      timestamp: isoDaysAgo(4, 1),
      content:
        '¡Hola Sofi! Entrá a #eventos y reaccioná con 🎉 al mensaje del torneo. Te asignamos el rol automáticamente.',
      attachments: [],
      embeds: [],
    },
    {
      authorId: 'demo-sofi',
      authorTag: 'sofi',
      timestamp: isoDaysAgo(3, 8),
      content: 'Listo, ya me anoté. ¡Gracias!',
      attachments: [],
      embeds: [],
    },
  ])
  saveTicketMessages(db, guildId, t4.id, [
    {
      authorId: 'demo-nico',
      authorTag: 'nico_uy',
      timestamp: hoursAgo(5),
      content:
        'El formulario de postulación me tira un error 500 cuando adjunto el CV en PDF.',
      attachments: [],
      embeds: [],
    },
  ])
  createTranscriptMarker(db, {
    guildId,
    transcriptId: transcript.id,
    messageIndex: 1,
    label: 'Cómo inscribirse',
    note: 'El staff explica el paso a paso del torneo en #eventos.',
    createdByTag: 'Moderadores',
  })
  createTranscriptReference(db, {
    guildId,
    transcriptId: transcript.id,
    targetTicketNumber: t1.number,
    note: 'Relacionado con el acceso a canales del servidor.',
    createdByTag: 'Moderadores',
  })
  createTranscriptShare(db, {
    guildId,
    transcriptId: transcript.id,
    createdByTag: 'Moderadores',
    days: 30,
  })

  /* --------------------------------- #4 logs --------------------------------- */
  const logs: [
    string,
    string | null,
    string | null,
    string | null,
    string | null,
    string | null,
    string,
    string | null,
    string,
  ][] = [
    [
      'message_delete',
      'demo-lu',
      'lu.uy',
      null,
      null,
      'ch-general',
      'Mensaje de lu.uy eliminado en #general',
      'Contenido: compren seguidores baratos 👉 enlace',
      hoursAgo(2),
    ],
    [
      'message_edit',
      'demo-nico',
      'nico_uy',
      null,
      null,
      'ch-general',
      'Mensaje de nico_uy editado en #general',
      'Antes: abren hoy · Después: abren mañana a las 18',
      hoursAgo(3),
    ],
    [
      'member_join',
      null,
      null,
      'demo-sofi',
      'sofi',
      null,
      'sofi entró al servidor',
      'Cuenta creada hace 5 días',
      hoursAgo(6),
    ],
    [
      'roles_update',
      'demo-mod',
      'Moderadores',
      'demo-sofi',
      'sofi',
      null,
      'Roles de sofi actualizados',
      '+ Eventos, − Avisos',
      hoursAgo(7),
    ],
    [
      'automod',
      null,
      'Hades',
      'demo-raider',
      'raider_01',
      'ch-general',
      'AutoMod bloqueó una invitación de raider_01 (regla: Bloquear invitaciones)',
      'Contenido: discord.gg/ejemplo',
      isoDaysAgo(1, 3),
    ],
    [
      'member_leave',
      null,
      null,
      'demo-raider',
      'raider_01',
      null,
      'raider_01 salió del servidor',
      null,
      isoDaysAgo(2, 1),
    ],
    [
      'message_delete',
      'demo-lu',
      'lu.uy',
      null,
      null,
      'ch-general',
      'Mensaje de lu.uy eliminado en #general',
      'Contenido: spam de stickers',
      isoDaysAgo(3, 2),
    ],
    [
      'message_edit',
      'demo-faku',
      'faku',
      null,
      null,
      'ch-reglas',
      'Mensaje de faku editado en #reglas',
      'Antes: reglas v1 · Después: reglas v2',
      isoDaysAgo(4, 6),
    ],
  ]
  for (const [
    type,
    actorId,
    actorTag,
    targetId,
    targetTag,
    channelId,
    summary,
    details,
    at,
  ] of logs) {
    const log = addEventLog(db, {
      guildId,
      type,
      actorId,
      actorTag,
      targetId,
      targetTag,
      channelId,
      summary,
      details,
    })
    backdate(db, 'event_logs', log.id, 'created_at', at)
  }

  /* -------------------------------- #5 niveles -------------------------------- */
  const levelUsers: [string, string, number, number][] = [
    ['demo-faku', 'faku', 2350, 142],
    ['demo-lu', 'lu.uy', 1600, 98],
    ['demo-sofi', 'sofi', 900, 61],
    ['demo-nico', 'nico_uy', 480, 44],
    ['demo-mod', 'Moderadores', 120, 12],
    ['demo-raider', 'raider_01', 25, 3],
  ]
  for (const [userId, tag, xp, messages] of levelUsers) {
    db.query(
      `INSERT OR REPLACE INTO member_levels
        (guild_id, user_id, user_tag, xp, level, message_count, last_xp_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      guildId,
      userId,
      tag,
      xp,
      levelForXp(xp),
      messages,
      hoursAgo(1),
      hoursAgo(1),
    )
  }
  createLevelRole(db, { guildId, level: 1, roleId: 'role-avisos' })
  createLevelRole(db, { guildId, level: 3, roleId: 'role-eventos' })
  createLevelRole(db, { guildId, level: 5, roleId: 'role-gaming' })

  /* ---------------------------- #6 mensajes programados ----------------------- */
  createScheduledMessage(db, {
    guildId,
    channelId: 'ch-general',
    content:
      'Recordatorio: el torneo arranca mañana a las 21:00. ¡No se lo pierdan!',
    embedTitle: null,
    embedDescription: null,
    embedColor: null,
    sendAt: new Date(Date.now() + 26 * 3_600_000).toISOString(),
    createdBy: 'demo-user',
    createdByTag: 'Faku',
  })
  const sentScheduled = createScheduledMessage(db, {
    guildId,
    channelId: 'ch-general',
    content: '¡Gracias por participar del torneo del sábado!',
    embedTitle: 'Torneo finalizado',
    embedDescription:
      'Felicitaciones a los finalistas y gracias a todos por jugar.',
    embedColor: '#b7f36b',
    sendAt: hoursAgo(20),
    createdBy: 'demo-user',
    createdByTag: 'Faku',
  })
  db.query(
    "UPDATE scheduled_messages SET status = 'sent', sent_at = ? WHERE id = ?",
  ).run(hoursAgo(20), sentScheduled.id)

  /* ------------------------------ #7 encuestas/sorteos ------------------------ */
  const openPoll = createPoll(db, {
    guildId,
    channelId: 'ch-general',
    question: '¿Qué día prefieren para el próximo torneo?',
    options: ['Viernes 21:00', 'Sábado 18:00', 'Sábado 21:00', 'Domingo 20:00'],
    allowMultiple: false,
    anonymous: false,
    createdByTag: 'Faku',
    endsAt: new Date(Date.now() + 2 * 24 * 3_600_000).toISOString(),
  })
  setPollMessageId(db, openPoll.id, 'demo-poll-msg-1')
  togglePollVote(db, openPoll.id, 'demo-faku', 1)
  togglePollVote(db, openPoll.id, 'demo-sofi', 1)
  togglePollVote(db, openPoll.id, 'demo-lu', 2)
  togglePollVote(db, openPoll.id, 'demo-nico', 3)

  const closedPoll = createPoll(db, {
    guildId,
    channelId: 'ch-general',
    question: '¿Usamos roles por nivel en el servidor?',
    options: ['Sí', 'No'],
    allowMultiple: false,
    anonymous: true,
    createdByTag: 'Faku',
    endsAt: isoDaysAgo(3, 4),
  })
  setPollMessageId(db, closedPoll.id, 'demo-poll-msg-2')
  togglePollVote(db, closedPoll.id, 'demo-faku', 0)
  togglePollVote(db, closedPoll.id, 'demo-sofi', 0)
  togglePollVote(db, closedPoll.id, 'demo-lu', 1)
  closePoll(db, closedPoll.id)

  const openGiveaway = createGiveaway(db, {
    guildId,
    channelId: 'ch-general',
    prize: 'Suscripción Nitro de 1 mes',
    description: 'Sorteamos un mes de Discord Nitro entre quienes participen.',
    winnersCount: 1,
    endsAt: new Date(Date.now() + 3 * 24 * 3_600_000).toISOString(),
    requiredRoleId: 'role-eventos',
    minLevel: 2,
    createdByTag: 'Faku',
  })
  setGiveawayMessageId(db, openGiveaway.id, 'demo-giveaway-msg-1')
  joinGiveaway(db, openGiveaway.id, 'demo-faku', 'faku')
  joinGiveaway(db, openGiveaway.id, 'demo-sofi', 'sofi')
  joinGiveaway(db, openGiveaway.id, 'demo-lu', 'lu.uy')

  const endedGiveaway = createGiveaway(db, {
    guildId,
    channelId: 'ch-general',
    prize: 'Skin para el próximo torneo',
    description: 'Sorteo de lanzamiento del servidor.',
    winnersCount: 2,
    endsAt: isoDaysAgo(2, 8),
    requiredRoleId: null,
    minLevel: null,
    createdByTag: 'Faku',
  })
  setGiveawayMessageId(db, endedGiveaway.id, 'demo-giveaway-msg-2')
  joinGiveaway(db, endedGiveaway.id, 'demo-faku', 'faku')
  joinGiveaway(db, endedGiveaway.id, 'demo-nico', 'nico_uy')
  closeGiveaway(db, endedGiveaway.id, ['demo-nico', 'demo-faku'], 'ended')

  /* activity */
  const activities: [string, string | null, string, string][] = [
    [
      'ticket_created',
      'nico_uy',
      'Ticket #0004 abierto: Error al subir mi postulación',
      hoursAgo(5),
    ],
    ['ticket_claimed', 'Moderadores', 'Ticket #0001 reclamado', hoursAgo(20)],
    [
      'ticket_created',
      'lu.uy',
      'Ticket #0002 abierto: Reporte de usuario',
      isoDaysAgo(2, 5),
    ],
    [
      'automod_caught',
      'Hades',
      'AutoMod bloqueó un mensaje de lu.uy por spam (regla: Frenar spam de mensajes)',
      isoDaysAgo(2, 7),
    ],
    [
      'ticket_closed',
      'Moderadores',
      'Ticket #0003 cerrado y transcrito',
      isoDaysAgo(3, 6),
    ],
    [
      'automod_caught',
      'Hades',
      'AutoMod bloqueó una invitación de raider_01 (regla: Bloquear invitaciones)',
      isoDaysAgo(4, 3),
    ],
    [
      'mod_action',
      'Moderadores',
      'Timeout de 1d a lu.uy: Publicidad por privado',
      isoDaysAgo(1, 3),
    ],
    [
      'ticket_claimed',
      'Moderadores',
      'Ticket #0003 reclamado',
      isoDaysAgo(4, 1),
    ],
    [
      'embed_sent',
      'Faku',
      'Embed «Bienvenido a Servidor Demo» enviado a #general',
      isoDaysAgo(7, 2),
    ],
    [
      'reaction_roles_created',
      'Faku',
      'Roles por reacción publicados en #elegir-roles',
      isoDaysAgo(7, 5),
    ],
  ]
  for (const [type, actorTag, summary, at] of activities) {
    addActivity(db, {
      guildId,
      type,
      actorId: actorTag === 'Hades' ? 'bot' : 'demo-user',
      actorTag,
      summary,
    })
    const last = db
      .query('SELECT MAX(id) AS id FROM activity WHERE guild_id = ?')
      .get(guildId) as { id: number }
    backdate(db, 'activity', last.id, 'created_at', at)
  }

  return guildId
}
