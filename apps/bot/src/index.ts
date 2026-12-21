import {
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  Partials,
} from 'discord.js'
import { setBotStatus } from '@hades/core'
import { handleAutoModExecution } from './automod.ts'
import { commandData, handleChatInput } from './commands.ts'
import { handleCustomCommand } from './customCommands.ts'
import { handleMessageXp } from './levels.ts'
import {
  handleGuildMemberAdd as handleLogMemberAdd,
  handleGuildMemberRemove as handleLogMemberRemove,
  handleGuildMemberUpdate,
  handleMessageDelete,
  handleMessageUpdate,
} from './logs.ts'
import {
  handleGiveawayButton,
  handlePollButton,
  startPollsAndGiveaways,
} from './polls.ts'
import { onReactionAdd, onReactionRemove } from './reactionRoles.ts'
import { db, errorMessage } from './runtime.ts'
import { startScheduledMessages } from './scheduler.ts'
import {
  handleTicketButton,
  handleTicketChannelDelete,
  handleTicketModal,
  handleTicketSelect,
} from './tickets.ts'
import {
  handleGuildMemberAdd as handleWelcomeMemberAdd,
  handleGuildMemberRemove as handleWelcomeMemberRemove,
} from './welcome.ts'

const token = process.env.DISCORD_BOT_TOKEN
if (!token) {
  console.error(
    '[bot] Falta DISCORD_BOT_TOKEN. Copiá .env.example a .env y completá el token del bot.',
  )
  process.exit(1)
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildModeration,
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.Reaction,
    Partials.GuildMember,
    Partials.User,
  ],
})

function heartbeat(): void {
  if (!client.user) return
  try {
    setBotStatus(db, client.user.username, client.guilds.cache.size)
  } catch (error) {
    console.warn('[bot] No se pudo actualizar el estado:', errorMessage(error))
  }
}

async function registerGuildCommands(guildId: string): Promise<void> {
  const guild = client.guilds.cache.get(guildId)
  if (!guild) return
  try {
    await guild.commands.set(commandData)
  } catch (error) {
    console.warn(
      `[bot] No se pudieron registrar los comandos en ${guild.name}:`,
      errorMessage(error),
    )
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(
    `[bot] Conectado como ${readyClient.user.tag} (${readyClient.guilds.cache.size} servidor(es)).`,
  )
  heartbeat()
  setInterval(heartbeat, 30_000)
  startScheduledMessages(readyClient)
  startPollsAndGiveaways(readyClient)
  await Promise.all(
    [...readyClient.guilds.cache.keys()].map(registerGuildCommands),
  )
})

client.on(Events.GuildCreate, async (guild) => {
  await registerGuildCommands(guild.id)
  heartbeat()
})

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      await handleChatInput(interaction)
    } else if (interaction.isButton()) {
      if (interaction.customId.startsWith('ticket:'))
        await handleTicketButton(interaction)
      else if (interaction.customId.startsWith('poll:'))
        await handlePollButton(interaction)
      else if (interaction.customId.startsWith('giveaway:'))
        await handleGiveawayButton(interaction)
    } else if (interaction.isModalSubmit()) {
      if (interaction.customId.startsWith('ticket:'))
        await handleTicketModal(interaction)
    } else if (interaction.isUserSelectMenu()) {
      if (interaction.customId.startsWith('ticket:'))
        await handleTicketSelect(interaction)
    }
  } catch (error) {
    console.error('[bot] Error procesando interacción:', error)
    if (
      interaction.isRepliable() &&
      !interaction.replied &&
      !interaction.deferred
    ) {
      await interaction
        .reply({
          content: 'Ocurrió un error al procesar la acción. Probá de nuevo.',
          flags: MessageFlags.Ephemeral,
        })
        .catch(() => undefined)
    }
  }
})

client.on(Events.MessageCreate, (message) => {
  if (!message.inGuild()) return
  void handleMessageXp(message).catch((error) => {
    console.warn('[bot] Error procesando XP:', errorMessage(error))
  })
  void handleCustomCommand(message).catch((error) => {
    console.warn('[bot] Error en comando personalizado:', errorMessage(error))
  })
})

client.on(Events.MessageUpdate, (oldMessage, newMessage) => {
  void handleMessageUpdate(oldMessage, newMessage).catch((error) => {
    console.warn('[bot] Error registrando edición:', errorMessage(error))
  })
})

client.on(Events.MessageDelete, (message) => {
  void handleMessageDelete(message).catch((error) => {
    console.warn('[bot] Error registrando eliminación:', errorMessage(error))
  })
})

client.on(Events.GuildMemberAdd, (member) => {
  void handleWelcomeMemberAdd(member).catch((error) => {
    console.warn('[bot] Error en bienvenida:', errorMessage(error))
  })
  void handleLogMemberAdd(member).catch((error) => {
    console.warn('[bot] Error registrando ingreso:', errorMessage(error))
  })
})

client.on(Events.GuildMemberRemove, (member) => {
  void handleWelcomeMemberRemove(member).catch((error) => {
    console.warn('[bot] Error en despedida:', errorMessage(error))
  })
  void handleLogMemberRemove(member).catch((error) => {
    console.warn('[bot] Error registrando salida:', errorMessage(error))
  })
})

client.on(Events.GuildMemberUpdate, (oldMember, newMember) => {
  void handleGuildMemberUpdate(oldMember, newMember).catch((error) => {
    console.warn('[bot] Error registrando roles:', errorMessage(error))
  })
})

client.on(Events.MessageReactionAdd, (reaction, user) => {
  void onReactionAdd(reaction, user)
})

client.on(Events.MessageReactionRemove, (reaction, user) => {
  void onReactionRemove(reaction, user)
})

client.on(Events.AutoModerationActionExecution, (execution) => {
  void handleAutoModExecution(execution)
})

client.on(Events.ChannelDelete, (channel) => {
  if ('guild' in channel && channel.guild) {
    handleTicketChannelDelete(channel.id, channel.guild.id)
  }
})

client.on(Events.Error, (error) => {
  console.error('[bot] Error del cliente:', error)
})

async function shutdown(signal: string): Promise<void> {
  console.log(`[bot] ${signal} recibido, cerrando…`)
  try {
    await client.destroy()
  } finally {
    db.close()
    process.exit(0)
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))

await client.login(token).catch((error) => {
  console.error('[bot] No se pudo iniciar sesión:', errorMessage(error))
  process.exit(1)
})
