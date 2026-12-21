import {
  EmbedBuilder,
  type GuildMember,
  type PartialGuildMember,
} from 'discord.js'
import { getSettings, hexToInt } from '@hades/core'
import { db, errorMessage } from './runtime.ts'

export interface PlaceholderVars {
  userId: string
  username: string
  server: string
  count: number
}

export function renderPlaceholders(
  template: string,
  vars: PlaceholderVars,
): string {
  return template
    .replaceAll('{user}', `<@${vars.userId}>`)
    .replaceAll('{username}', vars.username)
    .replaceAll('{server}', vars.server)
    .replaceAll('{count}', String(vars.count))
}

export async function handleGuildMemberAdd(member: GuildMember): Promise<void> {
  if (member.user?.bot) return
  const guild = member.guild
  if (!guild) return
  const settings = getSettings(db, guild.id)

  if (settings.autoRoleIds.length > 0) {
    const botHighest = guild.members.me?.roles.highest.position ?? -1
    for (const roleId of settings.autoRoleIds) {
      try {
        const role =
          guild.roles.cache.get(roleId) ??
          (await guild.roles.fetch(roleId).catch(() => null))
        if (!role || role.managed || role.id === guild.id) continue
        if (role.position >= botHighest) {
          console.warn(
            `[bot] No puedo asignar el rol automático ${role.name}: está por encima de mi rol.`,
          )
          continue
        }
        if (!member.roles.cache.has(role.id)) {
          await member.roles.add(role, 'Rol automático (Hades)')
        }
      } catch (error) {
        console.warn(
          `[bot] No se pudo asignar el rol automático ${roleId}:`,
          errorMessage(error),
        )
      }
    }
  }

  if (!settings.welcomeEnabled || !settings.welcomeChannelId) return
  const channel = await guild.channels
    .fetch(settings.welcomeChannelId)
    .catch(() => null)
  if (!channel || !channel.isTextBased() || !('send' in channel)) return

  const rendered = renderPlaceholders(settings.welcomeMessage, {
    userId: member.id,
    username: member.user?.username ?? member.displayName ?? 'amigo',
    server: guild.name,
    count: guild.memberCount,
  })
  const embed = new EmbedBuilder()
    .setTitle('¡Bienvenido/a!')
    .setDescription(rendered.slice(0, 4096))
    .setColor(hexToInt(settings.welcomeColor) ?? 0xb7f36b)
  if (settings.welcomeImageUrl) embed.setImage(settings.welcomeImageUrl)
  try {
    await channel.send({
      content: rendered.slice(0, 2000),
      embeds: [embed],
      allowedMentions: { users: [member.id] },
    })
  } catch (error) {
    console.warn(
      '[bot] No se pudo enviar el mensaje de bienvenida:',
      errorMessage(error),
    )
  }
}

export async function handleGuildMemberRemove(
  member: GuildMember | PartialGuildMember,
): Promise<void> {
  if (member.user?.bot) return
  const guild = member.guild
  if (!guild) return
  const settings = getSettings(db, guild.id)
  if (!settings.goodbyeEnabled || !settings.goodbyeChannelId) return
  const channel = await guild.channels
    .fetch(settings.goodbyeChannelId)
    .catch(() => null)
  if (!channel || !channel.isTextBased() || !('send' in channel)) return

  const rendered = renderPlaceholders(settings.goodbyeMessage, {
    userId: member.id,
    username: member.user?.username ?? member.displayName ?? 'amigo',
    server: guild.name,
    count: guild.memberCount,
  })
  const embed = new EmbedBuilder()
    .setTitle('¡Hasta luego!')
    .setDescription(rendered.slice(0, 4096))
    .setColor(hexToInt(settings.goodbyeColor) ?? 0xff8585)
  if (settings.goodbyeImageUrl) embed.setImage(settings.goodbyeImageUrl)
  try {
    await channel.send({ embeds: [embed] })
  } catch (error) {
    console.warn(
      '[bot] No se pudo enviar el mensaje de despedida:',
      errorMessage(error),
    )
  }
}
