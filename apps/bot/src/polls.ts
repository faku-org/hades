import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  type ButtonInteraction,
  type Client,
  type GuildMember,
  type TextChannel,
} from 'discord.js'
import {
  closeGiveaway,
  closePoll,
  getDueGiveaways,
  getGiveaway,
  getMemberLevel,
  getPoll,
  type Giveaway,
  joinGiveaway,
  pickGiveawayWinners,
  type Poll,
  setGiveawayMessageId,
  setPollMessageId,
  togglePollVote,
} from '@hades/core'
import { COLORS, db, errorMessage, resolveGuild, userTag } from './runtime.ts'

const NUMBER_EMOJIS = [
  '1️⃣',
  '2️⃣',
  '3️⃣',
  '4️⃣',
  '5️⃣',
  '6️⃣',
  '7️⃣',
  '8️⃣',
  '9️⃣',
  '🔟',
]

function buildPollEmbed(poll: Poll, closed = false): EmbedBuilder {
  const lines = poll.options.map((option, index) => {
    const prefix = NUMBER_EMOJIS[index] ?? `${index + 1}.`
    const votes = poll.results[index]?.votes ?? 0
    const suffix = closed
      ? ` — ${votes}`
      : poll.totalVotes > 0
        ? ` — ${votes}`
        : ''
    return `${prefix} ${option}${suffix}`
  })
  const footerParts = [closed ? 'Encuesta cerrada' : 'Votá con los botones']
  if (poll.allowMultiple && !closed) footerParts.push('Podés elegir varias')
  if (poll.anonymous) footerParts.push('Anónima')
  return new EmbedBuilder()
    .setTitle(poll.question.slice(0, 256))
    .setDescription(
      `${lines.join('\n')}${lines.length ? '\n\n' : ''}${closed ? 'Resultados finales.' : 'Usá los botones para votar.'}`.slice(
        0,
        4096,
      ),
    )
    .setColor(closed ? COLORS.neutral : COLORS.accent)
    .setFooter({ text: footerParts.join(' · ') })
}

function buildGiveawayEmbed(giveaway: Giveaway, ended = false): EmbedBuilder {
  const lines: string[] = []
  if (giveaway.description) lines.push(giveaway.description)
  if (giveaway.requiredRoleId)
    lines.push(`Requiere el rol: <@&${giveaway.requiredRoleId}>`)
  if (giveaway.minLevel != null)
    lines.push(`Nivel mínimo: ${giveaway.minLevel}`)
  if (!ended) {
    const seconds = Math.floor(new Date(giveaway.endsAt).getTime() / 1000)
    if (Number.isFinite(seconds)) {
      lines.push(`Finaliza: <t:${seconds}:R> (<t:${seconds}:f>)`)
    } else {
      lines.push(`Finaliza: ${giveaway.endsAt}`)
    }
    lines.push(`Participantes: ${giveaway.entries}`)
    lines.push(`Ganadores: ${giveaway.winnersCount}`)
  } else {
    lines.push(
      giveaway.winnerIds.length > 0
        ? `Ganadores: ${giveaway.winnerIds.map((id) => `<@${id}>`).join(', ')}`
        : 'Sin participantes.',
    )
    lines.push(`Participantes: ${giveaway.entries}`)
  }
  return new EmbedBuilder()
    .setTitle(`🎉 ${giveaway.prize}`.slice(0, 256))
    .setDescription(lines.join('\n').slice(0, 4096) || null)
    .setColor(ended ? COLORS.neutral : COLORS.accent)
}

async function replyEphemeral(
  interaction: ButtonInteraction,
  content: string,
): Promise<void> {
  await interaction
    .reply({ content, flags: MessageFlags.Ephemeral })
    .catch(() => undefined)
}

async function publishPolls(client: Client): Promise<void> {
  const rows = db
    .query(
      "SELECT id FROM polls WHERE message_id IS NULL AND status = 'open' ORDER BY id ASC LIMIT 20",
    )
    .all() as { id: number }[]
  for (const row of rows) {
    const poll = getPoll(db, row.id)
    if (!poll || poll.messageId || poll.status !== 'open') continue
    try {
      const guild = await resolveGuild(client, poll.guildId)
      if (!guild) throw new Error(`Servidor no encontrado: ${poll.guildId}`)
      const channel = await guild.channels
        .fetch(poll.channelId)
        .catch(() => null)
      if (!channel || !channel.isTextBased() || !('send' in channel)) {
        throw new Error(`Canal no disponible: ${poll.channelId}`)
      }
      const buttons = poll.options.slice(0, 5).map((option, index) =>
        new ButtonBuilder()
          .setCustomId(`poll:vote:${poll.id}:${index}`)
          .setLabel((option || `Opción ${index + 1}`).slice(0, 80))
          .setStyle(ButtonStyle.Primary),
      )
      const components = buttons.length
        ? [new ActionRowBuilder<ButtonBuilder>().addComponents(...buttons)]
        : []
      const sent = await channel.send({
        embeds: [buildPollEmbed(poll)],
        components,
      })
      setPollMessageId(db, poll.id, sent.id)
    } catch (error) {
      console.warn(
        `[bot] No se pudo publicar la encuesta #${poll.id}:`,
        errorMessage(error),
      )
    }
  }
}

async function closeDuePolls(client: Client): Promise<void> {
  const nowIso = new Date().toISOString()
  const rows = db
    .query(
      "SELECT id FROM polls WHERE status = 'open' AND ends_at IS NOT NULL AND ends_at <= ? ORDER BY id ASC LIMIT 20",
    )
    .all(nowIso) as { id: number }[]
  for (const row of rows) {
    const current = getPoll(db, row.id)
    if (
      !current ||
      current.status !== 'open' ||
      !current.endsAt ||
      current.endsAt > nowIso
    )
      continue
    try {
      const closed = closePoll(db, current.id)
      if (!closed || !closed.messageId) continue
      const guild = await resolveGuild(client, closed.guildId)
      const channel = guild
        ? await guild.channels.fetch(closed.channelId).catch(() => null)
        : null
      if (!channel || !channel.isTextBased() || !('messages' in channel))
        continue
      const target = channel as TextChannel
      const message = await target.messages
        .fetch(closed.messageId)
        .catch(() => null)
      if (!message) continue
      await message
        .edit({ embeds: [buildPollEmbed(closed, true)], components: [] })
        .catch((error) => {
          console.warn(
            `[bot] No se pudo editar la encuesta cerrada #${closed.id}:`,
            errorMessage(error),
          )
        })
    } catch (error) {
      console.warn(
        `[bot] No se pudo cerrar la encuesta #${current.id}:`,
        errorMessage(error),
      )
    }
  }
}

async function publishGiveaways(client: Client): Promise<void> {
  const rows = db
    .query(
      "SELECT id FROM giveaways WHERE message_id IS NULL AND status = 'open' ORDER BY id ASC LIMIT 20",
    )
    .all() as { id: number }[]
  for (const row of rows) {
    const giveaway = getGiveaway(db, row.id)
    if (!giveaway || giveaway.messageId || giveaway.status !== 'open') continue
    try {
      const guild = await resolveGuild(client, giveaway.guildId)
      if (!guild) throw new Error(`Servidor no encontrado: ${giveaway.guildId}`)
      const channel = await guild.channels
        .fetch(giveaway.channelId)
        .catch(() => null)
      if (!channel || !channel.isTextBased() || !('send' in channel)) {
        throw new Error(`Canal no disponible: ${giveaway.channelId}`)
      }
      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`giveaway:join:${giveaway.id}`)
          .setLabel('Participar')
          .setStyle(ButtonStyle.Primary),
      )
      const sent = await channel.send({
        embeds: [buildGiveawayEmbed(giveaway)],
        components: [row],
      })
      setGiveawayMessageId(db, giveaway.id, sent.id)
    } catch (error) {
      console.warn(
        `[bot] No se pudo publicar el sorteo #${giveaway.id}:`,
        errorMessage(error),
      )
    }
  }
}

async function closeDueGiveaways(client: Client): Promise<void> {
  const due = getDueGiveaways(db)
  for (const giveaway of due) {
    try {
      const winners =
        giveaway.entries > 0 ? pickGiveawayWinners(db, giveaway.id) : []
      const closed = closeGiveaway(db, giveaway.id, winners, 'ended')
      if (!closed) continue
      const finalLine =
        winners.length > 0
          ? `Ganadores: ${winners.map((id) => `<@${id}>`).join(', ')}`
          : 'Sin participantes.'
      const guild = await resolveGuild(client, closed.guildId)
      if (!guild) continue
      const channel = await guild.channels
        .fetch(closed.channelId)
        .catch(() => null)
      if (!channel || !channel.isTextBased() || !('send' in channel)) continue
      if (closed.messageId && 'messages' in channel) {
        const target = channel as TextChannel
        try {
          const message = await target.messages.fetch(closed.messageId)
          await message.edit({
            embeds: [buildGiveawayEmbed(closed, true)],
            components: [],
          })
        } catch (error) {
          console.warn(
            `[bot] No se pudo editar el sorteo cerrado #${closed.id}:`,
            errorMessage(error),
          )
        }
      }
      await channel
        .send({
          content: `🎉 Sorteo finalizado: **${closed.prize}**\n${finalLine}`,
          allowedMentions: { users: winners },
        })
        .catch(() => undefined)
    } catch (error) {
      console.warn(
        `[bot] No se pudo cerrar el sorteo #${giveaway.id}:`,
        errorMessage(error),
      )
    }
  }
}

export async function processPollsAndGiveaways(client: Client): Promise<void> {
  await publishPolls(client)
  await closeDuePolls(client)
  await publishGiveaways(client)
  await closeDueGiveaways(client)
}

export function startPollsAndGiveaways(
  client: Client,
): ReturnType<typeof setInterval> {
  return setInterval(() => {
    void processPollsAndGiveaways(client).catch((error) => {
      console.warn(
        '[bot] Error procesando encuestas y sorteos:',
        errorMessage(error),
      )
    })
  }, 15_000)
}

export async function handlePollButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const customId = interaction.customId
  if (!customId.startsWith('poll:vote:')) return
  const [, , pollIdRaw, indexRaw] = customId.split(':')
  const pollId = Number(pollIdRaw)
  const optionIndex = Number(indexRaw)
  if (!Number.isInteger(pollId) || !Number.isInteger(optionIndex)) {
    await replyEphemeral(interaction, 'Botón de encuesta inválido.')
    return
  }
  try {
    const result = togglePollVote(db, pollId, interaction.user.id, optionIndex)
    await interaction
      .reply({
        content: result.added ? 'Voto registrado' : 'Voto quitado',
        flags: MessageFlags.Ephemeral,
      })
      .catch(() => undefined)
    const target = (
      interaction as {
        message?: {
          edit?: (options: { embeds: EmbedBuilder[] }) => Promise<unknown>
        }
      }
    ).message
    if (target?.edit) {
      await target
        .edit({ embeds: [buildPollEmbed(result.poll)] })
        .catch(() => undefined)
    }
  } catch (error) {
    const message = errorMessage(error)
    await replyEphemeral(
      interaction,
      message.includes('cerrada') ? 'La encuesta ya está cerrada.' : message,
    )
  }
}

export async function handleGiveawayButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const customId = interaction.customId
  if (!customId.startsWith('giveaway:join:')) return
  const giveawayId = Number(customId.slice('giveaway:join:'.length))
  if (!Number.isInteger(giveawayId)) {
    await replyEphemeral(interaction, 'Botón de sorteo inválido.')
    return
  }
  const giveaway = getGiveaway(db, giveawayId)
  if (!giveaway) {
    await replyEphemeral(interaction, 'El sorteo no existe.')
    return
  }
  if (giveaway.status !== 'open') {
    await replyEphemeral(interaction, 'El sorteo ya está cerrado.')
    return
  }
  const guild = interaction.guild
  if (!guild || guild.id !== giveaway.guildId) {
    await replyEphemeral(
      interaction,
      'Este sorteo no pertenece a este servidor.',
    )
    return
  }
  const userId = interaction.user.id
  const member =
    (await guild.members.fetch(userId).catch(() => null)) ??
    (interaction.member as GuildMember | null)
  if (!member) {
    await replyEphemeral(
      interaction,
      'No pude verificar tu membresía en el servidor.',
    )
    return
  }
  if (
    giveaway.requiredRoleId &&
    !member.roles.cache.has(giveaway.requiredRoleId)
  ) {
    await replyEphemeral(
      interaction,
      `Necesitás el rol <@&${giveaway.requiredRoleId}> para participar.`,
    )
    return
  }
  if (giveaway.minLevel != null) {
    const level = getMemberLevel(db, guild.id, userId)?.level ?? 0
    if (level < giveaway.minLevel) {
      await replyEphemeral(
        interaction,
        `Necesitás llegar al nivel ${giveaway.minLevel} para participar (tenés nivel ${level}).`,
      )
      return
    }
  }
  try {
    const result = joinGiveaway(
      db,
      giveawayId,
      userId,
      userTag(interaction.user),
    )
    await replyEphemeral(
      interaction,
      result.joined ? '¡Participás!' : 'Ya estás participando.',
    )
  } catch (error) {
    await replyEphemeral(interaction, errorMessage(error))
  }
}
