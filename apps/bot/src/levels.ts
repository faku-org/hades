import type { Message } from 'discord.js'
import {
  addMemberXp,
  getSettings,
  listLevelRoles,
  type MemberLevel,
} from '@hades/core'
import { db, errorMessage, userTag } from './runtime.ts'

const cooldowns = new Map<string, number>()

export function resetLevelsCooldown(): void {
  cooldowns.clear()
}

function randomXp(minValue: number, maxValue: number): number {
  const rawMin = Math.max(0, Math.trunc(minValue))
  const rawMax = Math.max(0, Math.trunc(maxValue))
  const min = Math.min(rawMin, rawMax)
  const max = Math.max(rawMin, rawMax)
  return Math.max(0, Math.floor(min + Math.random() * (max - min + 1)))
}

async function syncLevelRoles(
  message: Message,
  level: MemberLevel,
): Promise<void> {
  const guild = message.guild
  if (!guild) return
  const member =
    message.member ??
    (await guild.members.fetch(message.author.id).catch(() => null))
  if (!member) return
  const botHighest = guild.members.me?.roles.highest.position ?? -1
  const roles = listLevelRoles(db, guild.id).filter(
    (entry) => entry.level <= level.level,
  )
  const seen = new Set<string>()
  for (const entry of roles) {
    if (seen.has(entry.roleId)) continue
    seen.add(entry.roleId)
    try {
      const role =
        guild.roles.cache.get(entry.roleId) ??
        (await guild.roles.fetch(entry.roleId).catch(() => null))
      if (!role || role.managed || role.id === guild.id) continue
      if (role.position >= botHighest) {
        console.warn(
          `[bot] No puedo asignar el rol de nivel ${role.name}: está por encima de mi rol.`,
        )
        continue
      }
      if (member.roles.cache.has(role.id)) continue
      await member.roles.add(role, `Rol por nivel ${level.level} (Hades)`)
    } catch (error) {
      console.warn(
        `[bot] No se pudo asignar el rol de nivel ${entry.roleId}:`,
        errorMessage(error),
      )
    }
  }
}

async function announceLevelUp(
  message: Message,
  level: number,
  channelId: string | null,
  announce: boolean,
): Promise<void> {
  if (!announce) return
  const guild = message.guild
  if (!guild) return
  let channel: unknown = message.channel
  if (channelId) {
    channel = await guild.channels.fetch(channelId).catch(() => null)
  }
  if (!channel) return
  const candidate = channel as {
    isTextBased?: () => boolean
    send?: (payload: { content: string }) => Promise<unknown>
  }
  if (typeof candidate.isTextBased === 'function' && !candidate.isTextBased())
    return
  if (typeof candidate.send !== 'function') return
  await candidate
    .send({ content: `¡<@${message.author.id}> subió a nivel ${level}!` })
    .catch((error) => {
      console.warn('[bot] No se pudo anunciar el nivel:', errorMessage(error))
    })
}

export async function handleMessageXp(message: Message): Promise<void> {
  try {
    if (message.author.bot) return
    const guild = message.guild
    if (!guild) return
    if (!message.content || message.content.trim().length === 0) return
    const settings = getSettings(db, guild.id)
    if (!settings.levelsEnabled) return

    const key = `${guild.id}:${message.author.id}`
    const now = Date.now()
    const cooldownMs = Math.max(0, settings.levelsCooldownSeconds) * 1000
    const last = cooldowns.get(key)
    if (cooldownMs > 0 && last !== undefined && now - last < cooldownMs) return
    cooldowns.set(key, now)

    const xp = randomXp(settings.levelsXpMin, settings.levelsXpMax)
    const result = addMemberXp(db, {
      guildId: guild.id,
      userId: message.author.id,
      userTag: userTag(message.author),
      xp,
    })
    if (!result.leveledUp) return

    await syncLevelRoles(message, result.after)
    await announceLevelUp(
      message,
      result.after.level,
      settings.levelsAnnounceChannelId,
      settings.levelsAnnounce,
    )
  } catch (error) {
    console.warn('[bot] Error procesando XP:', errorMessage(error))
  }
}
