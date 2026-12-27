import { describe, expect, test } from 'bun:test'
import { addWarning, listActivity, listWarnings } from '@hades/core'
import { db } from './setup.ts'
import {
  createChatInputInteraction,
  createFakeGuild,
  createUser,
} from './fakeDiscord.ts'

const { handleChatInput } = await import('../src/commands.ts')

function setup(guildId: string) {
  const bundle = createFakeGuild({ id: guildId, name: 'Moderación' })
  bundle.addBot({ highestPosition: 50 })
  const actorUser = createUser({ id: `${guildId}-mod`, username: 'mod' })
  bundle.addMember({ id: actorUser.id, username: actorUser.username })
  const targetUser = createUser({ id: `${guildId}-user`, username: 'ana' })
  bundle.addMember({ id: targetUser.id, username: targetUser.username })
  return { guild: bundle.guild, actorUser, targetUser }
}

function addTestWarning(guildId: string, userId: string, reason: string) {
  return addWarning(db, {
    guildId,
    userId,
    userTag: 'ana#0001',
    moderatorId: 'mod-1',
    moderatorTag: 'mod',
    reason,
  })
}

describe('/unwarn', () => {
  test('quita una advertencia por ID sin tocar las demás', async () => {
    const { guild, actorUser, targetUser } = setup('guild-unwarn-one')
    const first = addTestWarning(guild.id, targetUser.id, 'spam')
    const second = addTestWarning(guild.id, targetUser.id, 'insulto')
    addTestWarning(guild.id, 'otro-user', 'ajena')

    const interaction = createChatInputInteraction({
      commandName: 'unwarn',
      guild,
      user: actorUser,
      users: { usuario: targetUser },
      integers: { id: first.id },
    })
    await handleChatInput(interaction as never)

    const left = listWarnings(db, guild.id, targetUser.id)
    expect(left.map((w) => w.id)).toEqual([second.id])
    expect(String(interaction.replies[0]?.content)).toContain('Le quité 1')
    expect(
      listActivity(db, guild.id).some((a) =>
        a.summary?.includes(`Advertencia #${first.id} quitada`),
      ),
    ).toBe(true)
  })

  test('sin ID quita todas las advertencias del usuario', async () => {
    const { guild, actorUser, targetUser } = setup('guild-unwarn-all')
    addTestWarning(guild.id, targetUser.id, 'spam')
    addTestWarning(guild.id, targetUser.id, 'insulto')
    addTestWarning(guild.id, 'otro-user-all', 'ajena')

    const interaction = createChatInputInteraction({
      commandName: 'unwarn',
      guild,
      user: actorUser,
      users: { usuario: targetUser },
    })
    await handleChatInput(interaction as never)

    expect(listWarnings(db, guild.id, targetUser.id)).toHaveLength(0)
    expect(listWarnings(db, guild.id, 'otro-user-all')).toHaveLength(1)
    expect(String(interaction.replies[0]?.content)).toContain('Le quité 2')
  })

  test('rechaza un ID de otra persona y avisa si no hay advertencias', async () => {
    const { guild, actorUser, targetUser } = setup('guild-unwarn-invalid')
    const other = addTestWarning(guild.id, 'duenio-ajeno', 'ajena')

    const wrongId = createChatInputInteraction({
      commandName: 'unwarn',
      guild,
      user: actorUser,
      users: { usuario: targetUser },
      integers: { id: other.id },
    })
    await handleChatInput(wrongId as never)
    expect(listWarnings(db, guild.id, 'duenio-ajeno')).toHaveLength(1)
    expect(String(wrongId.replies[0]?.content)).toContain(
      'no tiene una advertencia',
    )

    const empty = createChatInputInteraction({
      commandName: 'unwarn',
      guild,
      user: actorUser,
      users: { usuario: targetUser },
    })
    await handleChatInput(empty as never)
    expect(String(empty.replies[0]?.content)).toContain(
      'no tiene advertencias registradas',
    )
  })
})
