import { describe, expect, test } from 'bun:test'
import { addReactionRole, createDelegatedRole, listActivity } from '@hades/core'
import { db } from './setup.ts'
import {
  createChatInputInteraction,
  createFakeGuild,
  createRole,
  createUser,
} from './fakeDiscord.ts'

const { onReactionAdd, onReactionRemove } =
  await import('../src/reactionRoles.ts')
const { handleChatInput } = await import('../src/commands.ts')

describe('roles por reacción', () => {
  test('agrega y quita el rol según la reacción', async () => {
    const bundle = createFakeGuild({ id: 'guild-rr', name: 'Roles' })
    bundle.addBot({ highestPosition: 50 })
    const role = createRole({ id: 'role-rr', name: 'Verificado', position: 5 })
    bundle.addRole(role)
    const guild = bundle.guild
    addReactionRole(db, {
      guildId: guild.id,
      channelId: 'chan-rr',
      messageId: 'msg-rr',
      emoji: '✅',
      label: 'Verificado',
      roleIds: [role.id],
    })
    const user = createUser({ id: 'member-rr', username: 'ana' })
    const member = bundle.addMember({ id: user.id, username: user.username })
    const reaction = {
      partial: false,
      emoji: { name: '✅', id: null, animated: false },
      message: {
        id: 'msg-rr',
        guild,
        partial: false,
        fetch: async () => reaction.message,
      },
      fetch: async () => reaction,
    }

    await onReactionAdd(reaction as never, user as never)
    expect(member.roles.cache.has(role.id)).toBe(true)
    expect(member.addedRoles).toContain(role.id)

    await onReactionRemove(reaction as never, user as never)
    expect(member.roles.cache.has(role.id)).toBe(false)
    expect(member.removedRoles).toContain(role.id)
  })
})

describe('/amigo', () => {
  test('da el rol de amigo si el actor tiene rango', async () => {
    const bundle = createFakeGuild({ id: 'guild-amigo', name: 'Amigos' })
    bundle.addBot({ highestPosition: 50 })
    const granterRole = createRole({ id: 'rango', position: 10 })
    const grantedRole = createRole({
      id: 'amigo',
      name: 'Amigo',
      position: 5,
    })
    bundle.addRole(granterRole)
    bundle.addRole(grantedRole)
    const guild = bundle.guild
    createDelegatedRole(db, {
      guildId: guild.id,
      granterRoleId: granterRole.id,
      grantedRoleId: grantedRole.id,
    })
    const actorUser = createUser({ id: 'actor-amigo', username: 'rango' })
    bundle.addMember({
      id: actorUser.id,
      username: actorUser.username,
      roles: [granterRole],
    })
    const targetUser = createUser({ id: 'target-amigo', username: 'nuevo' })
    const target = bundle.addMember({
      id: targetUser.id,
      username: targetUser.username,
    })
    const interaction = createChatInputInteraction({
      commandName: 'amigo',
      guild,
      user: actorUser,
      subcommand: 'dar',
      users: { usuario: targetUser },
    })

    await handleChatInput(interaction as never)
    expect(target.roles.cache.has(grantedRole.id)).toBe(true)
    expect(target.addedRoles).toContain(grantedRole.id)
    expect(String(interaction.replies[0]?.content)).toContain('Listo')
    expect(
      listActivity(db, guild.id).some(
        (a) => a.type === 'delegated_role_granted',
      ),
    ).toBe(true)
  })

  test('niega el rol si el actor no tiene rango configurado', async () => {
    const bundle = createFakeGuild({ id: 'guild-amigo-deny', name: 'Amigos' })
    bundle.addBot({ highestPosition: 50 })
    const grantedRole = createRole({ id: 'amigo-2', position: 5 })
    bundle.addRole(grantedRole)
    const guild = bundle.guild
    const actorUser = createUser({ id: 'actor-sin-rango', username: 'pepe' })
    bundle.addMember({ id: actorUser.id, username: actorUser.username })
    const targetUser = createUser({ id: 'target-2', username: 'otro' })
    const target = bundle.addMember({
      id: targetUser.id,
      username: targetUser.username,
    })
    const interaction = createChatInputInteraction({
      commandName: 'amigo',
      guild,
      user: actorUser,
      subcommand: 'dar',
      users: { usuario: targetUser },
    })

    await handleChatInput(interaction as never)
    expect(String(interaction.replies[0]?.content)).toContain(
      'No tenés un rango configurado',
    )
    expect(target.roles.cache.has(grantedRole.id)).toBe(false)
  })
})
