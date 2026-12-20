import {
  type ColorResolvable,
  EmbedBuilder,
  type Guild,
  type GuildMember,
  PermissionFlagsBits,
} from 'discord.js'
import {
  addActivity,
  type Db,
  getSettings,
  type GuildSettings,
  openDb,
} from '@hades/core'

export const db: Db = openDb(process.env.DATABASE_PATH ?? './data/hades.db')

export const COLORS = {
  accent: 0xb7f36b as ColorResolvable,
  danger: 0xff6b6b as ColorResolvable,
  warning: 0xf4c152 as ColorResolvable,
  info: 0x8ecbff as ColorResolvable,
  neutral: 0x9aa8a0 as ColorResolvable,
}

export function logActivity(
  guildId: string | null | undefined,
  type: string,
  actor: { id: string; tag: string } | null,
  summary: string,
): void {
  if (!guildId) return
  try {
    addActivity(db, {
      guildId,
      type,
      actorId: actor?.id ?? null,
      actorTag: actor?.tag ?? null,
      summary,
    })
  } catch (error) {
    console.error('[bot] No se pudo registrar la actividad:', error)
  }
}

export async function sendLogEmbed(
  guild: Guild,
  embed: EmbedBuilder,
): Promise<void> {
  try {
    const settings = getSettings(db, guild.id)
    if (!settings.logChannelId) return
    const channel = await guild.channels
      .fetch(settings.logChannelId)
      .catch(() => null)
    if (channel && channel.isTextBased() && 'send' in channel) {
      await channel.send({ embeds: [embed] })
    }
  } catch (error) {
    console.warn('[bot] No se pudo enviar el embed de registro:', error)
  }
}

export function isStaff(member: GuildMember, settings: GuildSettings): boolean {
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true
  if (member.permissions.has(PermissionFlagsBits.ManageGuild)) return true
  return settings.ticketStaffRoleId
    ? member.roles.cache.has(settings.ticketStaffRoleId)
    : false
}

export function userTag(user: {
  username: string
  discriminator?: string | null
}): string {
  if (user.discriminator && user.discriminator !== '0')
    return `${user.username}#${user.discriminator}`
  return user.username
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

export function modLogEmbed(input: {
  title: string
  color: ColorResolvable
  fields: { name: string; value: string; inline?: boolean }[]
  description?: string
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(input.title)
    .setColor(input.color)
    .setTimestamp()
  if (input.description) embed.setDescription(input.description)
  embed.addFields(
    input.fields.map((field) => ({
      ...field,
      value: field.value.slice(0, 1024) || '—',
    })),
  )
  return embed
}
