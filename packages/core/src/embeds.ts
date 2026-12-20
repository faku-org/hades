import type { DiscordEmbedPayload, EmbedInput } from './types.ts'
import { hexToInt } from './utils.ts'

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

function clean(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

/**
 * Valida y normaliza un embed para la API de Discord. Lanza ValidationError con
 * un mensaje en español apto para mostrar en el panel.
 */
export function normalizeEmbed(input: EmbedInput): DiscordEmbedPayload {
  const embed: DiscordEmbedPayload = {}
  const title = clean(input.title)
  const description = clean(input.description)
  if (title) {
    if (title.length > 256)
      throw new ValidationError(
        'El título no puede superar los 256 caracteres.',
      )
    embed.title = title
  }
  if (description) {
    if (description.length > 4096) {
      throw new ValidationError(
        'La descripción no puede superar los 4096 caracteres.',
      )
    }
    embed.description = description
  }

  const colorInput = clean(input.color)
  if (colorInput) {
    const color = hexToInt(colorInput)
    if (color === null)
      throw new ValidationError(
        'El color debe ser hexadecimal, por ejemplo #b7f36b.',
      )
    embed.color = color
  } else {
    embed.color = 0xb7f36b
  }

  const authorName = clean(input.authorName)
  if (authorName) {
    if (authorName.length > 256)
      throw new ValidationError('El autor no puede superar los 256 caracteres.')
    const icon = clean(input.authorIconUrl)
    if (icon && !isHttpUrl(icon))
      throw new ValidationError('La URL del icono del autor no es válida.')
    embed.author = icon
      ? { name: authorName, icon_url: icon }
      : { name: authorName }
  }

  const footerText = clean(input.footerText)
  if (footerText) {
    if (footerText.length > 2048)
      throw new ValidationError('El pie no puede superar los 2048 caracteres.')
    const icon = clean(input.footerIconUrl)
    if (icon && !isHttpUrl(icon))
      throw new ValidationError('La URL del icono del pie no es válida.')
    embed.footer = icon
      ? { text: footerText, icon_url: icon }
      : { text: footerText }
  }

  for (const key of ['imageUrl', 'thumbnailUrl'] as const) {
    const url = clean(input[key])
    if (!url) continue
    if (!isHttpUrl(url))
      throw new ValidationError(
        'Las URLs de imagen deben empezar con http:// o https://.',
      )
    if (key === 'imageUrl') embed.image = { url }
    else embed.thumbnail = { url }
  }

  const fields = (input.fields ?? []).filter(
    (field) => clean(field.name) || clean(field.value),
  )
  if (fields.length > 25)
    throw new ValidationError('Un embed puede tener como máximo 25 campos.')
  if (fields.length > 0) {
    embed.fields = fields.map((field, index) => {
      const name = clean(field.name)
      const value = clean(field.value)
      if (!name || !value) {
        throw new ValidationError(
          `El campo ${index + 1} necesita nombre y valor.`,
        )
      }
      if (name.length > 256)
        throw new ValidationError(
          `El nombre del campo ${index + 1} supera los 256 caracteres.`,
        )
      if (value.length > 1024)
        throw new ValidationError(
          `El valor del campo ${index + 1} supera los 1024 caracteres.`,
        )
      return { name, value, inline: Boolean(field.inline) }
    })
  }

  const total =
    (embed.title?.length ?? 0) +
    (embed.description?.length ?? 0) +
    (embed.footer?.text.length ?? 0) +
    (embed.author?.name.length ?? 0) +
    (embed.fields ?? []).reduce(
      (sum, field) => sum + field.name.length + field.value.length,
      0,
    )
  if (total > 6000)
    throw new ValidationError('El embed supera los 6000 caracteres en total.')

  const hasContent =
    embed.title ||
    embed.description ||
    embed.fields?.length ||
    embed.image ||
    embed.thumbnail ||
    embed.author
  if (!hasContent)
    throw new ValidationError(
      'El embed necesita al menos un título, una descripción o un campo.',
    )

  return embed
}

/** Valida el JSON que manda el panel antes de guardarlo o enviarlo. */
export function parseEmbedInput(raw: unknown): DiscordEmbedPayload {
  if (!raw || typeof raw !== 'object')
    throw new ValidationError('El embed no es válido.')
  const value = raw as Record<string, unknown>
  const fields = Array.isArray(value.fields)
    ? value.fields.map((field) => {
        const item = (field ?? {}) as Record<string, unknown>
        return {
          name: typeof item.name === 'string' ? item.name : '',
          value: typeof item.value === 'string' ? item.value : '',
          inline: Boolean(item.inline),
        }
      })
    : undefined
  const str = (key: string): string | null | undefined =>
    typeof value[key] === 'string'
      ? (value[key] as string)
      : value[key] === null
        ? null
        : undefined
  return normalizeEmbed({
    title: str('title'),
    description: str('description'),
    color: str('color'),
    authorName: str('authorName'),
    authorIconUrl: str('authorIconUrl'),
    footerText: str('footerText'),
    footerIconUrl: str('footerIconUrl'),
    imageUrl: str('imageUrl'),
    thumbnailUrl: str('thumbnailUrl'),
    fields,
  })
}

export function ticketPanelEmbed(input: {
  title: string
  description: string
  color: string
}): DiscordEmbedPayload {
  const embed: DiscordEmbedPayload = {
    title: input.title.trim().slice(0, 256) || '¿Necesitás ayuda?',
    description:
      input.description.trim().slice(0, 4096) ||
      'Abrí un ticket y el equipo te responde.',
    color: hexToInt(input.color) ?? 0xb7f36b,
  }
  return embed
}
