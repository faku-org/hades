import { useEffect, useId, useRef, useState } from 'react'
import { CircleDot, Search, X } from 'runeicons-react'
import type { ResourceEmoji } from '../lib/types.ts'

const UNICODE_GROUPS: { id: string; label: string; emojis: string[] }[] = [
  {
    id: 'caras',
    label: 'Caras',
    emojis: [
      '😀',
      '😃',
      '😄',
      '😁',
      '😆',
      '😅',
      '😂',
      '🙂',
      '🙃',
      '😉',
      '😊',
      '😇',
      '🥰',
      '😍',
      '🤩',
      '😘',
      '😋',
      '😛',
      '😜',
      '🤪',
      '🤔',
      '🤨',
      '😐',
      '😑',
      '😶',
      '🙄',
      '😬',
      '😌',
      '😔',
      '😴',
      '😷',
      '🤒',
      '🤢',
      '🥵',
      '🥶',
      '😵',
      '🤯',
      '🤠',
      '🥳',
      '😎',
      '🤓',
      '🧐',
      '😕',
      '😟',
      '😮',
      '😲',
      '😳',
      '🥺',
      '😢',
      '😭',
      '😱',
      '😡',
      '😈',
      '👻',
      '🤖',
      '💀',
      '🤡',
      '👑',
    ],
  },
  {
    id: 'gestos',
    label: 'Gestos',
    emojis: [
      '👋',
      '🤚',
      '✋',
      '🖖',
      '👌',
      '🤌',
      '🤏',
      '✌️',
      '🤞',
      '🤟',
      '🤘',
      '🤙',
      '👈',
      '👉',
      '👆',
      '👇',
      '☝️',
      '👍',
      '👎',
      '✊',
      '👊',
      '🤛',
      '🤜',
      '👏',
      '🙌',
      '👐',
      '🤲',
      '🤝',
      '🙏',
      '💪',
    ],
  },
  {
    id: 'simbolos',
    label: 'Símbolos',
    emojis: [
      '❤️',
      '🧡',
      '💛',
      '💚',
      '💙',
      '💜',
      '🖤',
      '🤍',
      '💔',
      '💕',
      '💖',
      '💯',
      '✅',
      '❌',
      '⚠️',
      '❗',
      '❓',
      '✨',
      '⭐',
      '🌟',
      '🔥',
      '💧',
      '⚡',
      '🎉',
      '🎊',
      '🎈',
      '🎁',
      '🏆',
      '🥇',
      '🎯',
      '🔔',
      '🔒',
      '🔓',
      '🔑',
      '💎',
      '🎫',
      '📣',
      '📢',
      '💬',
      '💭',
    ],
  },
  {
    id: 'cosas',
    label: 'Cosas',
    emojis: [
      '🐶',
      '🐱',
      '🐭',
      '🐹',
      '🐰',
      '🦊',
      '🐻',
      '🐼',
      '🐨',
      '🐯',
      '🦁',
      '🐮',
      '🐷',
      '🐸',
      '🐵',
      '🐧',
      '🐦',
      '🦄',
      '🐝',
      '🦋',
      '🐢',
      '🐍',
      '🐙',
      '🦀',
      '🐬',
      '🐳',
      '🐟',
      '🌵',
      '🌲',
      '🌿',
      '🍀',
      '🌸',
      '🌻',
      '🌹',
      '🍎',
      '🍉',
      '🍓',
      '🍕',
      '🍔',
      '🍩',
      '🎂',
      '☕',
    ],
  },
]

function emojiApiText(emoji: ResourceEmoji): string {
  return `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`
}

/** Campo de emoji con selector: emojis unicode y emojis personalizados del servidor. */
export function EmojiField({
  value,
  onChange,
  emojis,
  ariaLabel,
}: {
  value: string
  onChange: (value: string) => void
  emojis: ResourceEmoji[]
  ariaLabel: string
}) {
  const [open, setOpen] = useState(false)
  const [group, setGroup] = useState(UNICODE_GROUPS[0]!.id)
  const [serverQuery, setServerQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const dialogId = useId()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const activeGroup =
    UNICODE_GROUPS.find((item) => item.id === group) ?? UNICODE_GROUPS[0]!
  const filteredServer = emojis.filter((emoji) =>
    emoji.name.toLowerCase().includes(serverQuery.trim().toLowerCase()),
  )

  const pick = (next: string) => {
    onChange(next)
    setOpen(false)
  }

  return (
    <div className="emoji-field" ref={rootRef}>
      <input
        className="input emoji-input"
        aria-label={ariaLabel}
        placeholder="🎉"
        value={value}
        maxLength={64}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        className="emoji-open"
        aria-label={`Abrir selector de emojis (${ariaLabel})`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        title="Elegir emoji"
        onClick={() => setOpen((current) => !current)}
      >
        <CircleDot size={17} aria-hidden="true" />
      </button>

      {open ? (
        <div
          className="emoji-popover"
          id={dialogId}
          role="dialog"
          aria-label="Elegir emoji"
        >
          <div className="emoji-popover-head">
            <strong>Elegir emoji</strong>
            <button
              type="button"
              className="icon-btn"
              aria-label="Cerrar selector de emojis"
              onClick={() => setOpen(false)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="emoji-section">
            <span className="emoji-section-label">Del servidor</span>
            <label className="emoji-search">
              <Search size={13} aria-hidden="true" />
              <input
                value={serverQuery}
                placeholder="Buscar emoji del servidor…"
                aria-label="Buscar emoji del servidor"
                onChange={(event) => setServerQuery(event.target.value)}
              />
            </label>
            {emojis.length === 0 ? (
              <p className="emoji-empty">
                Este servidor no tiene emojis personalizados.
              </p>
            ) : filteredServer.length === 0 ? (
              <p className="emoji-empty">Sin resultados.</p>
            ) : (
              <div className="emoji-grid server">
                {filteredServer.map((emoji) => (
                  <button
                    key={emoji.id}
                    type="button"
                    className="emoji-cell"
                    aria-label={`Usar emoji ${emoji.name}`}
                    title={`:${emoji.name}:`}
                    onClick={() => pick(emojiApiText(emoji))}
                  >
                    {emoji.url ? (
                      <img src={emoji.url} alt="" loading="lazy" />
                    ) : (
                      <span className="emoji-fallback" aria-hidden="true">
                        {emoji.name.slice(0, 2)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="emoji-section">
            <span className="emoji-section-label">Emojis</span>
            <div
              className="emoji-tabs"
              role="tablist"
              aria-label="Categorías de emojis"
            >
              {UNICODE_GROUPS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={item.id === activeGroup.id}
                  className={`emoji-tab ${item.id === activeGroup.id ? 'active' : ''}`}
                  onClick={() => setGroup(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="emoji-grid">
              {activeGroup.emojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="emoji-cell unicode"
                  aria-label={`Usar emoji ${emoji}`}
                  onClick={() => pick(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
