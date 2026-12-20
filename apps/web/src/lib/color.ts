export interface Hsv {
  /** 0–360 */
  hue: number
  /** 0–100 */
  saturation: number
  /** 0–100 */
  value: number
}

export const clamp = (n: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, n))

export const isHexColor = (value: string): boolean =>
  /^#[0-9a-f]{6}$/i.test(value.trim())

const channel = (n: number): string =>
  Math.round(clamp(n, 0, 255))
    .toString(16)
    .padStart(2, '0')

export const rgbToHex = (r: number, g: number, b: number): string =>
  `#${channel(r)}${channel(g)}${channel(b)}`

export const hexToRgb = (
  hex: string,
): { r: number; g: number; b: number } | null => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return null
  const n = Number.parseInt(match[1]!, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

export const hexToHsv = (hex: string): Hsv | null => {
  const rgb = hexToRgb(hex)
  if (!rgb) return null
  const r = rgb.r / 255
  const g = rgb.g / 255
  const b = rgb.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  let hue = 0
  if (delta !== 0) {
    if (max === r) hue = 60 * (((g - b) / delta) % 6)
    else if (max === g) hue = 60 * ((b - r) / delta + 2)
    else hue = 60 * ((r - g) / delta + 4)
  }
  if (hue < 0) hue += 360
  return {
    hue,
    saturation: max === 0 ? 0 : (delta / max) * 100,
    value: max * 100,
  }
}

export const hsvToHex = ({ hue, saturation, value }: Hsv): string => {
  const h = (((hue % 360) + 360) % 360) / 60
  const s = clamp(saturation, 0, 100) / 100
  const v = clamp(value, 0, 100) / 100
  const c = v * s
  const x = c * (1 - Math.abs((h % 2) - 1))
  const m = v - c
  let rgb: [number, number, number] = [0, 0, 0]
  if (h < 1) rgb = [c, x, 0]
  else if (h < 2) rgb = [x, c, 0]
  else if (h < 3) rgb = [0, c, x]
  else if (h < 4) rgb = [0, x, c]
  else if (h < 5) rgb = [x, 0, c]
  else rgb = [c, 0, x]
  return rgbToHex((rgb[0] + m) * 255, (rgb[1] + m) * 255, (rgb[2] + m) * 255)
}

export const nudgeHsv = (
  hsv: Hsv,
  key: string,
  shift: boolean,
): { hsv: Hsv; handled: boolean } => {
  const step = shift ? 10 : 1
  switch (key) {
    case 'ArrowLeft':
      return {
        hsv: { ...hsv, saturation: clamp(hsv.saturation - step, 0, 100) },
        handled: true,
      }
    case 'ArrowRight':
      return {
        hsv: { ...hsv, saturation: clamp(hsv.saturation + step, 0, 100) },
        handled: true,
      }
    case 'ArrowUp':
      return {
        hsv: { ...hsv, value: clamp(hsv.value + step, 0, 100) },
        handled: true,
      }
    case 'ArrowDown':
      return {
        hsv: { ...hsv, value: clamp(hsv.value - step, 0, 100) },
        handled: true,
      }
    default:
      return { hsv, handled: false }
  }
}

export const nudgeHue = (
  hue: number,
  key: string,
  shift: boolean,
): { hue: number; handled: boolean } => {
  const step = shift ? 10 : 1
  if (key === 'ArrowLeft' || key === 'ArrowDown')
    return { hue: (((hue - step) % 360) + 360) % 360, handled: true }
  if (key === 'ArrowRight' || key === 'ArrowUp')
    return { hue: (hue + step) % 360, handled: true }
  if (key === 'Home') return { hue: 0, handled: true }
  if (key === 'End') return { hue: 359, handled: true }
  return { hue, handled: false }
}
