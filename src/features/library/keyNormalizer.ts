// Normalizador de tonalidad a KeyId Camelot. Reutiliza pitchClass/parseKeyId (sin tablas nuevas de 24 claves).
import { KEYS_24 } from '../../data/keys24'
import { idOf, parseKeyId, pitchClass, wrap } from '../../data/theory/pitch'
import type { KeyId, Mode } from '../../types'

// Índice inverso: [modo][pitch class de la tónica] → KeyId
const BY_PC: Record<Mode, Partial<Record<number, KeyId>>> = { major: {}, minor: {} }
for (const k of KEYS_24) BY_PC[parseKeyId(k.id).mode][pitchClass(k.id)] = k.id

const LETTER_PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
const mod12 = (x: number): number => ((x % 12) + 12) % 12

/** Clave entera de Traktor (MUSICAL_KEY): 0–11 mayor Do..Si, 12–23 menor Do..Si. */
export function traktorKeyToId(value: unknown): KeyId | null {
  const n = typeof value === 'string' && /^\d{1,2}$/.test(value.trim()) ? Number(value) : value
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 23) return null
  return n < 12 ? (BY_PC.major[n] ?? null) : (BY_PC.minor[n - 12] ?? null)
}

/**
 * Acepta Camelot (8A, 08a), Open Key (1m, 4d), notación estándar (Am, A minor, F#m, Dbmaj,
 * G♯ minor, enarmónicos). Cualquier otra cosa → null. Los enteros de Traktor van en traktorKeyToId.
 */
export function normalizeKey(raw: unknown): KeyId | null {
  if (typeof raw !== 'string') return null
  const s = raw.trim().replace(/♯/g, '#').replace(/♭/g, 'b')
  if (s === '' || s.length > 20) return null

  const cam = /^0?(1[0-2]|[1-9])\s*([abAB])$/.exec(s)
  if (cam) return idOf(Number(cam[1]), cam[2].toLowerCase() === 'b' ? 'major' : 'minor')

  const open = /^0?(1[0-2]|[1-9])\s*([dmDM])$/.exec(s)
  if (open) {
    // openKey = wrap(camelot + 5)  →  camelot = wrap(open - 5)
    return idOf(wrap(Number(open[1]) - 5), open[2].toLowerCase() === 'd' ? 'major' : 'minor')
  }

  const std = /^([A-Ga-g])\s*([#b]?)\s*(.*)$/.exec(s)
  if (!std) return null
  const rest = std[3]
  let mode: Mode | null = null
  if (rest === 'M' || /^(maj|major|mayor)$/i.test(rest) || rest === '') mode = 'major'
  else if (rest === 'm' || /^(min|minor|menor|-)$/i.test(rest)) mode = 'minor'
  if (!mode) return null
  const pc = mod12(LETTER_PC[std[1].toLowerCase()] + (std[2] === '#' ? 1 : std[2] === 'b' ? -1 : 0))
  return BY_PC[mode][pc] ?? null
}
