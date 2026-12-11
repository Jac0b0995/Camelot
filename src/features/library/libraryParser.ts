// API pública única del Parser Universal Offline (F3-01 · Ola 5). Puro, sin DOM ni red (INV-1, INV-3).
import { LIBRARY_LIMITS, type LibraryFormat, type ParseResult } from './libraryTypes'
import { parseCsv } from './csvParser'
import { parseRekordbox } from './rekordboxParser'
import { parseTraktor } from './traktorParser'
import { parseVirtualDj } from './virtualdjParser'
import { hasForbiddenDecl } from './xmlLite'

export { parseRekordbox, parseTraktor, parseVirtualDj, parseCsv }
export { normalizeKey, traktorKeyToId } from './keyNormalizer'
export { LIBRARY_LIMITS }
export { buildSnapshot, parseSnapshot, SNAPSHOT_MAX_BYTES, SNAPSHOT_MAX_INPUT_BYTES } from './snapshot'
export type {
  BuildSnapshotOptions,
  SnapshotExportResult,
  SnapshotImportError,
  SnapshotImportResult,
  SnapshotWarning,
  SnapshotWarningCode,
} from './snapshot'
export type { CrateTrack, LibraryFormat, ParseErrorCode, ParseResult, ParseWarning, ParseWarningCode } from './libraryTypes'

export interface ParseLibraryOptions {
  maxInputBytes?: number
}

const ROOT_TO_FORMAT: Readonly<Record<string, LibraryFormat>> = {
  DJ_PLAYLISTS: 'rekordbox',
  NML: 'traktor',
  VirtualDJ_Database: 'virtualdj',
}

function stripBom(s: string): string {
  return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s
}

function isWs(c: number): boolean {
  return c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d
}

/** Índice del primer carácter no-espacio, o -1 si no hay. */
function firstNonWs(s: string): number {
  for (let k = 0; k < s.length; k++) if (!isWs(s.charCodeAt(k))) return k
  return -1
}

/** Nombre del primer elemento raíz XML, saltando `<?...?>` y comentarios. null si no se puede determinar. */
function detectXmlRoot(s: string, from: number): LibraryFormat | null {
  let p = from
  while (p < s.length) {
    p = s.indexOf('<', p)
    if (p === -1 || p + 1 >= s.length) return null
    if (s.startsWith('<?', p)) {
      const end = s.indexOf('?>', p + 2)
      if (end === -1) return null
      p = end + 2
      continue
    }
    if (s.startsWith('<!--', p)) {
      const end = s.indexOf('-->', p + 4)
      if (end === -1) return null
      p = end + 3
      continue
    }
    if (s.charCodeAt(p + 1) === 0x21 /* ! */ || s.charCodeAt(p + 1) === 0x2f /* / */) return null
    let q = p + 1
    while (q < s.length) {
      const c = s.charCodeAt(q)
      if (isWs(c) || c === 0x2f || c === 0x3e) break
      q++
    }
    const name = s.slice(p + 1, q)
    return Object.prototype.hasOwnProperty.call(ROOT_TO_FORMAT, name) ? ROOT_TO_FORMAT[name] : null
  }
  return null
}

/** true si la primera línea lógica no vacía contiene `,`, `;` o tabulador. `from` ya apunta a un no-espacio. */
function looksLikeCsv(s: string, from: number): boolean {
  for (let k = from; k < s.length; k++) {
    const c = s.charCodeAt(k)
    if (c === 0x0a || c === 0x0d) return false
    if (c === 0x2c || c === 0x3b || c === 0x09) return true
  }
  return false
}

export function detectFormat(input: string): LibraryFormat | null {
  const s = stripBom(input)
  const first = firstNonWs(s)
  if (first === -1) return null
  if (s.charCodeAt(first) === 0x3c /* < */) return detectXmlRoot(s, first)
  return looksLikeCsv(s, first) ? 'csv' : null
}

export function parseLibrary(input: string, options?: ParseLibraryOptions): ParseResult {
  const s = stripBom(input)
  const first = firstNonWs(s)
  if (first === -1) return { ok: false, error: 'EMPTY_INPUT', warnings: [] }
  const max = options?.maxInputBytes ?? LIBRARY_LIMITS.maxInputBytes
  if (s.length > max) return { ok: false, error: 'INPUT_TOO_LARGE', warnings: [] }
  const isXml = s.charCodeAt(first) === 0x3c
  // Seguridad XML prioritaria: DOCTYPE/ENTITY se rechaza aunque la raíz sea desconocida.
  if (isXml && hasForbiddenDecl(s)) return { ok: false, error: 'XML_DOCTYPE_FORBIDDEN', warnings: [] }

  switch (detectFormat(s)) {
    case 'rekordbox':
      return parseRekordbox(s)
    case 'traktor':
      return parseTraktor(s)
    case 'virtualdj':
      return parseVirtualDj(s)
    case 'csv':
      return parseCsv(s)
    default:
      return { ok: false, error: 'FORMAT_UNKNOWN', warnings: [] }
  }
}
