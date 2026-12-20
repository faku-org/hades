const dateFormatter = new Intl.DateTimeFormat('es-UY', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'America/Montevideo',
})

const dateTimeFormatter = new Intl.DateTimeFormat('es-UY', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Montevideo',
})

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return dateFormatter.format(date)
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return dateTimeFormatter.format(date)
}

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000)
  const abs = Math.abs(diffSeconds)
  const formatter = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })
  if (abs < 60) return formatter.format(diffSeconds, 'second')
  if (abs < 3600)
    return formatter.format(Math.round(diffSeconds / 60), 'minute')
  if (abs < 86_400)
    return formatter.format(Math.round(diffSeconds / 3600), 'hour')
  if (abs < 2_592_000)
    return formatter.format(Math.round(diffSeconds / 86_400), 'day')
  return formatter.format(Math.round(diffSeconds / 2_592_000), 'month')
}

export function formatDurationSeconds(
  seconds: number | null | undefined,
): string {
  if (!seconds) return '—'
  const days = Math.floor(seconds / 86_400)
  const hours = Math.floor((seconds % 86_400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const parts: string[] = []
  if (days) parts.push(`${days}d`)
  if (hours) parts.push(`${hours}h`)
  if (minutes) parts.push(`${minutes}m`)
  return parts.join(' ') || `${seconds}s`
}

export function formatShortDay(date: string): string {
  const parsed = new Date(`${date}T12:00:00Z`)
  return new Intl.DateTimeFormat('es-UY', {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parsed)
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2)
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || '?'
}

export function discordAvatarUrl(
  userId: string,
  avatar: string | null | undefined,
  size = 64,
): string | null {
  if (!avatar) return null
  const ext = avatar.startsWith('a_') ? 'gif' : 'png'
  return `https://cdn.discordapp.com/avatars/${userId}/${avatar}.${ext}?size=${size}`
}

export function guildIconUrl(
  guildId: string,
  icon: string | null | undefined,
  size = 64,
): string | null {
  if (!icon) return null
  const ext = icon.startsWith('a_') ? 'gif' : 'png'
  return `https://cdn.discordapp.com/icons/${guildId}/${icon}.${ext}?size=${size}`
}

export function formatColorHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`
}

export function formatHexColorOrNull(
  hex: string | null | undefined,
): string | null {
  if (!hex) return null
  const match = hex.trim().match(/^#?([0-9a-fA-F]{6})$/)
  return match ? `#${match[1]}` : null
}
