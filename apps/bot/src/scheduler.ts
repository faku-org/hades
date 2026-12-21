import { EmbedBuilder, type Client } from 'discord.js'
import {
  getDueScheduledMessages,
  hexToInt,
  markScheduledMessage,
} from '@hades/core'
import { db, errorMessage, resolveGuild } from './runtime.ts'

export async function processScheduledMessages(client: Client): Promise<void> {
  const due = getDueScheduledMessages(db)
  for (const item of due) {
    try {
      const guild = await resolveGuild(client, item.guildId)
      if (!guild) throw new Error(`Servidor no encontrado: ${item.guildId}`)
      const channel = await guild.channels
        .fetch(item.channelId)
        .catch(() => null)
      if (!channel || !channel.isTextBased() || !('send' in channel)) {
        throw new Error(`Canal no disponible: ${item.channelId}`)
      }
      const embeds: EmbedBuilder[] = []
      if (item.embedTitle || item.embedDescription) {
        const embed = new EmbedBuilder().setColor(
          hexToInt(item.embedColor ?? '') ?? 0xb7f36b,
        )
        if (item.embedTitle) embed.setTitle(item.embedTitle.slice(0, 256))
        if (item.embedDescription)
          embed.setDescription(item.embedDescription.slice(0, 4096))
        embeds.push(embed)
      }
      const content = item.content.trim()
      if (!content && embeds.length === 0) {
        throw new Error('El mensaje programado está vacío.')
      }
      await channel.send({
        ...(content ? { content } : {}),
        ...(embeds.length > 0 ? { embeds } : {}),
      })
      markScheduledMessage(db, item.id, 'sent')
    } catch (error) {
      console.warn(
        `[bot] No se pudo enviar el mensaje programado #${item.id}:`,
        errorMessage(error),
      )
      try {
        markScheduledMessage(db, item.id, 'failed')
      } catch (markError) {
        console.warn(
          `[bot] No se pudo marcar el mensaje programado #${item.id} como fallido:`,
          errorMessage(markError),
        )
      }
    }
  }
}

export function startScheduledMessages(
  client: Client,
): ReturnType<typeof setInterval> {
  return setInterval(() => {
    void processScheduledMessages(client).catch((error) => {
      console.warn(
        '[bot] Error enviando mensajes programados:',
        errorMessage(error),
      )
    })
  }, 15_000)
}
