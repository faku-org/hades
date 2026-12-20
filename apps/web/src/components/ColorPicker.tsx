import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import {
  clamp,
  hexToHsv,
  hsvToHex,
  isHexColor,
  nudgeHsv,
  nudgeHue,
  type Hsv,
} from '../lib/color.ts'

const DEFAULT_HSV: Hsv = { hue: 84, saturation: 56, value: 95 }

export const COLOR_SUGGESTIONS = [
  '#b7f36b',
  '#8ecbff',
  '#f4c152',
  '#ff6b6b',
  '#7ee2a8',
  '#c69bff',
  '#ff9f6b',
  '#4f6df5',
]

/**
 * Selector de color propio (area saturacion/brillo + tono + hex + sugerencias),
 * sin `input[type=color]` para no abrir el dialogo del sistema operativo.
 */
export function ColorPicker({
  value,
  onChange,
  label,
  suggestions = COLOR_SUGGESTIONS,
}: {
  value: string
  onChange: (hex: string) => void
  label: string
  suggestions?: string[]
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const padRef = useRef<HTMLDivElement>(null)
  const hueRef = useRef<HTMLDivElement>(null)
  const dragging = useRef<'pad' | 'hue' | null>(null)
  const hexId = useId()
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')

  const valid = isHexColor(value)
  const hsv = (valid ? hexToHsv(value) : null) ?? DEFAULT_HSV
  const hex = hsvToHex(hsv)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: globalThis.PointerEvent) => {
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

  const pickFromPad = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect()
    if (!rect) return
    const saturation = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100)
    const valuePct = clamp(
      (1 - (clientY - rect.top) / rect.height) * 100,
      0,
      100,
    )
    onChange(hsvToHex({ ...hsv, saturation, value: valuePct }))
  }

  const pickFromHue = (clientX: number) => {
    const rect = hueRef.current?.getBoundingClientRect()
    if (!rect) return
    const hue = clamp(((clientX - rect.left) / rect.width) * 360, 0, 359)
    onChange(hsvToHex({ ...hsv, hue }))
  }

  const onPadPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    dragging.current = 'pad'
    event.currentTarget.setPointerCapture?.(event.pointerId)
    pickFromPad(event.clientX, event.clientY)
  }

  const onHuePointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    dragging.current = 'hue'
    event.currentTarget.setPointerCapture?.(event.pointerId)
    pickFromHue(event.clientX)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current === 'pad') pickFromPad(event.clientX, event.clientY)
    else if (dragging.current === 'hue') pickFromHue(event.clientX)
  }

  const stopDragging = () => {
    dragging.current = null
  }

  return (
    <div className="color-picker" ref={rootRef}>
      <button
        type="button"
        className="color-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${valid ? value.trim() : 'sin color válido'}`}
        onClick={() => setOpen((current) => !current)}
      >
        <span
          className="color-trigger-swatch"
          aria-hidden="true"
          style={{ backgroundColor: valid ? value.trim() : hex }}
        />
      </button>

      {open ? (
        <div className="color-popover" role="dialog" aria-label={label}>
          <div
            ref={padRef}
            className="color-pad"
            role="slider"
            tabIndex={0}
            aria-label="Saturación y brillo"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsv.saturation)}
            aria-valuetext={`Saturación ${Math.round(hsv.saturation)}%, brillo ${Math.round(hsv.value)}%, ${hex}`}
            onKeyDown={(event) => {
              const next = nudgeHsv(hsv, event.key, event.shiftKey)
              if (next.handled) {
                event.preventDefault()
                onChange(hsvToHex(next.hsv))
              }
            }}
            onPointerDown={onPadPointer}
            onPointerMove={onPointerMove}
            onPointerUp={stopDragging}
            onPointerCancel={stopDragging}
          >
            <svg
              className="color-pad-bg"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`sat-${uid}`} x1="0" x2="1">
                  <stop offset="0" stopColor="#fff" />
                  <stop offset="1" stopColor={`hsl(${hsv.hue} 100% 50%)`} />
                </linearGradient>
                <linearGradient id={`val-${uid}`} x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0" stopColor="#000" />
                  <stop offset="1" stopColor="transparent" />
                </linearGradient>
              </defs>
              <rect width="100" height="100" fill={`url(#sat-${uid})`} />
              <rect width="100" height="100" fill={`url(#val-${uid})`} />
            </svg>
            <span
              className="color-pad-thumb"
              aria-hidden="true"
              style={{
                left: `${hsv.saturation}%`,
                top: `${100 - hsv.value}%`,
                backgroundColor: hex,
              }}
            />
          </div>

          <div
            ref={hueRef}
            className="color-hue"
            role="slider"
            tabIndex={0}
            aria-label="Tono"
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.hue)}
            aria-valuetext={`Tono ${Math.round(hsv.hue)}°, ${hex}`}
            onKeyDown={(event) => {
              const next = nudgeHue(hsv.hue, event.key, event.shiftKey)
              if (next.handled) {
                event.preventDefault()
                onChange(hsvToHex({ ...hsv, hue: next.hue }))
              }
            }}
            onPointerDown={onHuePointer}
            onPointerMove={onPointerMove}
            onPointerUp={stopDragging}
            onPointerCancel={stopDragging}
          >
            <svg
              className="color-hue-bg"
              viewBox="0 0 100 10"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`hue-${uid}`} x1="0" x2="1">
                  <stop offset="0" stopColor="#f00" />
                  <stop offset="0.17" stopColor="#ff0" />
                  <stop offset="0.33" stopColor="#0f0" />
                  <stop offset="0.5" stopColor="#0ff" />
                  <stop offset="0.67" stopColor="#00f" />
                  <stop offset="0.83" stopColor="#f0f" />
                  <stop offset="1" stopColor="#f00" />
                </linearGradient>
              </defs>
              <rect width="100" height="10" fill={`url(#hue-${uid})`} />
            </svg>
            <span
              className="color-hue-thumb"
              aria-hidden="true"
              style={{ left: `${(hsv.hue / 360) * 100}%` }}
            />
          </div>

          <label className="color-hex-label" htmlFor={hexId}>
            Hex
          </label>
          <input
            id={hexId}
            className="input mono color-hex-input"
            value={value}
            maxLength={7}
            placeholder="#b7f36b"
            onChange={(event) => onChange(event.target.value)}
          />

          <span className="color-suggested-label">Sugeridos</span>
          <div className="color-swatches">
            {suggestions.map((color) => (
              <button
                key={color}
                type="button"
                className="color-swatch"
                aria-label={`Usar color ${color}`}
                aria-pressed={valid && color.toLowerCase() === hex}
                style={{ backgroundColor: color }}
                title={color}
                onClick={() => onChange(color)}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
