// Sanitización de texto externo (OWASP ASVS 5.0 V1/V5). Función pura, sin DOM.
import { LIBRARY_LIMITS, type ParseWarningCode } from './libraryTypes'

export type SanitizeFlag = 'control' | 'formula' | 'truncated'

export interface SanitizeResult {
  value: string
  flags: SanitizeFlag[]
}

/** Códigos eliminados: controles C0/C1, DEL, ancho cero, bidi, BOM, `<` y `>`. */
function isStripped(c: number): boolean {
  return (
    c <= 0x1f ||
    (c >= 0x7f && c <= 0x9f) ||
    c === 0xad ||
    (c >= 0x200b && c <= 0x200f) ||
    (c >= 0x2028 && c <= 0x202e) ||
    (c >= 0x2060 && c <= 0x206f) ||
    c === 0xfeff ||
    c === 0x3c || // <
    c === 0x3e // >
  )
}

const FORMULA_START = new Set(['=', '+', '-', '@'])

/** Corta sin partir un par sustituto. */
function cut(s: string, max: number): string {
  if (s.length <= max) return s
  let end = max
  const c = s.charCodeAt(end - 1)
  if (c >= 0xd800 && c <= 0xdbff) end -= 1
  return s.slice(0, end)
}

/**
 * Orden: NFC → quitar control/HTML → trim → detectar fórmula sobre el texto ya limpio
 * (así `\t=CMD` o `\r+1` no evaden la detección) → prefijo `'` → límite de longitud.
 * `<` y `>` se eliminan (texto plano; React ya escapa al renderizar).
 */
export function sanitizeText(
  input: unknown,
  maxLen: number,
  neutralizeFormula = true,
): SanitizeResult {
  const flags: SanitizeFlag[] = []
  if (input === null || input === undefined) return { value: '', flags }
  let s = typeof input === 'string' ? input : typeof input === 'number' ? String(input) : ''
  // Evita trabajo cuadrático con campos enormes: nunca se procesa más de 4x el límite.
  if (s.length > maxLen * 4) {
    s = s.slice(0, maxLen * 4)
    flags.push('truncated')
  }
  try {
    s = s.normalize('NFC')
  } catch {
    // cadena no normalizable: se sigue sin normalizar
  }
  let out = ''
  let stripped = false
  let lastSpace = true
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    if (isStripped(c)) {
      stripped = true
      // tab/CR/LF separan palabras; el resto desaparece
      if ((c === 9 || c === 10 || c === 13) && !lastSpace) {
        out += ' '
        lastSpace = true
      }
      continue
    }
    out += s[i]
    lastSpace = c === 32
  }
  out = out.trim()
  if (stripped) flags.push('control')
  if (neutralizeFormula && out.length > 0 && FORMULA_START.has(out[0])) {
    out = `'${out}`
    flags.push('formula')
  }
  if (out.length > maxLen) {
    out = cut(out, maxLen)
    if (!flags.includes('truncated')) flags.push('truncated')
  }
  return { value: out, flags }
}

export const FLAG_TO_WARNING: Record<SanitizeFlag, ParseWarningCode> = {
  control: 'CONTROL_CHARS_STRIPPED',
  formula: 'FORMULA_NEUTRALIZED',
  truncated: 'FIELD_TRUNCATED',
}

export interface BpmResult {
  bpm: number | null
  warning?: 'BPM_INVALID' | 'BPM_OUT_OF_RANGE'
}

/** Valida un BPM (número o texto, admite coma decimal). Vacío → null sin warning. */
export function parseBpm(value: unknown): BpmResult {
  if (value === null || value === undefined) return { bpm: null }
  let n: number
  if (typeof value === 'number') n = value
  else if (typeof value === 'string') {
    const t = value.trim()
    if (t === '') return { bpm: null }
    const norm = /^\d+,\d+$/.test(t) ? t.replace(',', '.') : t
    n = /^[+-]?(\d+\.?\d*|\.\d+)$/.test(norm) ? Number(norm) : NaN
  } else return { bpm: null, warning: 'BPM_INVALID' }
  if (!Number.isFinite(n)) return { bpm: null, warning: 'BPM_INVALID' }
  if (n < LIBRARY_LIMITS.bpmMin || n > LIBRARY_LIMITS.bpmMax) {
    return { bpm: null, warning: 'BPM_OUT_OF_RANGE' }
  }
  return { bpm: Math.round(n * 100) / 100 }
}
