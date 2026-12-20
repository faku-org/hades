export const MAX_TIMEOUT_MS = 28 * 24 * 60 * 60 * 1000

const DURATION_PART = /(\d+)\s*(s|m|h|d|w)/gi

/** Convierte "10m", "2h30m" o "1d" a milisegundos. Devuelve null si no es válido. */
export function parseDuration(input: string): number | null {
  const value = input.trim().toLowerCase()
  const compact = value.replace(/\s+/g, '')
  if (!compact) return null
  let total = 0
  let consumed = 0
  for (const match of compact.matchAll(DURATION_PART)) {
    const amount = Number(match[1])
    const unit = match[2] as string
    const factor =
      unit === 's'
        ? 1000
        : unit === 'm'
          ? 60_000
          : unit === 'h'
            ? 3_600_000
            : unit === 'd'
              ? 86_400_000
              : 604_800_000
    if (!Number.isFinite(amount) || amount <= 0) return null
    total += amount * factor
    consumed += match[0].length
  }
  if (total === 0 || consumed !== compact.length) return null
  return total
}

export function formatDuration(ms: number): string {
  if (ms <= 0) return '0s'
  const units: [string, number][] = [
    ['d', 86_400_000],
    ['h', 3_600_000],
    ['m', 60_000],
    ['s', 1000],
  ]
  let rest = Math.floor(ms / 1000) * 1000
  let out = ''
  for (const [unit, size] of units) {
    const amount = Math.floor(rest / size)
    if (amount > 0) {
      out += `${amount}${unit}`
      rest -= amount * size
    }
  }
  return out || '0s'
}

/** Normaliza texto para nombres de canal: minúsculas, sin acentos, guiones. */
export function slugify(text: string, maxLength = 80): string {
  const slug = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug.slice(0, maxLength).replace(/-+$/g, '') || 'usuario'
}

/** Normaliza el nombre de un comando personalizado. Devuelve null si no sirve. */
export function normalizeCommandName(input: string): string | null {
  const name = input
    .trim()
    .toLowerCase()
    .replace(/^[!/]/, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '')
  if (name.length < 1 || name.length > 32) return null
  return name
}

/**
 * Clave estable para emojis: unicode tal cual, o "name:id" para emojis custom.
 * Acepta `<:name:id>`, `<a:name:id>`, `name:id` o un emoji unicode.
 */
export function normalizeEmojiKey(input: string): string | null {
  const raw = input.trim()
  if (!raw) return null
  const custom = raw.match(/^<?(a?):?([a-zA-Z0-9_]{2,32}):(\d{5,25})>?$/)
  if (custom) {
    const animated = custom[1] === 'a'
    const name = custom[2]
    const id = custom[3]
    return animated ? `a:${name}:${id}` : `${name}:${id}`
  }
  const plainCustom = raw.match(/^([a-zA-Z0-9_]{2,32}):(\d{5,25})$/)
  if (plainCustom) return `${plainCustom[1]}:${plainCustom[2]}`
  // Unicode: sin espacios, sin ":" (eso sería un emoji custom mal formado) y corto.
  if (raw.includes(':') || /\s/.test(raw) || raw.length > 32) return null
  return raw
}

/** Formato que espera la API de Discord para reaccionar: unicode o `name:id`. */
export function emojiForApi(key: string): string {
  if (key.startsWith('a:')) {
    const [, name, id] = key.split(':')
    return `${name}:${id}`
  }
  return key
}

/** Convierte la clave guardada al formato que Discord devuelve en los eventos. */
export function emojiKeyFromParts(
  name: string | null,
  id: string | null,
  animated = false,
): string {
  if (id && name) return animated ? `a:${name}:${id}` : `${name}:${id}`
  return name ?? ''
}

export function renderCustomCommand(
  template: string,
  vars: {
    user: string
    userId: string
    username: string
    server: string
    count: number
    channel: string
  },
): string {
  return template
    .replaceAll('{user}', vars.user)
    .replaceAll('{userId}', vars.userId)
    .replaceAll('{username}', vars.username)
    .replaceAll('{server}', vars.server)
    .replaceAll('{count}', String(vars.count))
    .replaceAll('{channel}', vars.channel)
}

export function hexToInt(hex: string): number | null {
  const match = hex.trim().match(/^#?([0-9a-fA-F]{6})$/)
  if (!match) return null
  return Number.parseInt(match[1] as string, 16)
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
