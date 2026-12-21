import type {
  ColorResolvable,
  Guild,
  GuildMember,
  Message,
  PartialGuildMember,
  PartialMessage,
} from 'discord.js'
import { addEventLog, getSettings } from '@hades/core'
import { COLORS, db, modLogEmbed, sendLogEmbed, userTag } from './runtime.ts'

function snippet(text: string | null | undefined, max = 300): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim()
  if (!clean) return '(vacío)'
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

interface LogEventInput {
  guild: Guild
  type: string
  actorId?: string | null
  actorTag?: string | null
  targetId?: string | null
  targetTag?: string | null
  channelId?: string | null
  summary: string
  details?: string | null
  embedTitle: string
  embedColor: ColorResolvable
  embedFields: { name: string; value: string; inline?: boolean }[]
}

async function logEvent(input: LogEventInput): Promise<void> {
  const { guild } = input
  addEventLog(db, {
    guildId: guild.id,
    type: input.type,
    actorId: input.actorId ?? null,
    actorTag: input.actorTag ?? null,
    targetId: input.targetId ?? null,
    targetTag: input.targetTag ?? null,
    channelId: input.channelId ?? null,
    summary: input.summary,
    details: input.details ?? null,
  })
  const settings = getSettings(db, guild.id)
  if (!settings.eventLogsEnabled) return
  try {
    const embed = modLogEmbed({
      title: input.embedTitle,
      color: input.embedColor,
      fields: input.embedFields,
      description: input.details ?? undefined,
    })
    await sendLogEmbed(guild, embed, { requireEventLogs: true })
  } catch (error) {
    console.warn('[bot] No se pudo enviar el registro de evento:', error)
  }
}

export async function handleMessageUpdate(
  oldMessage: Message | PartialMessage,
  newMessage: Message | PartialMessage,
): Promise<void> {
  const guild = newMessage.guild
  if (!guild) return
  if (newMessage.author?.bot) return
  const newContent = newMessage.content ?? ''
  let oldContent = oldMessage.content
  if (oldContent == null && oldMessage.partial) {
    try {
      const fetched = await oldMessage.fetch()
      oldContent = fetched.content
    } catch {
      oldContent = null
    }
  }
  const before = oldContent ?? ''
  if (before === newContent) return

  const author = newMessage.author
  const tag = author ? userTag(author) : 'Desconocido'
  const channelId = newMessage.channelId ?? null
  await logEvent({
    guild,
    type: 'message_edit',
    actorId: author?.id ?? null,
    actorTag: tag,
    targetId: author?.id ?? null,
    targetTag: tag,
    channelId,
    summary: `Mensaje editado de ${tag} en ${channelId ? `<#${channelId}>` : 'un canal'}`,
    details: `Antes: ${snippet(before)}\nDespués: ${snippet(newContent)}`,
    embedTitle: 'Mensaje editado',
    embedColor: COLORS.info,
    embedFields: [
      {
        name: 'Autor',
        value: author ? `<@${author.id}> (${tag})` : tag,
        inline: true,
      },
      {
        name: 'Canal',
        value: channelId ? `<#${channelId}>` : 'Desconocido',
        inline: true,
      },
      { name: 'Antes', value: snippet(before, 1000) },
      { name: 'Después', value: snippet(newContent, 1000) },
    ],
  })
}

export async function handleMessageDelete(
  message: Message | PartialMessage,
): Promise<void> {
  const guild = message.guild
  if (!guild) return
  if (message.author?.bot) return
  const author = message.author
  const tag = author ? userTag(author) : 'Desconocido'
  const channelId = message.channelId ?? null
  const content = snippet(message.content, 500)
  await logEvent({
    guild,
    type: 'message_delete',
    targetId: author?.id ?? null,
    targetTag: tag,
    channelId,
    summary: `Mensaje eliminado de ${tag} en ${channelId ? `<#${channelId}>` : 'un canal'}`,
    details: `Contenido: ${content}`,
    embedTitle: 'Mensaje eliminado',
    embedColor: COLORS.danger,
    embedFields: [
      {
        name: 'Autor',
        value: author ? `<@${author.id}> (${tag})` : tag,
        inline: true,
      },
      {
        name: 'Canal',
        value: channelId ? `<#${channelId}>` : 'Desconocido',
        inline: true,
      },
      { name: 'Contenido', value: content },
    ],
  })
}

export async function handleGuildMemberAdd(member: GuildMember): Promise<void> {
  const guild = member.guild
  if (!guild) return
  const tag = member.user ? userTag(member.user) : member.id
  await logEvent({
    guild,
    type: 'member_join',
    targetId: member.id,
    targetTag: tag,
    summary: `${tag} se unió al servidor`,
    embedTitle: 'Nuevo miembro',
    embedColor: COLORS.accent,
    embedFields: [
      { name: 'Usuario', value: `<@${member.id}> (${tag})`, inline: true },
      { name: 'Miembros', value: String(guild.memberCount), inline: true },
    ],
  })
}

export async function handleGuildMemberRemove(
  member: GuildMember | PartialGuildMember,
): Promise<void> {
  const guild = member.guild
  if (!guild) return
  const tag = member.user ? userTag(member.user) : member.id
  await logEvent({
    guild,
    type: 'member_leave',
    targetId: member.id,
    targetTag: tag,
    summary: `${tag} salió del servidor`,
    embedTitle: 'Miembro salió',
    embedColor: COLORS.warning,
    embedFields: [
      { name: 'Usuario', value: `<@${member.id}> (${tag})`, inline: true },
      { name: 'Miembros', value: String(guild.memberCount), inline: true },
    ],
  })
}

export async function handleGuildMemberUpdate(
  oldMember: GuildMember | PartialGuildMember,
  newMember: GuildMember | PartialGuildMember,
): Promise<void> {
  const guild = newMember.guild
  if (!guild) return
  const oldRoles = oldMember.roles?.cache ?? new Map()
  const newRoles = newMember.roles?.cache ?? new Map()
  const added = [...newRoles.keys()].filter((id) => !oldRoles.has(id))
  const removed = [...oldRoles.keys()].filter((id) => !newRoles.has(id))
  if (added.length === 0 && removed.length === 0) return

  const tag = newMember.user ? userTag(newMember.user) : newMember.id
  const addedLabels = added.map((id) => `<@&${id}>`)
  const removedLabels = removed.map((id) => `<@&${id}>`)
  const detailLines: string[] = []
  if (addedLabels.length > 0)
    detailLines.push(`Agregados: ${addedLabels.join(', ')}`)
  if (removedLabels.length > 0)
    detailLines.push(`Quitados: ${removedLabels.join(', ')}`)
  const fields: { name: string; value: string }[] = []
  if (addedLabels.length > 0)
    fields.push({ name: 'Roles agregados', value: addedLabels.join(', ') })
  if (removedLabels.length > 0)
    fields.push({ name: 'Roles quitados', value: removedLabels.join(', ') })
  fields.push({ name: 'Usuario', value: `<@${newMember.id}> (${tag})` })

  await logEvent({
    guild,
    type: 'roles_update',
    targetId: newMember.id,
    targetTag: tag,
    summary: `Roles actualizados para ${tag}`,
    details: detailLines.join('\n'),
    embedTitle: 'Roles actualizados',
    embedColor: COLORS.info,
    embedFields: fields,
  })
}
