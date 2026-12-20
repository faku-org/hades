import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { Check, ChevronDown, X } from 'runeicons-react'

export interface RoleOption {
  value: string
  label: string
}

/**
 * Selector de roles con escritura, autocompletado, confirmación y selección
 * múltiple. Los roles elegidos se muestran como chips y se confirman con
 * Enter, con clic en «Listo» o al cerrar el desplegable.
 */
export function RoleCombobox({
  id,
  options,
  value,
  onChange,
  placeholder = 'Buscar rol…',
  max = 25,
  ariaLabel,
}: {
  id?: string
  options: RoleOption[]
  value: string[]
  onChange: (ids: string[]) => void
  placeholder?: string
  max?: number
  ariaLabel: string
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const fallbackId = useId()
  const inputId = id ?? fallbackId

  const selected = value
    .map((id) => options.find((option) => option.value === id))
    .filter((option): option is RoleOption => Boolean(option))

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return options
    return options.filter((option) => option.label.toLowerCase().includes(term))
  }, [options, query])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  useEffect(() => {
    setHighlight(0)
  }, [query, open])

  const toggle = (id: string) => {
    if (value.includes(id)) {
      onChange(value.filter((item) => item !== id))
      return
    }
    if (value.length >= max) return
    onChange([...value, id])
  }

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setHighlight((current) =>
        filtered.length === 0 ? 0 : (current + 1) % filtered.length,
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlight((current) =>
        filtered.length === 0
          ? 0
          : (current - 1 + filtered.length) % filtered.length,
      )
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = filtered[highlight]
      if (!open) setOpen(true)
      else if (option) toggle(option.value)
    } else if (event.key === 'Escape') {
      setOpen(false)
    } else if (event.key === 'Backspace' && query === '' && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className="role-combobox" ref={rootRef}>
      <label className={`combo-field ${open ? 'open' : ''}`} htmlFor={inputId}>
        {selected.map((role) => (
          <span className="combo-chip" key={role.value}>
            <span>{role.label}</span>
            <button
              type="button"
              aria-label={`Quitar ${role.label}`}
              onClick={(event) => {
                event.stopPropagation()
                toggle(role.value)
              }}
            >
              <X size={12} aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={inputId}
          className="combo-input"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          value={query}
          placeholder={selected.length === 0 ? placeholder : ''}
          autoComplete="off"
          onChange={(event) => {
            setQuery(event.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <span className="combo-caret" aria-hidden="true">
          <ChevronDown size={14} />
        </span>
      </label>

      {open ? (
        <div
          className="combo-menu"
          id={listId}
          role="listbox"
          aria-multiselectable="true"
        >
          {filtered.length === 0 ? (
            <div className="combo-empty">Sin roles que coincidan.</div>
          ) : (
            filtered.map((option, index) => {
              const active = value.includes(option.value)
              const disabled = !active && value.length >= max
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  disabled={disabled}
                  className={`combo-option ${active ? 'active' : ''} ${index === highlight ? 'highlight' : ''}`}
                  onPointerEnter={() => setHighlight(index)}
                  onClick={(event) => {
                    event.stopPropagation()
                    toggle(option.value)
                    inputRef.current?.focus()
                  }}
                >
                  <span className="combo-check" aria-hidden="true">
                    {active ? <Check size={13} /> : null}
                  </span>
                  <span className="combo-option-label">{option.label}</span>
                </button>
              )
            })
          )}
          <div className="combo-footer">
            <span>
              {value.length}/{max} elegido(s)
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={(event) => {
                event.stopPropagation()
                setOpen(false)
                setQuery('')
              }}
            >
              Listo
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
