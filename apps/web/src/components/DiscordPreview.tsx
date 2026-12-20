import type { ReactNode } from 'react'
import { ShieldCheck } from 'runeicons-react'
import type { EmbedInput } from '../lib/types.ts'
import { formatHexColorOrNull } from '../lib/format.ts'

function isImageUrl(url: string | null | undefined): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()))
}

export function DiscordPreview({
  content,
  embed,
  buttonLabel,
  footerNote,
}: {
  content?: string | null
  embed?: EmbedInput | null
  buttonLabel?: string
  footerNote?: ReactNode
}) {
  const color = formatHexColorOrNull(embed?.color) ?? '#b7f36b'
  const fields = (embed?.fields ?? []).filter(
    (field) => field.name.trim() || field.value.trim(),
  )
  const hasEmbedContent = Boolean(
    embed &&
    (embed.title?.trim() ||
      embed.description?.trim() ||
      fields.length > 0 ||
      embed.authorName?.trim() ||
      embed.imageUrl?.trim()),
  )

  return (
    <div className="discord-preview" aria-label="Vista previa en Discord">
      <div className="dc-message">
        <span className="dc-avatar" aria-hidden="true">
          <ShieldCheck size={20} />
        </span>
        <div className="dc-body">
          <div className="dc-meta">
            <strong>Hades</strong>
            <span className="dc-bot">BOT</span>
            <span className="dc-time">hoy a las 21:00</span>
          </div>
          {content?.trim() ? <p className="dc-content">{content}</p> : null}
          {hasEmbedContent && embed ? (
            <div className="dc-embed" style={{ borderColor: color }}>
              <div className="dc-embed-main">
                {embed.authorName?.trim() ? (
                  <div className="dc-embed-author">
                    {isImageUrl(embed.authorIconUrl) ? (
                      <img src={embed.authorIconUrl.trim()} alt="" />
                    ) : null}
                    {embed.authorName.trim()}
                  </div>
                ) : null}
                {embed.title?.trim() ? (
                  <div className="dc-embed-title">{embed.title}</div>
                ) : null}
                {embed.description?.trim() ? (
                  <div className="dc-embed-description">
                    {embed.description}
                  </div>
                ) : null}
                {fields.length > 0 ? (
                  <div className="dc-embed-fields">
                    {fields.map((field, index) => (
                      <div
                        key={`${field.name}-${index}`}
                        className={`dc-embed-field ${field.inline ? 'inline' : ''}`}
                      >
                        <span>{field.name || 'Campo'}</span>
                        <p>{field.value || '—'}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
                {isImageUrl(embed.imageUrl) ? (
                  <img
                    className="dc-embed-image"
                    src={embed.imageUrl.trim()}
                    alt=""
                    loading="lazy"
                  />
                ) : null}
                {embed.footerText?.trim() ? (
                  <div className="dc-embed-footer">
                    {isImageUrl(embed.footerIconUrl) ? (
                      <img src={embed.footerIconUrl.trim()} alt="" />
                    ) : null}
                    {embed.footerText.trim()}
                  </div>
                ) : null}
              </div>
              {isImageUrl(embed.thumbnailUrl) ? (
                <img
                  className="dc-embed-thumb"
                  src={embed.thumbnailUrl.trim()}
                  alt=""
                  loading="lazy"
                />
              ) : null}
            </div>
          ) : null}
          {!hasEmbedContent && !content?.trim() ? (
            <div className="dc-empty">
              El mensaje todavía no tiene contenido. Completá el formulario para
              verlo acá.
            </div>
          ) : null}
          {buttonLabel?.trim() ? (
            <div className="dc-components">
              <span className="dc-button">{buttonLabel.trim()}</span>
            </div>
          ) : null}
        </div>
      </div>
      {footerNote ? <div className="dc-preview-note">{footerNote}</div> : null}
    </div>
  )
}
