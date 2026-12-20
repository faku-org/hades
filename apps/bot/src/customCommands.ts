import { EmbedBuilder, type Message } from 'discord.js'
import {
  getCustomCommand,
  getSettings,
  hexToInt,
  renderCustomCommand,
} from '@hades/core'
import { db, errorMessage } from './runtime.ts'

export async function handleCustomCommand(
  message: Message<true>,
): Promise<void> {
  if (message.author.bot || !message.guild) return
  const settings = getSettings(db, message.guild.id)
  const prefix = settings.commandPrefix || '!'
  if (!message.content.startsWith(prefix)) return
  const first = message.content.slice(prefix.length).trim().split(/\s+/)[0]
  if (!first) return
  const command = getCustomCommand(db, message.guild.id, first.toLowerCase())
  if (!command || !command.enabled) return
  if (command.deleteTrigger) await message.delete().catch(() => undefined)

  const text = renderCustomCommand(command.response, {
    user: `<@${message.author.id}>`,
    userId: message.author.id,
    username: message.author.username,
    server: message.guild.name,
    count: message.guild.memberCount,
    channel: `<#${message.channelId}>`,
  })

  const payload: {
    content?: string
    embeds?: EmbedBuilder[]
    allowedMentions: { parse: ('users' | 'roles')[]; repliedUser: false }
  } = {
    content: text || undefined,
    allowedMentions: { parse: ['users'], repliedUser: false },
  }

  if (command.embedTitle || command.embedDescription) {
    const embed = new EmbedBuilder().setColor(
      hexToInt(command.embedColor ?? '') ?? 0xb7f36b,
    )
    if (command.embedTitle) embed.setTitle(command.embedTitle.slice(0, 256))
    if (command.embedDescription) {
      embed.setDescription(
        renderCustomCommand(command.embedDescription, {
          user: `<@${message.author.id}>`,
          userId: message.author.id,
          username: message.author.username,
          server: message.guild.name,
          count: message.guild.memberCount,
          channel: `<#${message.channelId}>`,
        }).slice(0, 4096),
      )
    }
    payload.embeds = [embed]
  }

  if (!payload.content && !payload.embeds) return
  try {
    await message.channel.send(payload)
  } catch (error) {
    console.warn(
      '[bot] No se pudo responder el comando personalizado:',
      errorMessage(error),
    )
  }
}
