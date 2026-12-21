import { describe, expect, test } from 'bun:test'
import { listEventLogs, updateSettings } from '@hades/core'
import { db } from './setup.ts'
import { createFakeGuild, createRole, createUser } from './fakeDiscord.ts'

const welcome = await import('../src/welcome.ts')
const logs = await import('../src/logs.ts')

describe('bienvenida, despedida y autoroles', () => {
  test('saluda con placeholders, asigna autorol y se despide', async () => {
    const bundle = createFakeGuild({
      id: 'guild-welcome',
      name: 'Comunidad',
      memberCount: 42,
    })
    const welcomeChannel = bundle.addTextChannel({ id: 'chan-welcome' })
    const goodbyeChannel = bundle.addTextChannel({ id: 'chan-goodbye' })
    bundle.addBot({ highestPosition: 50 })
    const autoRole = createRole({
      id: 'role-auto',
      name: 'Invitado',
      position: 5,
    })
    bundle.addRole(autoRole)
    const guild = bundle.guild
    updateSettings(db, guild.id, {
      welcomeEnabled: true,
      welcomeChannelId: welcomeChannel.id,
      welcomeMessage:
        '¡Hola {user} ({username})! Sos parte de {server}, somos {count}.',
      welcomeImageUrl: 'https://example.test/welcome.png',
      welcomeColor: '#00ff00',
      goodbyeEnabled: true,
      goodbyeChannelId: goodbyeChannel.id,
      goodbyeMessage: 'Chau {username} de {server}.',
      goodbyeColor: '#ff0000',
      autoRoleIds: [autoRole.id],
    })
    const user = createUser({ id: 'welcome-user', username: 'sofia' })
    const member = bundle.addMember({
      id: user.id,
      username: user.username,
    })

    await welcome.handleGuildMemberAdd(member as never)
    expect(member.roles.cache.has(autoRole.id)).toBe(true)
    expect(member.addedRoles).toContain(autoRole.id)
    expect(welcomeChannel.sent.length).toBe(1)
    expect(String(welcomeChannel.sent[0]?.content)).toContain(`<@${user.id}>`)
    expect(String(welcomeChannel.sent[0]?.content)).toContain('sofia')
    expect(String(welcomeChannel.sent[0]?.content)).toContain('Comunidad')
    const welcomeEmbed = welcomeChannel.sent[0]!.embeds[0] as {
      toJSON: () => Record<string, unknown>
    }
    const welcomeJson = welcomeEmbed.toJSON()
    expect(welcomeJson.title).toBe('¡Bienvenido/a!')
    expect(String(welcomeJson.description)).toContain(`<@${user.id}>`)
    expect(String(welcomeJson.description)).toContain('42')
    expect(welcomeJson.color).toBe(0x00ff00)
    expect(welcomeJson.image).toEqual({
      url: 'https://example.test/welcome.png',
    })

    const botMember = bundle.addMember({
      id: 'bot-join',
      username: 'OtroBot',
      bot: true,
    })
    await welcome.handleGuildMemberAdd(botMember as never)
    expect(welcomeChannel.sent.length).toBe(1)
    expect(botMember.addedRoles.length).toBe(0)

    await welcome.handleGuildMemberRemove(member as never)
    expect(goodbyeChannel.sent.length).toBe(1)
    const goodbyeEmbed = goodbyeChannel.sent[0]!.embeds[0] as {
      toJSON: () => Record<string, unknown>
    }
    const goodbyeJson = goodbyeEmbed.toJSON()
    expect(String(goodbyeJson.description)).toContain('sofia')
    expect(String(goodbyeJson.description)).toContain('Comunidad')
    expect(goodbyeJson.color).toBe(0xff0000)
  })
})

describe('registro de eventos', () => {
  test('guarda eventos y envía embeds al canal de logs', async () => {
    const bundle = createFakeGuild({ id: 'guild-logs', name: 'Logs' })
    const logChannel = bundle.addTextChannel({ id: 'chan-log' })
    const guild = bundle.guild
    updateSettings(db, guild.id, {
      logChannelId: logChannel.id,
      eventLogsEnabled: true,
    })
    const user = createUser({ id: 'log-user', username: 'luca' })
    const member = bundle.addMember({ id: user.id, username: user.username })

    await logs.handleGuildMemberAdd(member as never)
    expect(listEventLogs(db, guild.id).map((entry) => entry.type)).toContain(
      'member_join',
    )
    expect(logChannel.sent.length).toBe(1)

    const baseMessage = {
      guild,
      channelId: 'chan-text',
      author: user,
      partial: false,
    }
    await logs.handleMessageUpdate(
      { ...baseMessage, content: 'hola' } as never,
      { ...baseMessage, content: 'hola editado' } as never,
    )
    const edit = listEventLogs(db, guild.id, { type: 'message_edit' })[0]
    expect(edit).toBeDefined()
    expect(edit?.details).toContain('editado')
    expect(logChannel.sent.length).toBe(2)

    await logs.handleMessageUpdate(
      { ...baseMessage, content: 'igual' } as never,
      { ...baseMessage, content: 'igual' } as never,
    )
    const botUser = createUser({ id: 'bot-msg', username: 'bot', bot: true })
    await logs.handleMessageUpdate(
      { ...baseMessage, author: botUser, content: 'a' } as never,
      { ...baseMessage, author: botUser, content: 'b' } as never,
    )
    await logs.handleMessageUpdate(
      { ...baseMessage, guild: null, content: 'a' } as never,
      { ...baseMessage, guild: null, content: 'b' } as never,
    )
    expect(listEventLogs(db, guild.id, { type: 'message_edit' }).length).toBe(1)

    await logs.handleMessageDelete({
      ...baseMessage,
      content: 'contenido secreto',
    } as never)
    const deleted = listEventLogs(db, guild.id, {
      type: 'message_delete',
    })[0]
    expect(deleted?.details).toContain('contenido secreto')
    expect(deleted?.summary).toContain(user.username)
    expect(logChannel.sent.length).toBe(3)

    const roleA = createRole({ id: 'role-a', name: 'A' })
    const roleB = createRole({ id: 'role-b', name: 'B' })
    await logs.handleGuildMemberUpdate(
      {
        id: member.id,
        guild,
        user,
        roles: { cache: new Map([[roleA.id, roleA]]) },
      } as never,
      {
        id: member.id,
        guild,
        user,
        roles: { cache: new Map([[roleB.id, roleB]]) },
      } as never,
    )
    const rolesUpdate = listEventLogs(db, guild.id, {
      type: 'roles_update',
    })[0]
    expect(rolesUpdate?.details).toContain(roleA.id)
    expect(rolesUpdate?.details).toContain(roleB.id)
    await logs.handleGuildMemberUpdate(
      {
        id: member.id,
        guild,
        user,
        roles: { cache: new Map([[roleB.id, roleB]]) },
      } as never,
      {
        id: member.id,
        guild,
        user,
        roles: { cache: new Map([[roleB.id, roleB]]) },
      } as never,
    )
    expect(listEventLogs(db, guild.id, { type: 'roles_update' }).length).toBe(1)
    expect(logChannel.sent.length).toBe(4)
  })
})
