import type { ReactNode } from 'react'
import { formatDateTime, initials } from '../lib/format.ts'
import type { TranscriptMessage } from '../lib/types.ts'
import { Pill } from './ui.tsx'

export function MessageCard({
  message,
  id,
  highlighted = false,
  action,
  children,
}: {
  message: TranscriptMessage
  id?: string
  highlighted?: boolean
  action?: ReactNode
  children?: ReactNode
}) {
  return (
    <div id={id} className={`message-card ${highlighted ? 'is-marked' : ''}`}>
      <div className="message-head">
        {message.authorAvatarUrl ? (
          <img
            className="message-avatar"
            src={message.authorAvatarUrl}
            alt=""
            loading="lazy"
          />
        ) : (
          <span
            className="message-avatar message-avatar-fallback"
            aria-hidden="true"
          >
            {initials(message.authorTag)}
          </span>
        )}
        <div className="message-meta">
          <div className="item-title-line">
            <strong>{message.authorTag}</strong>
            {message.bot ? <Pill tone="info">BOT</Pill> : null}
          </div>
          <span className="message-time">
            {formatDateTime(message.timestamp)}
          </span>
        </div>
        {action ? <div className="message-action">{action}</div> : null}
      </div>
      {message.content.trim() ? (
        <p className="message-content">{message.content}</p>
      ) : null}
      {message.attachments.length > 0 ? (
        <ul className="message-attachments">
          {message.attachments.map((attachment, index) => (
            <li key={`${attachment.url}-${index}`}>
              <a
                href={attachment.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {attachment.name || attachment.url}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {message.embeds.length > 0 ? (
        <div className="message-embeds">
          {message.embeds.map((embed, index) => (
            <div
              className="message-embed"
              key={`${embed.title ?? 'embed'}-${index}`}
            >
              {embed.title ? <strong>{embed.title}</strong> : null}
              {embed.description ? <p>{embed.description}</p> : null}
            </div>
          ))}
        </div>
      ) : null}
      {children}
    </div>
  )
}
