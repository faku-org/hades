import type {
  MessageReaction,
  PartialMessageReaction,
  PartialUser,
  User,
} from 'discord.js'
import { emojiKeyFromParts, getReactionRole } from '@hades/core'
import { db } from './runtime.ts'

async function resolveReaction(
  reaction: MessageReaction | PartialMessageReaction,
): Promise<MessageReaction | null> {
  try {
    const full = reaction.partial ? await reaction.fetch() : reaction
    if (full.message.partial) await full.message.fetch()
    return full
  } catch (error) {
    console.warn('[bot] No se pudo resolver la reacción:', error)
    return null
  }
}

async function applyRole(
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
  add: boolean,
): Promise<void> {
  if (user.bot) return
  const full = await resolveReaction(reaction)
  if (!full) return
  const guild = full.message.guild
  if (!guild) return
  const key = emojiKeyFromParts(
    full.emoji.name,
    full.emoji.id,
    Boolean(full.emoji.animated),
  )
  const mapping = getReactionRole(db, guild.id, full.message.id, key)
  if (!mapping) return
  try {
    const member = await guild.members.fetch(user.id)
    const role =
      guild.roles.cache.get(mapping.roleId) ??
      (await guild.roles.fetch(mapping.roleId).catch(() => null))
    if (!role || role.managed || role.id === guild.id) return
    if (role.position >= guild.members.me!.roles.highest.position) {
      console.warn(
        `[bot] No puedo asignar el rol ${role.name}: está por encima de mi rol.`,
      )
      return
    }
    if (add && !member.roles.cache.has(role.id)) {
      await member.roles.add(role, 'Rol por reacción (Hades)')
    } else if (!add && member.roles.cache.has(role.id)) {
      await member.roles.remove(role, 'Rol por reacción (Hades)')
    }
  } catch (error) {
    console.warn('[bot] No se pudo actualizar el rol por reacción:', error)
  }
}

export async function onReactionAdd(
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
): Promise<void> {
  await applyRole(reaction, user, true)
}

export async function onReactionRemove(
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
): Promise<void> {
  await applyRole(reaction, user, false)
}
