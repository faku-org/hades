import { describe, expect, test } from 'bun:test'
import {
  createLevelRole,
  createScheduledMessage,
  getMemberLevel,
  listScheduledMessages,
  updateSettings,
} from '@hades/core'
import { db } from './setup.ts'
import { createFakeClient, createFakeGuild, createRole } from './fakeDiscord.ts'

const { handleMessageXp } = await import('../src/levels.ts')
const { processScheduledMessages } = await import('../src/scheduler.ts')

describe('niveles y XP', () => {
  test('otorga XP, respeta cooldown, asigna rol y anuncia subida', async () => {
    const bundle = createFakeGuild({ id: 'guild-levels', name: 'Niveles' })
    const channel = bundle.addTextChannel({ id: 'chan-levels' })
    const announceChannel = bundle.addTextChannel({ id: 'chan-announce' })
    bundle.addBot({ highestPosition: 50 })
    const levelRole = createRole({
      id: 'role-lvl-1',
      name: 'Nivel 1',
      position: 5,
    })
    bundle.addRole(levelRole)
    const botMember = bundle.addMember({
      id: 'bot-xp',
      username: 'Bot',
      bot: true,
    })
    const guild = bundle.guild
    createLevelRole(db, {
      guildId: guild.id,
      level: 1,
      roleId: levelRole.id,
    })
    updateSettings(db, guild.id, {
      levelsEnabled: true,
      levelsXpMin: 100,
      levelsXpMax: 100,
      levelsCooldownSeconds: 60,
      levelsAnnounce: true,
      levelsAnnounceChannelId: announceChannel.id,
    })
    const member = bundle.addMember({
      id: 'member-xp',
      username: 'ana',
    })
    const message = {
      author: member.user,
      member,
      guild,
      channel,
      channelId: channel.id,
      content: 'hola a todos',
      inGuild: () => true,
    }

    await handleMessageXp(message as never)
    const level = getMemberLevel(db, guild.id, member.id)
    expect(level?.xp).toBe(100)
    expect(level?.level).toBe(1)
    expect(level?.messageCount).toBe(1)
    expect(member.roles.cache.has(levelRole.id)).toBe(true)
    expect(member.addedRoles).toContain(levelRole.id)
    expect(announceChannel.sent.length).toBe(1)
    expect(String(announceChannel.sent[0]?.content)).toContain(
      `<@${member.id}>`,
    )
    expect(String(announceChannel.sent[0]?.content)).toContain('nivel 1')

    await handleMessageXp(message as never)
    const afterCooldown = getMemberLevel(db, guild.id, member.id)
    expect(afterCooldown?.xp).toBe(100)
    expect(afterCooldown?.messageCount).toBe(1)

    await handleMessageXp({
      ...message,
      author: botMember.user,
      member: botMember,
    } as never)
    expect(getMemberLevel(db, guild.id, botMember.id)).toBeNull()

    await handleMessageXp({ ...message, content: '   ' } as never)
    expect(getMemberLevel(db, guild.id, member.id)?.messageCount).toBe(1)
  })
})

describe('mensajes programados', () => {
  test('envía los mensajes vencidos y marca fallidos los que no pueden enviarse', async () => {
    const bundle = createFakeGuild({ id: 'guild-sched', name: 'Agenda' })
    const channel = bundle.addTextChannel({ id: 'chan-sched' })
    const guild = bundle.guild
    const client = createFakeClient([guild])
    const past = new Date(Date.now() - 60_000).toISOString()

    const ok = createScheduledMessage(db, {
      guildId: guild.id,
      channelId: channel.id,
      content: 'Recordatorio',
      embedTitle: 'Título',
      embedDescription: 'Descripción',
      embedColor: '#ff0000',
      sendAt: past,
      createdBy: null,
      createdByTag: null,
    })
    const failed = createScheduledMessage(db, {
      guildId: guild.id,
      channelId: 'canal-inexistente',
      content: 'No va',
      embedTitle: null,
      embedDescription: null,
      embedColor: null,
      sendAt: past,
      createdBy: null,
      createdByTag: null,
    })

    await processScheduledMessages(client as never)
    expect(channel.sent.length).toBe(1)
    expect(channel.sent[0]?.content).toBe('Recordatorio')
    expect(channel.sent[0]?.embeds.length).toBe(1)
    const embed = channel.sent[0]!.embeds[0] as {
      toJSON: () => { color: number; title: string; description: string }
    }
    expect(embed.toJSON().title).toBe('Título')
    expect(embed.toJSON().description).toBe('Descripción')
    expect(embed.toJSON().color).toBe(0xff0000)

    const rows = listScheduledMessages(db, guild.id)
    expect(rows.find((row) => row.id === ok.id)?.status).toBe('sent')
    expect(rows.find((row) => row.id === failed.id)?.status).toBe('failed')
  })
})
