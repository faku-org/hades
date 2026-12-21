import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
  type ButtonInteraction,
  type Guild,
  type GuildMember,
  type Message,
  type ModalSubmitInteraction,
  type TextChannel,
  type UserSelectMenuInteraction,
} from 'discord.js'
import {
  buildTranscriptHtml,
  claimTicket,
  closeTicket,
  countActiveTicketsForUser,
  createTicket,
  createTranscript,
  getSettings,
  getTicketByChannel,
  type GuildSettings,
  hexToInt,
  saveTicketMessages,
  setTicketWelcomeMessage,
  slugify,
  type Ticket,
  type TranscriptMessage,
  transcriptFileName,
} from '@hades/core'
import {
  db,
  errorMessage,
  isStaff,
  logActivity,
  modLogEmbed,
  sendLogEmbed,
  userTag,
} from './runtime.ts'

const pad = (value: number) => String(value).padStart(4, '0')

function ticketEmbedColor(settings: GuildSettings): number {
  return hexToInt(settings.ticketAccentColor) ?? 0xb7f36b
}

function welcomeButtons(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket:claim')
      .setLabel('Reclamar')
      .setStyle(ButtonStyle.Success)
      .setEmoji('🙋'),
    new ButtonBuilder()
      .setCustomId('ticket:add')
      .setLabel('Agregar usuario')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji('➕'),
    new ButtonBuilder()
      .setCustomId('ticket:remove')
      .setLabel('Quitar usuario')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji('➖'),
    new ButtonBuilder()
      .setCustomId('ticket:close')
      .setLabel('Cerrar')
      .setStyle(ButtonStyle.Danger)
      .setEmoji('🔒'),
  )
}

async function fetchStaffMember(
  interaction:
    | ButtonInteraction
    | UserSelectMenuInteraction
    | ModalSubmitInteraction,
): Promise<GuildMember | null> {
  const guild = interaction.guild
  if (!guild) return null
  return guild.members.fetch(interaction.user.id).catch(() => null)
}

async function getActiveTicket(
  channelId: string | null,
): Promise<Ticket | null> {
  if (!channelId) return null
  const ticket = getTicketByChannel(db, channelId)
  return ticket && ticket.status !== 'closed' ? ticket : null
}

/* ------------------------------- abrir ticket -------------------------------- */

async function showCreateModal(
  interaction: ButtonInteraction,
  guildId: string,
): Promise<void> {
  const guild = interaction.guild
  if (!guild || guild.id !== guildId) {
    await interaction.reply({
      content: 'Este panel no pertenece a este servidor.',
      flags: MessageFlags.Ephemeral,
    })
    return
  }
  const settings = getSettings(db, guild.id)
  const modal = new ModalBuilder()
    .setCustomId(`ticket:create:${guild.id}`)
    .setTitle(settings.ticketModalTitle.slice(0, 45))
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId('subject')
          .setLabel(settings.ticketSubjectLabel.slice(0, 45))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(100)
          .setPlaceholder('Resumí tu consulta en una línea'),
      ),
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId('description')
          .setLabel(settings.ticketDescriptionLabel.slice(0, 45))
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(1000)
          .setPlaceholder(
            'Contanos qué necesitás con el mayor detalle posible',
          ),
      ),
    )
  await interaction.showModal(modal)
}

async function createTicketFromModal(
  interaction: ModalSubmitInteraction,
  guildId: string,
): Promise<void> {
  const guild = interaction.guild
  if (!guild || guild.id !== guildId) return
  await interaction.deferReply({ flags: MessageFlags.Ephemeral })
  const actor = { id: interaction.user.id, tag: userTag(interaction.user) }
  const settings = getSettings(db, guild.id)

  const failCreate = async (message: string) => {
    await interaction.editReply({ content: message })
  }

  if (!settings.ticketCategoryId || settings.ticketStaffRoleIds.length === 0) {
    return failCreate(
      'El sistema de tickets todavía no está configurado. Avisale al staff.',
    )
  }
  const [category, staffRolesRaw, me] = await Promise.all([
    guild.channels.fetch(settings.ticketCategoryId).catch(() => null),
    Promise.all(
      settings.ticketStaffRoleIds.map((roleId) =>
        guild.roles.fetch(roleId).catch(() => null),
      ),
    ),
    guild.members.fetchMe().catch(() => null),
  ])
  if (!category || category.type !== ChannelType.GuildCategory) {
    return failCreate('La categoría de tickets ya no existe. Avisale al staff.')
  }
  const staffRoles = staffRolesRaw.filter(
    (role): role is NonNullable<typeof role> =>
      Boolean(role && !role.managed && role.id !== guild.id),
  )
  if (staffRoles.length === 0)
    return failCreate(
      'El rol de staff configurado ya no existe. Avisale al staff.',
    )
  if (!me) return failCreate('No pude obtener mis permisos en el servidor.')

  const active = countActiveTicketsForUser(db, guild.id, interaction.user.id)
  if (active >= settings.ticketMaxOpen) {
    return failCreate(
      settings.ticketMaxOpen === 1
        ? 'Ya tenés un ticket abierto. Cerralo antes de abrir otro.'
        : `Ya tenés ${active} tickets abiertos (el máximo es ${settings.ticketMaxOpen}).`,
    )
  }

  const subject =
    interaction.fields.getTextInputValue('subject').trim().slice(0, 100) ||
    'Sin asunto'
  const description =
    interaction.fields.getTextInputValue('description').trim().slice(0, 1000) ||
    'Sin descripción'
  const nextNumber = settings.ticketCounter + 1
  const channelName =
    `${settings.ticketPrefix}${pad(nextNumber)}-${slugify(interaction.user.username)}`.slice(
      0,
      100,
    )

  let channel: TextChannel | null = null
  try {
    channel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: category.id,
      topic: `Ticket #${pad(nextNumber)} · ${subject}`.slice(0, 1024),
      permissionOverwrites: [
        {
          id: guild.roles.everyone.id,
          deny: [PermissionFlagsBits.ViewChannel],
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks,
          ],
        },
        ...staffRoles.map((staffRole) => ({
          id: staffRole.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks,
            PermissionFlagsBits.ManageMessages,
          ],
        })),
        {
          id: me.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks,
            PermissionFlagsBits.ManageChannels,
          ],
        },
      ],
      reason: `Ticket abierto por ${actor.tag}`,
    })

    const ticket = createTicket(db, {
      guildId: guild.id,
      channelId: channel.id,
      userId: interaction.user.id,
      userTag: actor.tag,
      subject,
      description,
    })

    const embed = new EmbedBuilder()
      .setTitle(settings.ticketWelcomeTitle)
      .setDescription(settings.ticketWelcomeDescription)
      .setColor(ticketEmbedColor(settings))
      .addFields(
        {
          name: 'Abierto por',
          value: `<@${interaction.user.id}> (${actor.tag})`,
          inline: true,
        },
        { name: 'Asunto', value: subject, inline: true },
        { name: 'Estado', value: 'Sin reclamar', inline: true },
      )
      .setFooter({ text: `Ticket #${pad(ticket.number)}` })
      .setTimestamp()

    const welcome = await channel.send({
      content: `<@${interaction.user.id}> · ${staffRoles.map((role) => `<@&${role.id}>`).join(' ')}`,
      embeds: [embed],
      components: [welcomeButtons()],
      allowedMentions: {
        users: [interaction.user.id],
        roles: staffRoles.map((role) => role.id),
      },
    })
    setTicketWelcomeMessage(db, ticket.id, welcome.id)
    logActivity(
      guild.id,
      'ticket_created',
      actor,
      `Ticket #${pad(ticket.number)} abierto: ${subject}`,
    )
    await sendLogEmbed(
      guild,
      modLogEmbed({
        title: `Ticket #${pad(ticket.number)} abierto`,
        color: ticketEmbedColor(settings),
        fields: [
          {
            name: 'Usuario',
            value: `<@${interaction.user.id}> (${actor.tag})`,
            inline: true,
          },
          { name: 'Canal', value: `<#${channel.id}>`, inline: true },
          { name: 'Asunto', value: subject },
          { name: 'Motivo', value: description },
        ],
      }),
    )
    await interaction.editReply({
      content: `Listo, abrimos tu ticket: <#${channel.id}>.`,
    })
  } catch (error) {
    console.error('[bot] Error creando ticket:', error)
    if (channel) {
      const ticket = getTicketByChannel(db, channel.id)
      if (ticket) closeTicket(db, ticket.id, null, 'Error al crear')
      await channel.delete('Error al crear el ticket').catch(() => undefined)
    }
    await failCreate(
      'No se pudo crear el ticket. Revisá que el bot tenga permisos de Gestión de canales y reintentá.',
    )
  }
}

/* --------------------------------- reclamar ---------------------------------- */

async function handleClaim(interaction: ButtonInteraction): Promise<void> {
  const guild = interaction.guild
  const member = await fetchStaffMember(interaction)
  if (!guild || !member) return
  const settings = getSettings(db, guild.id)
  if (!isStaff(member, settings)) {
    await interaction.reply({
      content: 'Solo el staff puede reclamar tickets.',
      flags: MessageFlags.Ephemeral,
    })
    return
  }
  const ticket = await getActiveTicket(interaction.channelId)
  if (!ticket) {
    await interaction.reply({
      content: 'Este canal no es un ticket activo.',
      flags: MessageFlags.Ephemeral,
    })
    return
  }
  if (ticket.claimedBy) {
    await interaction.reply({
      content: `Este ticket ya fue reclamado por <@${ticket.claimedBy}>.`,
      flags: MessageFlags.Ephemeral,
    })
    return
  }
  claimTicket(db, ticket.id, member.id, member.displayName)
  await interaction.reply({
    content: 'Reclamaste este ticket.',
    flags: MessageFlags.Ephemeral,
  })
  if (interaction.channel?.isTextBased() && 'send' in interaction.channel) {
    await interaction.channel.send(
      `<@${member.id}> reclamó este ticket y se va a encargar de atenderlo.`,
    )
  }
  logActivity(
    guild.id,
    'ticket_claimed',
    { id: member.id, tag: userTag(member.user) },
    `Ticket #${pad(ticket.number)} reclamado`,
  )
}

/* ------------------------------ agregar / quitar ------------------------------ */

async function showUserSelect(
  interaction: ButtonInteraction,
  action: 'add' | 'remove',
): Promise<void> {
  const guild = interaction.guild
  const member = await fetchStaffMember(interaction)
  if (!guild || !member) return
  const settings = getSettings(db, guild.id)
  if (!isStaff(member, settings)) {
    await interaction.reply({
      content: 'Solo el staff puede gestionar quién ve este ticket.',
      flags: MessageFlags.Ephemeral,
    })
    return
  }
  const ticket = await getActiveTicket(interaction.channelId)
  if (!ticket) {
    await interaction.reply({
      content: 'Este canal no es un ticket activo.',
      flags: MessageFlags.Ephemeral,
    })
    return
  }
  const select = new UserSelectMenuBuilder()
    .setCustomId(`ticket:${action}:select`)
    .setPlaceholder(
      action === 'add' ? 'Elegí a quién agregar' : 'Elegí a quién quitar',
    )
    .setMinValues(1)
    .setMaxValues(1)
  await interaction.reply({
    content:
      action === 'add'
        ? '¿A quién querés agregar al ticket?'
        : '¿A quién querés quitar del ticket?',
    components: [
      new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(select),
    ],
    flags: MessageFlags.Ephemeral,
  })
}

export async function handleTicketSelect(
  interaction: UserSelectMenuInteraction,
): Promise<void> {
  const guild = interaction.guild
  const member = await fetchStaffMember(interaction)
  if (!guild || !member) return
  const settings = getSettings(db, guild.id)
  const channel = interaction.channel
  const done = async (content: string) => {
    await interaction.update({ content, components: [] }).catch(() => undefined)
  }
  if (!isStaff(member, settings))
    return done('Solo el staff puede gestionar quién ve este ticket.')
  const ticket = await getActiveTicket(interaction.channelId)
  if (!ticket) return done('Este canal no es un ticket activo.')
  if (!channel || !channel.isTextBased())
    return done('Este canal no admite permisos.')
  const textChannel = channel as TextChannel

  const targetId = interaction.values[0]
  if (!targetId) return done('No elegiste a ningún usuario.')
  const target = await guild.members.fetch(targetId).catch(() => null)
  if (!target) return done('Ese usuario ya no está en el servidor.')
  const actor = { id: member.id, tag: userTag(member.user) }

  if (interaction.customId === 'ticket:add:select') {
    if (target.user.bot) return done('No hace falta agregar bots al ticket.')
    try {
      await textChannel.permissionOverwrites.edit(
        target.id,
        {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
          AttachFiles: true,
          EmbedLinks: true,
        },
        {
          reason: `Agregado al ticket #${pad(ticket.number)} por ${actor.tag}`,
        },
      )
    } catch (error) {
      console.warn('[bot] No se pudo agregar al usuario al ticket:', error)
      return done(
        'No pude agregar a ese usuario. Revisá mis permisos en el canal.',
      )
    }
    await done(`<@${target.id}> fue agregado al ticket.`)
    await textChannel.send(
      `<@${target.id}> fue agregado al ticket por <@${member.id}>.`,
    )
    logActivity(
      guild.id,
      'ticket_user_added',
      actor,
      `Ticket #${pad(ticket.number)}: agregaron a ${userTag(target.user)}`,
    )
    return
  }

  if (interaction.customId === 'ticket:remove:select') {
    if (target.id === ticket.userId)
      return done('No podés quitar a quien abrió el ticket.')
    if (isStaff(target, settings))
      return done('El staff conserva acceso al ticket; no hace falta quitarlo.')
    if (target.id === guild.members.me?.id)
      return done('No puedo quitarme a mí mismo del ticket.')
    if (!textChannel.permissionOverwrites.cache.has(target.id)) {
      return done(
        `<@${target.id}> no tiene un permiso propio agregado en este ticket.`,
      )
    }
    try {
      await textChannel.permissionOverwrites.delete(
        target.id,
        `Quitado del ticket #${pad(ticket.number)} por ${actor.tag}`,
      )
    } catch (error) {
      console.warn('[bot] No se pudo quitar al usuario del ticket:', error)
      return done(
        'No pude quitar a ese usuario. Revisá mis permisos en el canal.',
      )
    }
    await done(`<@${target.id}> fue quitado del ticket.`)
    await textChannel.send(
      `<@${target.id}> fue quitado del ticket por <@${member.id}>.`,
    )
    logActivity(
      guild.id,
      'ticket_user_removed',
      actor,
      `Ticket #${pad(ticket.number)}: quitaron a ${userTag(target.user)}`,
    )
  }
}

/* ---------------------------------- cerrar ----------------------------------- */

async function handleCloseRequest(
  interaction: ButtonInteraction,
): Promise<void> {
  const guild = interaction.guild
  const member = await fetchStaffMember(interaction)
  if (!guild || !member) return
  const settings = getSettings(db, guild.id)
  const ticket = await getActiveTicket(interaction.channelId)
  if (!ticket) {
    await interaction.reply({
      content: 'Este canal no es un ticket activo.',
      flags: MessageFlags.Ephemeral,
    })
    return
  }
  if (!isStaff(member, settings) && ticket.userId !== member.id) {
    await interaction.reply({
      content: 'Solo quien abrió el ticket o el staff puede cerrarlo.',
      flags: MessageFlags.Ephemeral,
    })
    return
  }
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket:close:confirm')
      .setLabel('Confirmar cierre')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('ticket:close:cancel')
      .setLabel('Cancelar')
      .setStyle(ButtonStyle.Secondary),
  )
  await interaction.reply({
    content: `¿Cerrar el ticket #${pad(ticket.number)}? Se genera la transcripción y el canal se elimina.`,
    components: [row],
    flags: MessageFlags.Ephemeral,
  })
}

function collectTranscriptMessages(messages: Message[]): TranscriptMessage[] {
  return messages.map((message) => ({
    authorId: message.author.id,
    authorTag: userTag(message.author),
    authorAvatarUrl: message.author.displayAvatarURL({
      size: 64,
      extension: 'png',
    }),
    bot: message.author.bot,
    timestamp: message.createdAt.toISOString(),
    content: message.content,
    attachments: [...message.attachments.values()].map((attachment) => ({
      url: attachment.url,
      name: attachment.name ?? 'archivo',
    })),
    embeds: message.embeds.map((embed) => ({
      title: embed.title ?? undefined,
      description: embed.description ?? undefined,
      fields: embed.fields.map((field) => ({
        name: field.name,
        value: field.value,
      })),
    })),
  }))
}

async function fetchAllMessages(
  channel: TextChannel,
  max = 2000,
): Promise<Message[]> {
  const collected: Message[] = []
  let before: string | undefined
  while (collected.length < max) {
    const batch = await channel.messages.fetch({
      limit: Math.min(100, max - collected.length),
      ...(before ? { before } : {}),
    })
    if (batch.size === 0) break
    collected.push(...batch.values())
    const oldest = [...batch.keys()]
      .map((id) => BigInt(id))
      .reduce((min, id) => (id < min ? id : min))
    before = oldest.toString()
    if (batch.size < 100) break
  }
  return collected.sort((a, b) => a.createdTimestamp - b.createdTimestamp)
}

async function closeTicketFlow(
  guild: Guild,
  channel: TextChannel,
  ticket: Ticket,
  closer: { id: string; tag: string; user: GuildMember['user'] } | null,
  settings: GuildSettings,
): Promise<void> {
  const closedAt = new Date().toISOString()
  const color = ticketEmbedColor(settings)

  let rawMessages: Message[] = []
  try {
    rawMessages = await fetchAllMessages(channel)
  } catch (error) {
    console.warn(
      '[bot] No se pudieron leer todos los mensajes para la transcripción:',
      error,
    )
  }
  const transcriptMessages = collectTranscriptMessages(rawMessages)
  saveTicketMessages(db, ticket.guildId, ticket.id, transcriptMessages)
  const html = buildTranscriptHtml({
    ticket,
    guildName: guild.name,
    closedByTag: closer?.tag ?? 'Sistema',
    closedAt,
    messages: transcriptMessages,
  })
  const fileName = transcriptFileName(ticket.number, ticket.userTag)
  const transcript = createTranscript(db, {
    ticketId: ticket.id,
    guildId: guild.id,
    channelId: channel.id,
    ticketNumber: ticket.number,
    subject: ticket.subject,
    fileName,
    html,
  })

  const attachment = () =>
    new AttachmentBuilder(Buffer.from(html, 'utf8'), {
      name: fileName,
      description: 'Transcripción del ticket',
    })
  const summaryEmbed = new EmbedBuilder()
    .setTitle(`Ticket #${pad(ticket.number)} cerrado`)
    .setColor(color)
    .addFields(
      {
        name: 'Abierto por',
        value: `<@${ticket.userId}> (${ticket.userTag})`,
        inline: true,
      },
      {
        name: 'Cerrado por',
        value: closer ? `<@${closer.id}> (${closer.tag})` : 'Sistema',
        inline: true,
      },
      {
        name: 'Mensajes',
        value: String(transcriptMessages.length),
        inline: true,
      },
      { name: 'Asunto', value: ticket.subject },
    )
    .setTimestamp()

  if (settings.ticketTranscriptChannelId) {
    try {
      const logChannel = await guild.channels
        .fetch(settings.ticketTranscriptChannelId)
        .catch(() => null)
      if (logChannel && logChannel.isTextBased() && 'send' in logChannel) {
        await logChannel.send({
          content: `Transcripción del ticket #${pad(ticket.number)} · ${ticket.subject}`,
          embeds: [summaryEmbed],
          files: [attachment()],
        })
      }
    } catch (error) {
      console.warn(
        '[bot] No se pudo enviar la transcripción al canal configurado:',
        error,
      )
    }
  }

  if (settings.ticketDmTranscript) {
    try {
      const user = await guild.client.users.fetch(ticket.userId)
      await user.send({
        content: `Gracias por contactarnos. Te dejamos la transcripción de tu ticket #${pad(ticket.number)} en ${guild.name}.`,
        files: [attachment()],
      })
    } catch {
      // El usuario puede tener los mensajes directos cerrados.
    }
  }

  closeTicket(
    db,
    ticket.id,
    closer?.id ?? null,
    closer?.tag ?? 'Sistema',
    closedAt,
  )
  logActivity(
    guild.id,
    'ticket_closed',
    closer ? { id: closer.id, tag: closer.tag } : null,
    `Ticket #${pad(ticket.number)} cerrado (${transcriptMessages.length} mensajes, transcripción ${transcript.id.slice(0, 8)})`,
  )
  await sendLogEmbed(guild, summaryEmbed)

  try {
    await channel.delete(
      `Ticket #${pad(ticket.number)} cerrado por ${closer?.tag ?? 'Sistema'}`,
    )
  } catch (error) {
    console.warn('[bot] No se pudo eliminar el canal del ticket:', error)
  }
}

async function handleCloseConfirm(
  interaction: ButtonInteraction,
): Promise<void> {
  const guild = interaction.guild
  const member = await fetchStaffMember(interaction)
  if (!guild || !member) return
  const settings = getSettings(db, guild.id)
  const ticket = await getActiveTicket(interaction.channelId)
  const channel = interaction.channel
  if (
    !ticket ||
    !channel ||
    !channel.isTextBased() ||
    !('messages' in channel)
  ) {
    await interaction
      .update({
        content: 'Este canal ya no es un ticket activo.',
        components: [],
      })
      .catch(() => undefined)
    return
  }
  if (!isStaff(member, settings) && ticket.userId !== member.id) {
    await interaction
      .update({
        content: 'Solo quien abrió el ticket o el staff puede cerrarlo.',
        components: [],
      })
      .catch(() => undefined)
    return
  }
  await interaction
    .update({
      content: 'Cerrando el ticket y generando la transcripción…',
      components: [],
    })
    .catch(() => undefined)
  await closeTicketFlow(
    guild,
    channel as TextChannel,
    ticket,
    { id: member.id, tag: userTag(member.user), user: member.user },
    settings,
  )
}

/* ------------------------------- entry points -------------------------------- */

export async function handleTicketButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const id = interaction.customId
  if (id.startsWith('ticket:open:'))
    return showCreateModal(interaction, id.slice('ticket:open:'.length))
  if (id === 'ticket:claim') return handleClaim(interaction)
  if (id === 'ticket:add') return showUserSelect(interaction, 'add')
  if (id === 'ticket:remove') return showUserSelect(interaction, 'remove')
  if (id === 'ticket:close') return handleCloseRequest(interaction)
  if (id === 'ticket:close:cancel') {
    await interaction
      .update({ content: 'Cierre cancelado.', components: [] })
      .catch(() => undefined)
    return
  }
  if (id === 'ticket:close:confirm') return handleCloseConfirm(interaction)
}

export async function handleTicketModal(
  interaction: ModalSubmitInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith('ticket:create:')) return
  await createTicketFromModal(
    interaction,
    interaction.customId.slice('ticket:create:'.length),
  ).catch(async (error) => {
    console.error('[bot] Error en modal de ticket:', errorMessage(error))
  })
}

export function handleTicketChannelDelete(
  channelId: string,
  guildId: string | null,
): void {
  const ticket = getTicketByChannel(db, channelId)
  if (!ticket || ticket.status === 'closed') return
  closeTicket(db, ticket.id, null, 'Canal eliminado')
  logActivity(
    guildId,
    'ticket_closed',
    null,
    `Ticket #${pad(ticket.number)} cerrado porque el canal fue eliminado`,
  )
}

export function ticketPanelButtonRow(
  guildId: string,
  label: string,
): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`ticket:open:${guildId}`)
      .setLabel(label.slice(0, 80))
      .setStyle(ButtonStyle.Primary)
      .setEmoji('🎫'),
  )
}
