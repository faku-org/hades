import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'runeicons-react'
import { FieldShell } from './FieldShell.tsx'

export interface SelectOption {
  value: string
  label: string
}

interface PopoverPosition {
  top: number
  left: number
  width: number
  maxHeight: number
}

const OPTION_HEIGHT = 36
const MAX_LIST_HEIGHT = 296

function measure(trigger: HTMLButtonElement, count: number): PopoverPosition {
  const rect = trigger.getBoundingClientRect()
  const estimated = Math.min(
    MAX_LIST_HEIGHT,
    Math.max(1, count) * OPTION_HEIGHT + 12,
  )
  const spaceBelow = window.innerHeight - rect.bottom - 10
  const spaceAbove = rect.top - 10
  const openUp = spaceBelow < estimated && spaceAbove > spaceBelow
  const width = Math.min(rect.width, window.innerWidth - 16)
  const left = Math.min(
    Math.max(8, rect.left),
    Math.max(8, window.innerWidth - width - 8),
  )
  return openUp
    ? {
        top: Math.max(8, rect.top - Math.min(estimated, spaceAbove) - 6),
        left,
        width,
        maxHeight: Math.min(MAX_LIST_HEIGHT, Math.max(80, spaceAbove - 6)),
      }
    : {
        top: rect.bottom + 6,
        left,
        width,
        maxHeight: Math.min(MAX_LIST_HEIGHT, Math.max(80, spaceBelow - 6)),
      }
}

export function SelectField({
  label,
  hint,
  error,
  options,
  placeholder,
  className,
  value,
  onChange,
  disabled = false,
}: {
  label: string
  hint?: ReactNode
  error?: string | null
  options: SelectOption[]
  placeholder?: string
  className?: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const id = useId()
  const listId = `${id}-listbox`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [position, setPosition] = useState<PopoverPosition | null>(null)

  const allOptions: SelectOption[] =
    placeholder !== undefined
      ? [{ value: '', label: placeholder }, ...options]
      : options
  const selectedIndex = allOptions.findIndex((option) => option.value === value)
  const selected = selectedIndex >= 0 ? allOptions[selectedIndex] : undefined
  const showPlaceholder = !selected || (selected.value === '' && value === '')

  const close = useCallback((focusTrigger = false) => {
    setOpen(false)
    if (focusTrigger) triggerRef.current?.focus()
  }, [])

  const openList = useCallback(() => {
    if (disabled) return
    setActive(selectedIndex >= 0 ? selectedIndex : 0)
    setOpen(true)
  }, [disabled, selectedIndex])

  const choose = useCallback(
    (nextValue: string) => {
      onChange(nextValue)
      close(true)
    },
    [close, onChange],
  )

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    setPosition(measure(trigger, allOptions.length))
  }, [allOptions.length])

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (triggerRef.current?.contains(target)) return
      if (popoverRef.current?.contains(target)) return
      setOpen(false)
    }
    const onViewportChange = () => updatePosition()
    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('scroll', onViewportChange, true)
    }
  }, [open, updatePosition])

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openList()
        return
      }
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive(
        (current) =>
          (current + step + allOptions.length) % Math.max(allOptions.length, 1),
      )
      return
    }
    if (event.key === 'Home' || event.key === 'End') {
      if (!open) return
      event.preventDefault()
      setActive(event.key === 'Home' ? 0 : Math.max(allOptions.length - 1, 0))
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!open) {
        openList()
        return
      }
      const option = allOptions[active]
      if (option) choose(option.value)
      return
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      close(true)
      return
    }
    if (event.key === 'Tab' && open) close()
  }

  const activeOption = open ? allOptions[active] : undefined
  const activeId = activeOption ? `${listId}-option-${active}` : undefined

  return (
    <FieldShell
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      className={className}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        className="select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? activeId : undefined}
        aria-invalid={Boolean(error)}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
      >
        <span
          className={`select-value ${showPlaceholder ? 'placeholder' : ''}`}
        >
          {selected ? selected.label : (placeholder ?? 'Elegí una opción')}
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open
        ? createPortal(
            <div
              ref={popoverRef}
              className="select-popover"
              style={{
                top: position?.top ?? 0,
                left: position?.left ?? 0,
                width: position?.width,
                maxHeight: position?.maxHeight,
                visibility: position ? 'visible' : 'hidden',
              }}
            >
              <ul
                id={listId}
                role="listbox"
                className="select-list"
                aria-labelledby={id}
              >
                {allOptions.length === 0 ? (
                  <li className="select-empty" role="presentation">
                    No hay opciones disponibles.
                  </li>
                ) : (
                  allOptions.map((option, index) => {
                    const isSelected = option.value === value
                    return (
                      <li
                        key={option.value || `__empty-${index}`}
                        id={`${listId}-option-${index}`}
                        role="option"
                        aria-selected={isSelected}
                        className={`select-option ${index === active ? 'active' : ''} ${isSelected ? 'selected' : ''}`}
                        onPointerDown={(event) => event.preventDefault()}
                        onPointerMove={() => setActive(index)}
                        onClick={() => choose(option.value)}
                      >
                        <span className="select-option-label">
                          {option.label}
                        </span>
                        {isSelected ? (
                          <Check size={14} aria-hidden="true" />
                        ) : null}
                      </li>
                    )
                  })
                )}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </FieldShell>
  )
}
