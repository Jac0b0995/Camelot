// Lector CSV RFC 4180 de una sola pasada, O(n), sin DOM ni red (F3-01 · Ola 2).
// No sanitiza: eso lo hace el mapeador con `sanitizeText`.
import { LIBRARY_LIMITS, type ParseWarning } from './libraryTypes'

export type CsvDelimiter = ',' | ';' | '\t'

export type CsvLiteResult =
  | { ok: true; delimiter: CsvDelimiter; rows: string[][]; warnings: ParseWarning[] }
  | { ok: false; error: 'INPUT_TOO_LARGE'; warnings: ParseWarning[] }

export interface CsvLiteOptions {
  maxInputBytes?: number
}

const DQ = 0x22
const CR = 0x0d
const LF = 0x0a
const CANDIDATES: readonly CsvDelimiter[] = [',', ';', '\t']
const SAMPLE_ROWS = 20

/**
 * Evalúa consistencia de columnas en las primeras filas lógicas (fuera de comillas).
 * Puntaje = filas cuyo conteo coincide con la moda (>0). Empate → orden `,` `;` `\t`.
 */
function detectDelimiter(s: string, start: number): CsvDelimiter {
  const codes = CANDIDATES.map((d) => d.charCodeAt(0))
  const perRow: number[][] = [[], [], []]
  const cur = [0, 0, 0]
  let inQuotes = false
  let rows = 0
  let hasContent = false
  const endRow = (): void => {
    if (hasContent) {
      for (let d = 0; d < 3; d++) perRow[d].push(cur[d])
      rows++
    }
    cur[0] = cur[1] = cur[2] = 0
    hasContent = false
  }
  for (let i = start; i < s.length && rows < SAMPLE_ROWS; i++) {
    const c = s.charCodeAt(i)
    if (c === DQ) {
      inQuotes = !inQuotes
      hasContent = true
    } else if (inQuotes) {
      hasContent = true
    } else if (c === CR || c === LF) {
      if (c === CR && s.charCodeAt(i + 1) === LF) i++
      endRow()
    } else {
      hasContent = true
      for (let d = 0; d < 3; d++) if (c === codes[d]) cur[d]++
    }
  }
  endRow()

  let best = 0
  let bestScore = 0
  for (let d = 0; d < 3; d++) {
    const freq = new Map<number, number>()
    let score = 0
    for (const cnt of perRow[d]) {
      if (cnt === 0) continue
      const f = (freq.get(cnt) ?? 0) + 1
      freq.set(cnt, f)
      if (f > score) score = f
    }
    if (score > bestScore) {
      bestScore = score
      best = d
    }
  }
  return CANDIDATES[best]
}

export function parseCsvLite(input: string, options?: CsvLiteOptions): CsvLiteResult {
  const warnings: ParseWarning[] = []
  const maxInput = options?.maxInputBytes ?? LIBRARY_LIMITS.maxInputBytes
  if (input.length > maxInput) return { ok: false, error: 'INPUT_TOO_LARGE', warnings }

  const start = input.charCodeAt(0) === 0xfeff ? 1 : 0
  const delimiter = detectDelimiter(input, start)
  const dc = delimiter.charCodeAt(0)
  const n = input.length
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let atFieldStart = true
  let inQuotes = false

  const endRow = (): void => {
    row.push(field)
    let empty = true
    for (const f of row) {
      if (f !== '') {
        empty = false
        break
      }
    }
    if (!empty) rows.push(row)
    row = []
    field = ''
    atFieldStart = true
  }

  let i = start
  while (i < n) {
    if (inQuotes) {
      const q = input.indexOf('"', i)
      if (q === -1) {
        // Comilla sin cerrar: se conserva lo leído y se cierra la fila al salir (sin warning).
        field += input.slice(i)
        break
      }
      field += input.slice(i, q)
      if (input.charCodeAt(q + 1) === DQ) {
        field += '"'
        i = q + 2
      } else {
        inQuotes = false
        i = q + 1
      }
      continue
    }
    const c = input.charCodeAt(i)
    if (c === DQ && atFieldStart) {
      inQuotes = true
      atFieldStart = false
      i++
    } else if (c === dc) {
      row.push(field)
      field = ''
      atFieldStart = true
      i++
    } else if (c === CR || c === LF) {
      i += c === CR && input.charCodeAt(i + 1) === LF ? 2 : 1
      endRow()
    } else {
      let j = i + 1
      while (j < n) {
        const d = input.charCodeAt(j)
        if (d === dc || d === CR || d === LF) break
        j++
      }
      field += input.slice(i, j)
      atFieldStart = false
      i = j
    }
  }
  if (row.length > 0 || field !== '') endRow()

  return { ok: true, delimiter, rows, warnings }
}
