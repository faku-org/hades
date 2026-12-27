import { describe, expect, test } from 'bun:test'
import {
  addWarning,
  buildTranscriptHtml,
  claimTicket,
  closeTicket,
  consumeOAuthState,
  countActiveTicketsForUser,
  createCustomCommand,
  createDelegatedRole,
  createOAuthState,
  createTicket,
  deleteDelegatedRole,
  deleteWarning,
  deleteWarningsForUser,
  getWarning,
  listDelegatedRoles,
  listWarnings,
  listDelegatedRolesForGranterRoles,
  getCustomCommand,
  getSettings,
  normalizeCommandName,
  normalizeEmbed,
  normalizeEmojiKey,
  openDb,
  parseDuration,
  renderCustomCommand,
  slugify,
  updateSettings,
  createTranscript,
  listTranscripts,
  getTranscript,
} from '../src/index.ts'

describe('parseDuration', () => {
  test('acepta combinaciones', () => {
    expect(parseDuration('10m')).toBe(600_000)
    expect(parseDuration('2h30m')).toBe(9_000_000)
    expect(parseDuration('1d')).toBe(86_400_000)
    expect(parseDuration(' 45 s ')).toBe(45_000)
  })
  test('rechaza basura', () => {
    expect(parseDuration('')).toBeNull()
    expect(parseDuration('0m')).toBeNull()
    expect(parseDuration('10x')).toBeNull()
    expect(parseDuration('abc')).toBeNull()
    expect(parseDuration('-5m')).toBeNull()
  })
})

describe('utilidades', () => {
  test('slugify quita acentos y caracteres raros', () => {
    expect(slugify('Ñandú Pérez')).toBe('nandu-perez')
    expect(slugify('***')).toBe('usuario')
  })
  test('normaliza comandos', () => {
    expect(normalizeCommandName('!Reglas')).toBe('reglas')
    expect(normalizeCommandName('  /Buen día ')).toBe('buen-da')
    expect(normalizeCommandName('')).toBeNull()
  })
  test('normaliza emojis', () => {
    expect(normalizeEmojiKey('✅')).toBe('✅')
    expect(normalizeEmojiKey('<:check:123456789012345678>')).toBe(
      'check:123456789012345678',
    )
    expect(normalizeEmojiKey('<a:party:123456789012345678>')).toBe(
      'a:party:123456789012345678',
    )
    expect(normalizeEmojiKey('nope:tres')).toBeNull()
  })
  test('renderiza variables de comando', () => {
    const out = renderCustomCommand('Hola {user} en {server} ({count})', {
      user: '<@1>',
      userId: '1',
      username: 'faku',
      server: 'Casa',
      count: 42,
      channel: '<#9>',
    })
    expect(out).toBe('Hola <@1> en Casa (42)')
  })
})

describe('normalizeEmbed', () => {
  test('normaliza color y campos', () => {
    const embed = normalizeEmbed({
      title: ' Hola ',
      description: 'Mundo',
      color: '#ff0000',
      fields: [
        { name: 'A', value: 'B', inline: true },
        { name: '', value: '' },
      ],
    })
    expect(embed).toEqual({
      title: 'Hola',
      description: 'Mundo',
      color: 0xff0000,
      fields: [{ name: 'A', value: 'B', inline: true }],
    })
  })
  test('rechaza colores inválidos y embeds vacíos', () => {
    expect(() => normalizeEmbed({ title: 'x', color: 'rojo' })).toThrow(
      'hexadecimal',
    )
    expect(() => normalizeEmbed({})).toThrow('al menos')
    expect(() =>
      normalizeEmbed({ fields: [{ name: 'sin valor', value: '' }] }),
    ).toThrow('nombre y valor')
  })
})

describe('transcripción', () => {
  test('escapa HTML de mensajes y metadatos', () => {
    const html = buildTranscriptHtml({
      ticket: {
        number: 7,
        subject: '<script>alert(1)</script>',
        description: 'motivo',
        userTag: 'user#0001',
        createdAt: '2026-12-20T10:00:00.000Z',
        claimedByTag: null,
      },
      guildName: 'Server & Co',
      closedByTag: 'mod#0001',
      closedAt: '2026-12-20T11:00:00.000Z',
      messages: [
        {
          authorId: '1',
          authorTag: 'user#0001',
          timestamp: '2026-12-20T10:01:00.000Z',
          content: '<img src=x onerror=alert(1)>',
          attachments: [{ url: 'javascript:alert(1)', name: 'archivo.txt' }],
          embeds: [
            {
              title: '<b>título</b>',
              fields: [{ name: 'n', value: '<i>v</i>' }],
            },
          ],
        },
      ],
    })
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(html).toContain('href="#"')
    expect(html).not.toContain('javascript:alert')
    expect(html).toContain('Server &amp; Co')
    expect(html).toContain('Ticket #0007')
  })
})

describe('base de datos', () => {
  test('settings, tickets, warns y transcripciones', () => {
    const db = openDb(':memory:')
    const settings = getSettings(db, 'g1')
    expect(settings.ticketMaxOpen).toBe(1)
    const updated = updateSettings(db, 'g1', {
      ticketCategoryId: 'cat',
      ticketMaxOpen: 3,
      ticketDmTranscript: true,
    })
    expect(updated.ticketCategoryId).toBe('cat')
    expect(updated.ticketMaxOpen).toBe(3)
    expect(updated.ticketDmTranscript).toBe(true)

    const t1 = createTicket(db, {
      guildId: 'g1',
      channelId: 'c1',
      userId: 'u1',
      userTag: 'faku',
      subject: 'Ayuda',
      description: 'no puedo entrar',
    })
    expect(t1.number).toBe(1)
    expect(t1.status).toBe('open')
    expect(countActiveTicketsForUser(db, 'g1', 'u1')).toBe(1)
    expect(claimTicket(db, t1.id, 'mod', 'mod#1')?.status).toBe('claimed')
    expect(closeTicket(db, t1.id, 'mod', 'mod#1')?.status).toBe('closed')
    expect(countActiveTicketsForUser(db, 'g1', 'u1')).toBe(0)

    const t2 = createTicket(db, {
      guildId: 'g1',
      channelId: 'c2',
      userId: 'u1',
      userTag: 'faku',
      subject: 'Otra',
      description: 'x',
    })
    expect(t2.number).toBe(2)

    const warning = addWarning(db, {
      guildId: 'g1',
      userId: 'u1',
      userTag: 'faku',
      moderatorId: 'm',
      moderatorTag: 'mod',
      reason: 'spam',
    })
    expect(getWarning(db, 'g1', warning.id)?.reason).toBe('spam')
    expect(getWarning(db, 'g2', warning.id)).toBeNull()
    expect(listWarnings(db, 'g1', 'u1').length).toBe(1)
    expect(deleteWarning(db, 'g2', warning.id)).toBe(false)
    expect(deleteWarning(db, 'g1', warning.id)).toBe(true)
    expect(deleteWarning(db, 'g1', warning.id)).toBe(false)
    addWarning(db, {
      guildId: 'g1',
      userId: 'u1',
      userTag: 'faku',
      moderatorId: 'm',
      moderatorTag: 'mod',
      reason: 'otra',
    })
    addWarning(db, {
      guildId: 'g1',
      userId: 'u2',
      userTag: 'otro',
      moderatorId: 'm',
      moderatorTag: 'mod',
      reason: 'ajena',
    })
    expect(deleteWarningsForUser(db, 'g1', 'u1')).toBe(1)
    expect(listWarnings(db, 'g1', 'u1').length).toBe(0)
    expect(listWarnings(db, 'g1', 'u2').length).toBe(1)
    expect(updated.ticketCounter).toBe(0)
    expect(getSettings(db, 'g1').ticketCounter).toBe(2)

    const transcript = createTranscript(db, {
      ticketId: t1.id,
      guildId: 'g1',
      channelId: 'c1',
      ticketNumber: 1,
      subject: 'Ayuda',
      fileName: 'transcript-0001-faku.html',
      html: '<html></html>',
    })
    expect(listTranscripts(db, 'g1')[0]?.id).toBe(transcript.id)
    expect(getTranscript(db, 'g1', transcript.id)?.html).toBe('<html></html>')
    expect(getTranscript(db, 'g2', transcript.id)).toBeNull()
    db.close()
  })

  test('comandos personalizados únicos por servidor', () => {
    const db = openDb(':memory:')
    createCustomCommand(db, {
      guildId: 'g1',
      name: 'reglas',
      response: 'Leé las reglas',
      embedTitle: null,
      embedDescription: null,
      embedColor: null,
      deleteTrigger: false,
      enabled: true,
    })
    expect(getCustomCommand(db, 'g1', 'reglas')?.response).toBe(
      'Leé las reglas',
    )
    expect(() =>
      createCustomCommand(db, {
        guildId: 'g1',
        name: 'reglas',
        response: 'otra',
        embedTitle: null,
        embedDescription: null,
        embedColor: null,
        deleteTrigger: false,
        enabled: true,
      }),
    ).toThrow()
    db.close()
  })

  test('roles delegados por servidor y búsqueda por rol de rango', () => {
    const db = openDb(':memory:')
    const jean = createDelegatedRole(db, {
      guildId: 'g1',
      granterRoleId: 'role-jean',
      grantedRoleId: 'role-amigo-jean',
    })
    createDelegatedRole(db, {
      guildId: 'g2',
      granterRoleId: 'role-jean',
      grantedRoleId: 'role-amigo-jean',
    })
    expect(listDelegatedRoles(db, 'g1')).toHaveLength(1)
    expect(
      listDelegatedRolesForGranterRoles(db, 'g1', ['role-otro', 'role-jean']),
    ).toEqual([jean])
    expect(
      listDelegatedRolesForGranterRoles(db, 'g1', ['role-otro']),
    ).toHaveLength(0)
    expect(deleteDelegatedRole(db, 'g1', jean.id)).toBe(true)
    expect(deleteDelegatedRole(db, 'g1', jean.id)).toBe(false)
    expect(listDelegatedRoles(db, 'g1')).toHaveLength(0)
    db.close()
  })

  test('estado OAuth se consume una sola vez y vence', () => {
    const db = openDb(':memory:')
    createOAuthState(db, 'state-ok')
    expect(consumeOAuthState(db, 'state-ok')).toBe(true)
    expect(consumeOAuthState(db, 'state-ok')).toBe(false)
    createOAuthState(db, 'state-vencido', -1000)
    expect(consumeOAuthState(db, 'state-vencido')).toBe(false)
    expect(consumeOAuthState(db, 'state-inexistente')).toBe(false)
    db.close()
  })
})
