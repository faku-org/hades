import { MessageFlags, type ChatInputCommandInteraction } from 'discord.js'
import { listDelegatedRolesForGranterRoles } from '@hades/core'
import { db, errorMessage, logActivity, userTag } from './runtime.ts'

async function replyEphemeral(
  interaction: ChatInputCommandInteraction,
  content: string,
): Promise<void> {
  await interaction.reply({ content, flags: MessageFlags.Ephemeral })
}

/**
 * `/amigo dar|quitar`: quien tiene un rol de rango configurado puede dar o
 * quitar su rol de amigo. Nunca asigna roles que estén por encima de Hades.
 */
export async function handleDelegatedRoleCommand(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const guild = interaction.guild
  if (!guild) {
    await replyEphemeral(
      interaction,
      'Este comando solo funciona dentro de un servidor.',
    )
    return
  }
  const action = interaction.options.getSubcommand(true)
  const actor = await guild.members.fetch(interaction.user.id).catch(() => null)
  if (!actor) {
    await replyEphemeral(
      interaction,
      'No pude verificar tu membresía en el servidor.',
    )
    return
  }
  const mappings = listDelegatedRolesForGranterRoles(db, guild.id, [
    ...actor.roles.cache.keys(),
  ])
  if (mappings.length === 0) {
    await replyEphemeral(
      interaction,
      'No tenés un rango configurado para dar roles de amigo.',
    )
    return
  }

  const targetUser = interaction.options.getUser('usuario', true)
  if (targetUser.bot) {
    await replyEphemeral(interaction, 'No puedo darle roles a un bot.')
    return
  }
  const target = await guild.members.fetch(targetUser.id).catch(() => null)
  if (!target) {
    await replyEphemeral(interaction, 'Ese usuario no está en el servidor.')
    return
  }

  const add = action === 'dar'
  const grant = add ? 'dar' : 'quitar'
  const botHighest = guild.members.me?.roles.highest.position ?? -1
  const changed: string[] = []
  const unchanged: string[] = []
  const errors: string[] = []

  for (const mapping of mappings) {
    const role =
      guild.roles.cache.get(mapping.grantedRoleId) ??
      (await guild.roles.fetch(mapping.grantedRoleId).catch(() => null))
    if (!role || role.managed || role.id === guild.id) {
      errors.push(`El rol configurado ya no está disponible.`)
      continue
    }
    if (role.position >= botHighest) {
      errors.push(
        `No puedo gestionar @${role.name}: está por encima de mi rol.`,
      )
      continue
    }
    const hasRole = target.roles.cache.has(role.id)
    try {
      if (add && !hasRole) {
        await target.roles.add(role, 'Rol de amigo (Hades)')
        changed.push(`@${role.name}`)
      } else if (add) {
        unchanged.push(`@${role.name}`)
      } else if (!add && hasRole) {
        await target.roles.remove(role, 'Rol de amigo (Hades)')
        changed.push(`@${role.name}`)
      } else {
        unchanged.push(`@${role.name}`)
      }
    } catch (error) {
      errors.push(`No pude ${grant} @${role.name}: ${errorMessage(error)}`)
    }
  }

  if (changed.length > 0) {
    logActivity(
      guild.id,
      add ? 'delegated_role_granted' : 'delegated_role_revoked',
      { id: interaction.user.id, tag: userTag(interaction.user) },
      add
        ? `Le dio ${changed.join(', ')} a ${userTag(targetUser)}`
        : `Le quitó ${changed.join(', ')} a ${userTag(targetUser)}`,
    )
  }

  const lines: string[] = []
  if (changed.length > 0) {
    lines.push(
      add
        ? `Listo: le di ${changed.join(', ')} a <@${targetUser.id}>.`
        : `Listo: le quité ${changed.join(', ')} a <@${targetUser.id}>.`,
    )
  }
  if (unchanged.length > 0) {
    lines.push(
      add
        ? `Ya tenía ${unchanged.join(', ')}.`
        : `No tenía ${unchanged.join(', ')}.`,
    )
  }
  lines.push(...errors)
  await replyEphemeral(interaction, lines.join('\n'))
}
