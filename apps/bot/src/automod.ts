import { EmbedBuilder, type AutoModerationActionExecution } from 'discord.js'
import { COLORS, db, logActivity, sendLogEmbed, userTag } from './runtime.ts'
import { getSettings } from '@hades/core'

export async function handleAutoModExecution(
  execution: AutoModerationActionExecution,
): Promise<void> {
  try {
    const guild = execution.guild
    const rule =
      execution.autoModerationRule ??
      (await guild.autoModerationRules
        .fetch(execution.ruleId)
        .catch(() => null))
    const ruleName = rule?.name ?? 'Regla de AutoMod'
    let target = execution.member?.user
    if (!target)
      target = await guild.client.users
        .fetch(execution.userId)
        .catch(() => undefined)
    const tag = target ? userTag(target) : execution.userId
    const channel = execution.channelId
      ? `<#${execution.channelId}>`
      : 'un canal'

    logActivity(
      guild.id,
      'automod_caught',
      null,
      `AutoMod bloqueó un mensaje de ${tag} en ${channel} (regla: ${ruleName})`,
    )

    const settings = getSettings(db, guild.id)
    const logChannelId = settings.automodAlertChannelId || settings.logChannelId
    if (!logChannelId) return
    const logChannel = await guild.channels
      .fetch(logChannelId)
      .catch(() => null)
    if (!logChannel || !logChannel.isTextBased() || !('send' in logChannel))
      return
    const embed = new EmbedBuilder()
      .setTitle('AutoMod · Acción ejecutada')
      .setColor(COLORS.warning)
      .addFields(
        {
          name: 'Usuario',
          value: target ? `<@${target.id}> (${tag})` : tag,
          inline: true,
        },
        { name: 'Canal', value: channel, inline: true },
        { name: 'Regla', value: ruleName, inline: false },
      )
      .setTimestamp()
    if (execution.matchedKeyword) {
      embed.addFields({
        name: 'Palabra detectada',
        value: execution.matchedKeyword.slice(0, 1024),
      })
    }
    const preview = execution.matchedContent ?? execution.content
    if (preview)
      embed.addFields({ name: 'Contenido', value: preview.slice(0, 1024) })
    await logChannel.send({ embeds: [embed] }).catch(() => undefined)
  } catch (error) {
    console.warn('[bot] Error procesando AutoMod:', error)
  }
}
