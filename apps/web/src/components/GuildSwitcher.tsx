import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'runeicons-react'
import { guildIconUrl, initials } from '../lib/format.ts'
import type { SessionGuild } from '../lib/types.ts'

function GuildIcon({ guild }: { guild: SessionGuild }) {
  const icon = guildIconUrl(guild.id, guild.icon, 64)
  return icon ? (
    <img className="guild-icon" src={icon} alt="" />
  ) : (
    <span className="guild-icon guild-icon-fallback" aria-hidden="true">
      {initials(guild.name)}
    </span>
  )
}

export function GuildSwitcher({
  guilds,
  value,
  onChange,
}: {
  guilds: SessionGuild[]
  value: string
  onChange: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const selected = guilds.find((guild) => guild.id === value) ?? guilds[0]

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

  if (!selected) return null

  return (
    <div className="guild-switcher" ref={rootRef}>
      <span className="guild-switcher-label" id="guild-switcher-label">
        Servidor
      </span>
      <button
        type="button"
        className="guild-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby="guild-switcher-label guild-current-name"
        onClick={() => setOpen((current) => !current)}
      >
        <GuildIcon guild={selected} />
        <span className="guild-current-name" id="guild-current-name">
          {selected.name}
        </span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open ? (
        <div className="guild-menu" role="listbox" aria-label="Elegir servidor">
          {guilds.map((guild) => {
            const active = guild.id === selected.id
            return (
              <button
                key={guild.id}
                type="button"
                role="option"
                aria-selected={active}
                className={`guild-option ${active ? 'active' : ''}`}
                onClick={() => {
                  onChange(guild.id)
                  setOpen(false)
                }}
              >
                <GuildIcon guild={guild} />
                <span className="guild-option-name">{guild.name}</span>
                {active ? <Check size={15} aria-hidden="true" /> : undefined}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
