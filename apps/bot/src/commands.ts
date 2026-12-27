import {
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  type Guild,
  type GuildMember,
  type InteractionReplyOptions,
  type TextChannel,
  type User,
} from 'discord.js'
import {
  addModCase,
  addWarning,
  deleteWarning,
  deleteWarningsForUser,
  formatDuration,
  getSettings,
  getWarning,
  listWarnings,
  MAX_TIMEOUT_MS,
  parseDuration,
  type ModAction,
} from '@hades/core'
import { handleDelegatedRoleCommand } from './delegatedRoles.ts'
import {
  COLORS,
  db,
  errorMessage,
  logActivity,
  modLogEmbed,
  sendLogEmbed,
  userTag,
} from './runtime.ts'

export const commandData = [
  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Banea a un miembro del servidor.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((option) =>
      option
        .setName('usuario')
        .setDescription('A quién banear')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('motivo')
        .setDescription('Motivo del baneo')
        .setRequired(true)
        .setMaxLength(400),
    )
    .addIntegerOption((option) =>
      option
        .setName('mensajes')
        .setDescription('Días de mensajes a borrar (0 a 7)')
        .setMinValue(0)
        .setMaxValue(7)
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Expulsa a un miembro del servidor.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((option) =>
      option
        .setName('usuario')
        .setDescription('A quién expulsar')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('motivo')
        .setDescription('Motivo de la expulsión')
        .setRequired(true)
        .setMaxLength(400),
    ),
  new SlashCommandBuilder()
    .setName('timeout')
    .setDescription(
      'Aísla temporalmente a un miembro (no puede escribir ni hablar).',
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((option) =>
      option
        .setName('usuario')
        .setDescription('A quién aislar')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('duracion')
        .setDescription('Duración: 10m, 2h, 1d (máximo 28 días)')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('motivo')
        .setDescription('Motivo del aislamiento')
        .setRequired(true)
        .setMaxLength(400),
    ),
  new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Quita el aislamiento temporal de un miembro.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((option) =>
      option
        .setName('usuario')
        .setDescription('A quién liberar')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('motivo')
        .setDescription('Motivo')
        .setRequired(false)
        .setMaxLength(400),
    ),
  new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Registra una advertencia para un miembro.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((option) =>
      option
        .setName('usuario')
        .setDescription('A quién advertir')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('motivo')
        .setDescription('Motivo de la advertencia')
        .setRequired(true)
        .setMaxLength(400),
    ),
  new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Muestra las advertencias de un miembro.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((option) =>
      option
        .setName('usuario')
        .setDescription('De quién ver las advertencias')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('unwarn')
    .setDescription(
      'Quita una advertencia de un miembro (o todas si no indicás ID).',
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((option) =>
      option
        .setName('usuario')
        .setDescription('A quién quitarle advertencias')
        .setRequired(true),
    )
    .addIntegerOption((option) =>
      option
        .setName('id')
        .setDescription(
          'ID de la advertencia (ver /warnings); sin ID quita todas',
        )
        .setMinValue(1)
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Borra mensajes recientes del canal.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((option) =>
      option
        .setName('cantidad')
        .setDescription('Cuántos mensajes borrar (1 a 100)')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100),
    )
    .addUserOption((option) =>
      option
        .setName('usuario')
        .setDescription('Solo borrar mensajes de este usuario')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Configura el modo lento de un canal.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addIntegerOption((option) =>
      option
        .setName('segundos')
        .setDescription('Segundos entre mensajes (0 para desactivar)')
        .setRequired(true)
        .setMinValue(0)
        .setMaxValue(21600),
    )
    .addChannelOption((option) =>
      option
        .setName('canal')
        .setDescription('Canal a modificar (por defecto, el actual)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Cierra un canal para que @everyone no pueda escribir.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption((option) =>
      option
        .setName('canal')
        .setDescription('Canal a cerrar (por defecto, el actual)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('Vuelve a abrir un canal cerrado.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption((option) =>
      option
        .setName('canal')
        .setDescription('Canal a abrir (por defecto, el actual)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Muestra información de un miembro.')
    .addUserOption((option) =>
      option
        .setName('usuario')
        .setDescription('Usuario a consultar')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('Muestra información del servidor.'),
  new SlashCommandBuilder()
    .setName('amigo')
    .setDescription('Da o quita tu rol de amigo a un miembro del servidor.')
    .addSubcommand((subcommand) =>
      subcommand
        .setName('dar')
        .setDescription('Dale tu rol de amigo a un miembro.')
        .addUserOption((option) =>
          option
            .setName('usuario')
            .setDescription('A quién darle tu rol de amigo')
            .setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('quitar')
        .setDescription('Quitale tu rol de amigo a un miembro.')
        .addUserOption((option) =>
          option
            .setName('usuario')
            .setDescription('A quién quitarle tu rol de amigo')
            .setRequired(true),
        ),
    ),
  new SlashCommandBuilder()
    .setName('ayuda')
    .setDescription('Muestra los comandos disponibles de Hades.'),
].map((command) => command.toJSON())

/* --------------------------------- helpers ---------------------------------- */

async function reply(
  interaction: ChatInputCommandInteraction,
  content: string,
  ephemeral = true,
): Promise<void> {
  const payload: InteractionReplyOptions = ephemeral
    ? { content, flags: MessageFlags.Ephemeral }
    : { content }
  if (interaction.deferred || interaction.replied)
    await interaction.followUp(payload)
  else await interaction.reply(payload)
}

async function replyEmbed(
  interaction: ChatInputCommandInteraction,
  embed: EmbedBuilder,
  ephemeral = true,
): Promise<void> {
  const payload: InteractionReplyOptions = ephemeral
    ? { embeds: [embed], flags: MessageFlags.Ephemeral }
    : { embeds: [embed] }
  if (interaction.deferred || interaction.replied)
    await interaction.followUp(payload)
  else await interaction.reply(payload)
}

async function resolveTarget(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  option = 'usuario',
): Promise<{ user: User; member: GuildMember | null }> {
  const user = interaction.options.getUser(option, true)
  const member = await guild.members.fetch(user.id).catch(() => null)
  return { user, member }
}

function hierarchyError(
  actor: GuildMember,
  target: GuildMember,
  guild: Guild,
): string | null {
  if (target.id === actor.id)
    return 'No podés aplicarte esa acción a vos mismo.'
  if (target.id === guild.members.me?.id)
    return 'No puedo aplicarme esa acción a mí mismo.'
  if (guild.ownerId === actor.id) return null
  if (target.roles.highest.position >= actor.roles.highest.position) {
    return 'No podés moderar a alguien con un rol igual o superior al tuyo.'
  }
  return null
}

function moderator(
  interaction: ChatInputCommandInteraction,
  actor: GuildMember,
) {
  return { id: actor.id, tag: userTag(interaction.user) }
}

async function registerCase(
  guild: Guild,
  input: {
    action: ModAction
    userId?: string | null
    userTag?: string | null
    moderatorId: string
    moderatorTag: string
    reason?: string | null
    durationSeconds?: number | null
  },
): Promise<void> {
  addModCase(db, {
    guildId: guild.id,
    action: input.action,
    userId: input.userId ?? null,
    userTag: input.userTag ?? null,
    moderatorId: input.moderatorId,
    moderatorTag: input.moderatorTag,
    reason: input.reason ?? null,
    durationSeconds: input.durationSeconds ?? null,
  })
  logActivity(
    guild.id,
    'mod_action',
    { id: input.moderatorId, tag: input.moderatorTag },
    summaryFor(input),
  )
}

function summaryFor(input: {
  action: ModAction
  userTag?: string | null
  reason?: string | null
  durationSeconds?: number | null
}): string {
  const target = input.userTag ? ` a ${input.userTag}` : ''
  const duration = input.durationSeconds
    ? ` por ${formatDuration(input.durationSeconds * 1000)}`
    : ''
  const suffix = input.reason ? `: ${input.reason}` : ''
  return `${labelFor(input.action)}${target}${duration}${suffix}`
}

function labelFor(action: ModAction): string {
  switch (action) {
    case 'ban':
      return 'Ban'
    case 'kick':
      return 'Expulsión'
    case 'timeout':
      return 'Aislamiento'
    case 'untimeout':
      return 'Fin de aislamiento'
    case 'warn':
      return 'Advertencia'
    case 'purge':
      return 'Purga de mensajes'
    case 'slowmode':
      return 'Modo lento'
    case 'lock':
      return 'Canal cerrado'
    case 'unlock':
      return 'Canal abierto'
  }
}

/* --------------------------------- comandos --------------------------------- */

async function ban(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  actor: GuildMember,
): Promise<void> {
  const { user: targetUser, member: target } = await resolveTarget(
    interaction,
    guild,
  )
  if (targetUser.id === actor.id)
    return reply(interaction, 'No podés banearte a vos mismo.')
  if (targetUser.id === guild.client.user?.id)
    return reply(interaction, 'No puedo banearme a mí mismo.')
  if (target) {
    const error = hierarchyError(actor, target, guild)
    if (error) return reply(interaction, error)
    if (!target.bannable)
      return reply(
        interaction,
        'No puedo banear a ese usuario: su rol está por encima del mío o me faltan permisos.',
      )
  }
  const reason = interaction.options.getString('motivo', true).slice(0, 400)
  const days = interaction.options.getInteger('mensajes') ?? 0
  try {
    await guild.members.ban(targetUser.id, {
      reason: `${reason} · por ${userTag(interaction.user)}`,
      deleteMessageSeconds: days * 86_400,
    })
  } catch (error) {
    return reply(
      interaction,
      `No se pudo banear a ${userTag(targetUser)}: ${errorMessage(error)}`,
    )
  }
  await targetUser
    .send({
      embeds: [
        new EmbedBuilder()
          .setTitle(`Fuiste baneado de ${guild.name}`)
          .setColor(COLORS.danger)
          .setDescription(reason),
      ],
    })
    .catch(() => undefined)
  const mod = moderator(interaction, actor)
  await registerCase(guild, {
    action: 'ban',
    userId: targetUser.id,
    userTag: userTag(targetUser),
    moderatorId: mod.id,
    moderatorTag: mod.tag,
    reason,
  })
  await sendLogEmbed(
    guild,
    modLogEmbed({
      title: 'Ban',
      color: COLORS.danger,
      fields: [
        {
          name: 'Usuario',
          value: `<@${targetUser.id}> (${userTag(targetUser)})`,
          inline: true,
        },
        {
          name: 'Moderador',
          value: `<@${actor.id}> (${mod.tag})`,
          inline: true,
        },
        {
          name: 'Mensajes borrados',
          value: days > 0 ? `${days} día(s)` : 'No',
          inline: true,
        },
        { name: 'Motivo', value: reason },
      ],
    }),
  )
  await reply(
    interaction,
    `Baneé a ${userTag(targetUser)} (${targetUser.id}). Motivo: ${reason}`,
  )
}

async function kick(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  actor: GuildMember,
): Promise<void> {
  const { user: targetUser, member: target } = await resolveTarget(
    interaction,
    guild,
  )
  if (!target)
    return reply(interaction, `${userTag(targetUser)} no está en el servidor.`)
  const hierarchy = hierarchyError(actor, target, guild)
  if (hierarchy) return reply(interaction, hierarchy)
  if (!target.kickable)
    return reply(
      interaction,
      'No puedo expulsar a ese usuario: su rol está por encima del mío o me faltan permisos.',
    )
  const reason = interaction.options.getString('motivo', true).slice(0, 400)
  try {
    await target.kick(`${reason} · por ${userTag(interaction.user)}`)
  } catch (error) {
    return reply(
      interaction,
      `No se pudo expulsar a ${userTag(targetUser)}: ${errorMessage(error)}`,
    )
  }
  await targetUser
    .send({
      embeds: [
        new EmbedBuilder()
          .setTitle(`Fuiste expulsado de ${guild.name}`)
          .setColor(COLORS.danger)
          .setDescription(reason),
      ],
    })
    .catch(() => undefined)
  const mod = moderator(interaction, actor)
  await registerCase(guild, {
    action: 'kick',
    userId: targetUser.id,
    userTag: userTag(targetUser),
    moderatorId: mod.id,
    moderatorTag: mod.tag,
    reason,
  })
  await sendLogEmbed(
    guild,
    modLogEmbed({
      title: 'Expulsión',
      color: COLORS.danger,
      fields: [
        {
          name: 'Usuario',
          value: `<@${targetUser.id}> (${userTag(targetUser)})`,
          inline: true,
        },
        {
          name: 'Moderador',
          value: `<@${actor.id}> (${mod.tag})`,
          inline: true,
        },
        { name: 'Motivo', value: reason },
      ],
    }),
  )
  await reply(
    interaction,
    `Expulsé a ${userTag(targetUser)} (${targetUser.id}). Motivo: ${reason}`,
  )
}

async function timeout(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  actor: GuildMember,
): Promise<void> {
  const { user: targetUser, member: target } = await resolveTarget(
    interaction,
    guild,
  )
  if (!target)
    return reply(interaction, `${userTag(targetUser)} no está en el servidor.`)
  const hierarchy = hierarchyError(actor, target, guild)
  if (hierarchy) return reply(interaction, hierarchy)
  if (!target.moderatable)
    return reply(
      interaction,
      'No puedo aislar a ese usuario: su rol está por encima del mío o me faltan permisos.',
    )
  const durationInput = interaction.options.getString('duracion', true)
  const ms = parseDuration(durationInput)
  if (!ms)
    return reply(
      interaction,
      'Duración inválida. Usá formatos como 10m, 2h o 1d.',
    )
  if (ms > MAX_TIMEOUT_MS)
    return reply(interaction, 'El máximo de Discord es 28 días (28d).')
  const reason = interaction.options.getString('motivo', true).slice(0, 400)
  try {
    await target.timeout(ms, `${reason} · por ${userTag(interaction.user)}`)
  } catch (error) {
    return reply(
      interaction,
      `No se pudo aislar a ${userTag(targetUser)}: ${errorMessage(error)}`,
    )
  }
  const mod = moderator(interaction, actor)
  const seconds = Math.round(ms / 1000)
  await registerCase(guild, {
    action: 'timeout',
    userId: targetUser.id,
    userTag: userTag(targetUser),
    moderatorId: mod.id,
    moderatorTag: mod.tag,
    reason,
    durationSeconds: seconds,
  })
  await sendLogEmbed(
    guild,
    modLogEmbed({
      title: 'Aislamiento temporal',
      color: COLORS.warning,
      fields: [
        {
          name: 'Usuario',
          value: `<@${targetUser.id}> (${userTag(targetUser)})`,
          inline: true,
        },
        {
          name: 'Moderador',
          value: `<@${actor.id}> (${mod.tag})`,
          inline: true,
        },
        { name: 'Duración', value: formatDuration(ms), inline: true },
        { name: 'Motivo', value: reason },
      ],
    }),
  )
  await reply(
    interaction,
    `Aislé a ${userTag(targetUser)} por ${formatDuration(ms)}. Motivo: ${reason}`,
  )
}

async function untimeout(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  actor: GuildMember,
): Promise<void> {
  const { user: targetUser, member: target } = await resolveTarget(
    interaction,
    guild,
  )
  if (!target)
    return reply(interaction, `${userTag(targetUser)} no está en el servidor.`)
  const reason = interaction.options.getString('motivo') ?? 'Sin motivo'
  try {
    await target.timeout(
      null,
      `Fin de aislamiento · por ${userTag(interaction.user)}`,
    )
  } catch (error) {
    return reply(
      interaction,
      `No se pudo quitar el aislamiento: ${errorMessage(error)}`,
    )
  }
  const mod = moderator(interaction, actor)
  await registerCase(guild, {
    action: 'untimeout',
    userId: targetUser.id,
    userTag: userTag(targetUser),
    moderatorId: mod.id,
    moderatorTag: mod.tag,
    reason,
  })
  await sendLogEmbed(
    guild,
    modLogEmbed({
      title: 'Fin de aislamiento',
      color: COLORS.accent,
      fields: [
        {
          name: 'Usuario',
          value: `<@${targetUser.id}> (${userTag(targetUser)})`,
          inline: true,
        },
        {
          name: 'Moderador',
          value: `<@${actor.id}> (${mod.tag})`,
          inline: true,
        },
        { name: 'Motivo', value: reason },
      ],
    }),
  )
  await reply(interaction, `Le quité el aislamiento a ${userTag(targetUser)}.`)
}

async function warn(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  actor: GuildMember,
): Promise<void> {
  const { user: targetUser, member: target } = await resolveTarget(
    interaction,
    guild,
  )
  if (targetUser.id === actor.id)
    return reply(interaction, 'No podés advertirte a vos mismo.')
  if (targetUser.bot) return reply(interaction, 'No podés advertir a un bot.')
  const reason = interaction.options.getString('motivo', true).slice(0, 400)
  const mod = moderator(interaction, actor)
  addWarning(db, {
    guildId: guild.id,
    userId: targetUser.id,
    userTag: userTag(targetUser),
    moderatorId: mod.id,
    moderatorTag: mod.tag,
    reason,
  })
  const total = listWarnings(db, guild.id, targetUser.id, 1000).length
  await registerCase(guild, {
    action: 'warn',
    userId: targetUser.id,
    userTag: userTag(targetUser),
    moderatorId: mod.id,
    moderatorTag: mod.tag,
    reason,
  })
  await targetUser
    .send({
      embeds: [
        new EmbedBuilder()
          .setTitle(`Recibiste una advertencia en ${guild.name}`)
          .setColor(COLORS.warning)
          .setDescription(reason)
          .addFields({ name: 'Advertencias acumuladas', value: String(total) }),
      ],
    })
    .catch(() => undefined)
  await sendLogEmbed(
    guild,
    modLogEmbed({
      title: 'Advertencia',
      color: COLORS.warning,
      fields: [
        {
          name: 'Usuario',
          value: `<@${targetUser.id}> (${userTag(targetUser)})`,
          inline: true,
        },
        {
          name: 'Moderador',
          value: `<@${actor.id}> (${mod.tag})`,
          inline: true,
        },
        { name: 'Total', value: String(total), inline: true },
        { name: 'Motivo', value: reason },
      ],
    }),
  )
  await reply(
    interaction,
    `Advertí a ${userTag(targetUser)} (${total} advertencia(s) en total). Motivo: ${reason}`,
  )
  void target
}

async function warnings(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
): Promise<void> {
  const targetUser = interaction.options.getUser('usuario', true)
  const list = listWarnings(db, guild.id, targetUser.id, 10)
  if (list.length === 0)
    return reply(
      interaction,
      `${userTag(targetUser)} no tiene advertencias registradas.`,
    )
  const embed = new EmbedBuilder()
    .setTitle(`Advertencias de ${userTag(targetUser)}`)
    .setColor(COLORS.warning)
    .setDescription(
      list
        .map(
          (item) =>
            `**#${item.id}** · ${item.reason}\n<t:${Math.floor(new Date(item.createdAt).getTime() / 1000)}:R> · ${item.moderatorTag}`,
        )
        .join('\n\n')
        .slice(0, 4096),
    )
    .setFooter({ text: `${list.length} advertencia(s) más reciente(s)` })
  await replyEmbed(interaction, embed)
}

async function unwarn(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  actor: GuildMember,
): Promise<void> {
  const targetUser = interaction.options.getUser('usuario', true)
  const warningId = interaction.options.getInteger('id')
  const mod = moderator(interaction, actor)
  let removed: number
  if (warningId !== null) {
    const warning = getWarning(db, guild.id, warningId)
    if (!warning || warning.userId !== targetUser.id)
      return reply(
        interaction,
        `${userTag(targetUser)} no tiene una advertencia con ID ${warningId}.`,
      )
    deleteWarning(db, guild.id, warningId)
    removed = 1
  } else {
    removed = deleteWarningsForUser(db, guild.id, targetUser.id)
    if (removed === 0)
      return reply(
        interaction,
        `${userTag(targetUser)} no tiene advertencias registradas.`,
      )
  }
  const summary =
    warningId !== null
      ? `Advertencia #${warningId} quitada a ${userTag(targetUser)}`
      : `${removed} advertencia(s) quitada(s) a ${userTag(targetUser)}`
  logActivity(guild.id, 'mod_action', mod, summary)
  await sendLogEmbed(
    guild,
    modLogEmbed({
      title: 'Advertencia quitada',
      color: COLORS.warning,
      fields: [
        {
          name: 'Usuario',
          value: `<@${targetUser.id}> (${userTag(targetUser)})`,
          inline: true,
        },
        {
          name: 'Moderador',
          value: `<@${actor.id}> (${mod.tag})`,
          inline: true,
        },
        { name: 'Cantidad', value: String(removed), inline: true },
      ],
    }),
  )
  await reply(
    interaction,
    `Le quité ${removed} advertencia(s) a ${userTag(targetUser)}.`,
  )
}

async function purge(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  actor: GuildMember,
): Promise<void> {
  const amount = interaction.options.getInteger('cantidad', true)
  const targetUser = interaction.options.getUser('usuario')
  const channel = interaction.channel
  if (!channel || !channel.isTextBased() || !('bulkDelete' in channel)) {
    return reply(interaction, 'Este canal no permite purgar mensajes.')
  }
  const textChannel = channel as TextChannel
  let deleted = 0
  try {
    if (!targetUser) {
      const result = await textChannel.bulkDelete(amount, true)
      deleted = result.size
    } else {
      const fetched = await textChannel.messages.fetch({ limit: 100 })
      const matches = [...fetched.values()]
        .filter((message) => message.author.id === targetUser.id)
        .slice(0, amount)
      if (matches.length === 0) {
        return reply(
          interaction,
          `No encontré mensajes recientes de ${userTag(targetUser)} en este canal.`,
        )
      }
      if (matches.length === 1) {
        await matches[0]!.delete()
        deleted = 1
      } else {
        const result = await textChannel.bulkDelete(matches, true)
        deleted = result.size
      }
    }
  } catch (error) {
    return reply(interaction, `No se pudo purgar: ${errorMessage(error)}`)
  }
  const mod = moderator(interaction, actor)
  await registerCase(guild, {
    action: 'purge',
    moderatorId: mod.id,
    moderatorTag: mod.tag,
    reason: `${deleted} mensaje(s) en <#${textChannel.id}>${targetUser ? ` de ${userTag(targetUser)}` : ''}`,
  })
  await sendLogEmbed(
    guild,
    modLogEmbed({
      title: 'Purga de mensajes',
      color: COLORS.info,
      fields: [
        { name: 'Canal', value: `<#${textChannel.id}>`, inline: true },
        {
          name: 'Moderador',
          value: `<@${actor.id}> (${mod.tag})`,
          inline: true,
        },
        { name: 'Mensajes borrados', value: String(deleted), inline: true },
        { name: 'Filtro', value: targetUser ? userTag(targetUser) : 'Ninguno' },
      ],
    }),
  )
  await reply(
    interaction,
    `Purgué ${deleted} mensaje(s) en <#${textChannel.id}>.`,
  )
}

async function slowmode(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  actor: GuildMember,
): Promise<void> {
  const seconds = interaction.options.getInteger('segundos', true)
  const channel = interaction.options.getChannel('canal') ?? interaction.channel
  if (
    !channel ||
    channel.type === ChannelType.DM ||
    !('setRateLimitPerUser' in channel)
  ) {
    return reply(interaction, 'Ese canal no admite modo lento.')
  }
  try {
    await channel.setRateLimitPerUser(
      seconds,
      `Modo lento · por ${userTag(interaction.user)}`,
    )
  } catch (error) {
    return reply(
      interaction,
      `No se pudo cambiar el modo lento: ${errorMessage(error)}`,
    )
  }
  const mod = moderator(interaction, actor)
  await registerCase(guild, {
    action: 'slowmode',
    moderatorId: mod.id,
    moderatorTag: mod.tag,
    reason: `<#${channel.id}>: ${seconds} segundo(s)`,
  })
  await sendLogEmbed(
    guild,
    modLogEmbed({
      title: 'Modo lento',
      color: COLORS.info,
      fields: [
        { name: 'Canal', value: `<#${channel.id}>`, inline: true },
        {
          name: 'Moderador',
          value: `<@${actor.id}> (${mod.tag})`,
          inline: true,
        },
        {
          name: 'Intervalo',
          value: seconds === 0 ? 'Desactivado' : `${seconds} s`,
          inline: true,
        },
      ],
    }),
  )
  await reply(
    interaction,
    seconds === 0
      ? `Desactivé el modo lento en <#${channel.id}>.`
      : `Modo lento de ${seconds} s en <#${channel.id}>.`,
  )
}

async function lock(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  actor: GuildMember,
  locked: boolean,
): Promise<void> {
  const channel = interaction.options.getChannel('canal') ?? interaction.channel
  if (
    !channel ||
    channel.type === ChannelType.DM ||
    !('permissionOverwrites' in channel)
  ) {
    return reply(interaction, 'Ese canal no admite permisos.')
  }
  try {
    await channel.permissionOverwrites.edit(
      guild.roles.everyone.id,
      { SendMessages: locked ? false : null },
      {
        reason: `${locked ? 'Canal cerrado' : 'Canal abierto'} · por ${userTag(interaction.user)}`,
      },
    )
  } catch (error) {
    return reply(
      interaction,
      `No se pudo ${locked ? 'cerrar' : 'abrir'} el canal: ${errorMessage(error)}`,
    )
  }
  const mod = moderator(interaction, actor)
  const action: ModAction = locked ? 'lock' : 'unlock'
  await registerCase(guild, {
    action,
    moderatorId: mod.id,
    moderatorTag: mod.tag,
    reason: `<#${channel.id}>`,
  })
  await sendLogEmbed(
    guild,
    modLogEmbed({
      title: locked ? 'Canal cerrado' : 'Canal abierto',
      color: locked ? COLORS.warning : COLORS.accent,
      fields: [
        { name: 'Canal', value: `<#${channel.id}>`, inline: true },
        {
          name: 'Moderador',
          value: `<@${actor.id}> (${mod.tag})`,
          inline: true,
        },
      ],
    }),
  )
  await reply(
    interaction,
    locked
      ? `Cerré <#${channel.id}>: @everyone ya no puede escribir.`
      : `Abrí <#${channel.id}> de nuevo.`,
  )
}

async function userinfo(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
): Promise<void> {
  const user = interaction.options.getUser('usuario') ?? interaction.user
  const member = await guild.members.fetch(user.id).catch(() => null)
  const embed = new EmbedBuilder()
    .setTitle(userTag(user))
    .setColor(
      member?.displayColor && member.displayColor !== 0
        ? member.displayColor
        : COLORS.accent,
    )
    .setThumbnail(user.displayAvatarURL({ size: 128 }))
    .addFields(
      { name: 'ID', value: user.id, inline: true },
      { name: 'Apodo', value: member?.nickname ?? 'Ninguno', inline: true },
      { name: 'Bot', value: user.bot ? 'Sí' : 'No', inline: true },
      {
        name: 'Cuenta creada',
        value: `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`,
      },
    )
  if (member) {
    if (member.joinedTimestamp) {
      embed.addFields({
        name: 'Se unió al servidor',
        value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:F>`,
      })
    }
    const roles = member.roles.cache
      .filter((role) => role.id !== guild.id)
      .sort((a, b) => b.position - a.position)
      .map((role) => `<@&${role.id}>`)
      .join(', ')
    embed.addFields({
      name: `Roles (${member.roles.cache.size - 1})`,
      value: roles.slice(0, 1024) || 'Sin roles',
    })
  }
  await replyEmbed(interaction, embed, false)
}

async function serverinfo(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
): Promise<void> {
  const owner = await guild.fetchOwner().catch(() => null)
  const channels = guild.channels.cache
  const text = channels.filter(
    (channel) => channel.type === ChannelType.GuildText,
  ).size
  const voice = channels.filter(
    (channel) => channel.type === ChannelType.GuildVoice,
  ).size
  const categories = channels.filter(
    (channel) => channel.type === ChannelType.GuildCategory,
  ).size
  const embed = new EmbedBuilder()
    .setTitle(guild.name)
    .setColor(COLORS.accent)
    .setThumbnail(guild.iconURL({ size: 128 }) ?? null)
    .addFields(
      {
        name: 'Dueño',
        value: owner ? `<@${owner.id}>` : 'Desconocido',
        inline: true,
      },
      { name: 'ID', value: guild.id, inline: true },
      {
        name: 'Creado',
        value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`,
        inline: true,
      },
      { name: 'Miembros', value: String(guild.memberCount), inline: true },
      {
        name: 'Canales',
        value: `${text} de texto · ${voice} de voz · ${categories} categorías`,
        inline: true,
      },
      {
        name: 'Roles',
        value: String(Math.max(guild.roles.cache.size - 1, 0)),
        inline: true,
      },
      {
        name: 'Boosts',
        value: `${guild.premiumSubscriptionCount ?? 0} (nivel ${guild.premiumTier})`,
        inline: true,
      },
    )
  await replyEmbed(interaction, embed, false)
}

async function help(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
): Promise<void> {
  const settings = getSettings(db, guild.id)
  const embed = new EmbedBuilder()
    .setTitle('Hades · Ayuda')
    .setColor(COLORS.accent)
    .setDescription(
      [
        '**Moderación:** `/ban`, `/kick`, `/timeout`, `/untimeout`, `/warn`, `/warnings`, `/unwarn`, `/purge`, `/slowmode`, `/lock`, `/unlock`',
        '**Información:** `/userinfo`, `/serverinfo`',
        '**Roles de amigo:** si tenés un rango configurado, `/amigo dar` y `/amigo quitar` otorgan o quitan tu rol de amigo.',
        `**Comandos personalizados:** usá el prefijo \`${settings.commandPrefix}\` (por ejemplo \`${settings.commandPrefix}reglas\`).`,
        '**Tickets:** abrí uno desde el panel de tickets configurado por el staff.',
      ].join('\n\n'),
    )
  await replyEmbed(interaction, embed)
}

/* -------------------------------- entrypoint -------------------------------- */

export async function handleChatInput(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const guild = interaction.guild
  if (!guild)
    return reply(
      interaction,
      'Estos comandos solo funcionan dentro de un servidor.',
    )
  const actor = await guild.members.fetch(interaction.user.id).catch(() => null)
  if (!actor)
    return reply(interaction, 'No pude verificar tu membresía en el servidor.')
  try {
    switch (interaction.commandName) {
      case 'ban':
        return await ban(interaction, guild, actor)
      case 'kick':
        return await kick(interaction, guild, actor)
      case 'timeout':
        return await timeout(interaction, guild, actor)
      case 'untimeout':
        return await untimeout(interaction, guild, actor)
      case 'warn':
        return await warn(interaction, guild, actor)
      case 'warnings':
        return await warnings(interaction, guild)
      case 'unwarn':
        return await unwarn(interaction, guild, actor)
      case 'purge':
        return await purge(interaction, guild, actor)
      case 'slowmode':
        return await slowmode(interaction, guild, actor)
      case 'lock':
        return await lock(interaction, guild, actor, true)
      case 'unlock':
        return await lock(interaction, guild, actor, false)
      case 'userinfo':
        return await userinfo(interaction, guild)
      case 'serverinfo':
        return await serverinfo(interaction, guild)
      case 'amigo':
        return await handleDelegatedRoleCommand(interaction)
      case 'ayuda':
        return await help(interaction, guild)
      default:
        return reply(interaction, 'Comando desconocido.')
    }
  } catch (error) {
    console.error(`[bot] Error en /${interaction.commandName}:`, error)
    const message = `No se pudo completar el comando: ${errorMessage(error)}`
    if (interaction.deferred || interaction.replied)
      await interaction
        .followUp({ content: message, flags: MessageFlags.Ephemeral })
        .catch(() => undefined)
    else
      await interaction
        .reply({ content: message, flags: MessageFlags.Ephemeral })
        .catch(() => undefined)
  }
}
