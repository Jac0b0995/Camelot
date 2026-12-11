// Instantánea compacta `.camelot.json` v1 (F3-02 · Ola 1). Puro: sin DOM, red ni IndexedDB (INV-1, INV-3).
// Entrada externa no confiable (OWASP ASVS V1/V5): los warnings nunca incluyen texto del archivo.
import { normalizeKey } from './keyNormalizer'
import {
  addWarning,
  LIBRARY_LIMITS,
  type CrateTrack,
  type LibraryFormat,
  type ParseWarning,
  type ParseWarningCode,
} from './libraryTypes'
import { FLAG_TO_WARNING, parseBpm, sanitizeText } from './sanitize'
import { cleanField } from './trackId'

export const SNAPSHOT_VERSION = 1
/** Tope duro de la instantánea exportada (bytes UTF-8). */
export const SNAPSHOT_MAX_BYTES = 250_000
/** Tope de entrada al importar (1 MiB), comprobado antes de `JSON.parse`. */
export const SNAPSHOT_MAX_INPUT_BYTES = 1024 * 1024
const MAX_DEPTH = 16
const MAX_ROLE = 40
const ID_RE = /^[a-z0-9:-]{1,64}$/
const FORMATS: readonly LibraryFormat[] = ['rekordbox', 'traktor', 'virtualdj', 'csv']
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export type SnapshotWarningCode = ParseWarningCode | 'COMMENTS_OMITTED' | 'RAW_KEY_OMITTED'

export interface SnapshotWarning {
  code: SnapshotWarningCode
  index?: number
  field?: string
}

export type SnapshotImportError =
  | 'INPUT_TOO_LARGE'
  | 'SNAPSHOT_MALFORMED'
  | 'SNAPSHOT_VERSION_UNSUPPORTED'
  | 'SNAPSHOT_INVALID'
  | 'NO_TRACKS'
  | 'TOO_MANY_TRACKS'

export type SnapshotExportResult =
  | { ok: true; text: string; bytes: number; warnings: SnapshotWarning[] }
  | { ok: false; error: 'SNAPSHOT_TOO_LARGE'; bytes: number; maxBytes: number }

export type SnapshotImportResult =
  | {
      ok: true
      format: LibraryFormat
      /** Marca de tiempo (segundos Unix) escrita al exportar, o null si falta/es inválida. */
      updatedAt: number | null
      tracks: CrateTrack[]
      warnings: SnapshotWarning[]
    }
  | { ok: false; error: SnapshotImportError; warnings: SnapshotWarning[] }

export interface BuildSnapshotOptions {
  format: LibraryFormat
  /** Reloj inyectable (ms); por defecto `Date.now()`. */
  nowMs?: number
  /** Solo para pruebas; por defecto `SNAPSHOT_MAX_BYTES`. */
  maxBytes?: number
}

const byteLength = (s: string): number => new TextEncoder().encode(s).length

// ---------- Exportación ----------

type Tuple = [string, string, string, number, string, number[], ...string[]]

function toTuple(
  t: CrateTrack,
  fmt: LibraryFormat,
  plIndex: Map<string, number>,
  keepComments: boolean,
  keepRawKey: boolean,
): Tuple {
  const prefix = `${fmt}:`
  const id = t.id.startsWith(prefix) ? t.id.slice(prefix.length) : t.id
  const pls = [...new Set(t.playlist)].map((p) => plIndex.get(p) as number)
  const rawKey = keepRawKey && t.rawKey !== (t.camelotId ?? '') ? t.rawKey : ''
  const role = t.role ?? ''
  const comments = keepComments ? t.comments : ''
  // Cola opcional [rawKey, role, comments]: se recortan los vacíos finales.
  const tail = [rawKey, role, comments]
  while (tail.length > 0 && tail[tail.length - 1] === '') tail.pop()
  return [id, t.title, t.artist, t.bpm ?? 0, t.camelotId ?? '', pls, ...tail]
}

function serialize(
  tracks: readonly CrateTrack[],
  fmt: LibraryFormat,
  pl: string[],
  plIndex: Map<string, number>,
  ts: number,
  keepComments: boolean,
  keepRawKey: boolean,
): string {
  return JSON.stringify({
    v: SNAPSHOT_VERSION,
    fmt,
    ts,
    pl,
    t: tracks.map((t) => toTuple(t, fmt, plIndex, keepComments, keepRawKey)),
  })
}

/**
 * Serializa a `.camelot.json` v1. Degradación escalonada si excede el tope:
 * 1) omite `comments`; 2) omite `rawKey`; 3) `SNAPSHOT_TOO_LARGE`. El `role` editado se conserva siempre.
 */
export function buildSnapshot(tracks: readonly CrateTrack[], opts: BuildSnapshotOptions): SnapshotExportResult {
  const maxBytes = opts.maxBytes ?? SNAPSHOT_MAX_BYTES
  const ts = Math.floor((opts.nowMs ?? Date.now()) / 1000)
  const pl: string[] = []
  const plIndex = new Map<string, number>()
  for (const t of tracks) {
    for (const p of t.playlist) {
      if (!plIndex.has(p)) {
        plIndex.set(p, pl.length)
        pl.push(p)
      }
    }
  }
  const warnings: SnapshotWarning[] = []

  let text = serialize(tracks, opts.format, pl, plIndex, ts, true, true)
  let bytes = byteLength(text)
  if (bytes > maxBytes) {
    if (tracks.some((t) => t.comments !== '')) warnings.push({ code: 'COMMENTS_OMITTED' })
    text = serialize(tracks, opts.format, pl, plIndex, ts, false, true)
    bytes = byteLength(text)
  }
  if (bytes > maxBytes) {
    if (tracks.some((t) => t.rawKey !== (t.camelotId ?? ''))) warnings.push({ code: 'RAW_KEY_OMITTED' })
    text = serialize(tracks, opts.format, pl, plIndex, ts, false, false)
    bytes = byteLength(text)
  }
  if (bytes > maxBytes) return { ok: false, error: 'SNAPSHOT_TOO_LARGE', bytes, maxBytes }
  return { ok: true, text, bytes, warnings }
}

// ---------- Importación ----------

/** Recorrido iterativo: rechaza claves peligrosas y profundidad excesiva. true = seguro. */
function isSafeTree(root: unknown): boolean {
  const stack: Array<[unknown, number]> = [[root, 0]]
  while (stack.length > 0) {
    const [node, depth] = stack.pop() as [unknown, number]
    if (node === null || typeof node !== 'object') continue
    if (depth > MAX_DEPTH) return false
    if (Array.isArray(node)) {
      for (const v of node) stack.push([v, depth + 1])
    } else {
      for (const k of Object.keys(node)) {
        if (FORBIDDEN_KEYS.has(k)) return false
        stack.push([(node as Record<string, unknown>)[k], depth + 1])
      }
    }
  }
  return true
}

const fail = (error: SnapshotImportError, warnings: SnapshotWarning[] = []): SnapshotImportResult => ({
  ok: false,
  error,
  warnings,
})

function cleanPlaylistNames(raw: unknown[], warnings: ParseWarning[]): string[] {
  return raw.map((n, i) => {
    const r = sanitizeText(typeof n === 'string' ? n : '', LIBRARY_LIMITS.maxPlaylistName)
    for (const f of r.flags) addWarning(warnings, { code: FLAG_TO_WARNING[f], index: i, field: 'pl' })
    return r.value
  })
}

function parseRow(
  row: unknown,
  index: number,
  fmt: LibraryFormat,
  pl: readonly string[],
  seen: Set<string>,
  warnings: ParseWarning[],
): CrateTrack | null {
  const skip = (field?: string): null => {
    addWarning(warnings, { code: 'ROW_SKIPPED', index, ...(field ? { field } : {}) })
    return null
  }
  if (!Array.isArray(row) || row.length < 6 || row.length > 9) return skip()
  const [rid, title, artist, bpmRaw, keyRaw, plRaw] = row as unknown[]
  if (typeof rid !== 'string' || typeof title !== 'string' || typeof artist !== 'string') return skip()
  if (typeof keyRaw !== 'string' || !Array.isArray(plRaw)) return skip()

  const id = rid.includes(':') ? rid : `${fmt}:${rid}`
  if (!ID_RE.test(id)) return skip('id')
  if (seen.has(id)) {
    addWarning(warnings, { code: 'DUPLICATE_ID', index })
    return null
  }

  // Índices de playlist: enteros dentro de la tabla; cualquier otro valor descarta la fila.
  const names: string[] = []
  for (const p of plRaw) {
    if (typeof p !== 'number' || !Number.isInteger(p) || p < 0 || p >= pl.length) return skip('playlist')
    const name = pl[p]
    if (name !== '' && !names.includes(name)) names.push(name)
  }
  if (names.length > LIBRARY_LIMITS.maxPlaylistsPerTrack) {
    names.length = LIBRARY_LIMITS.maxPlaylistsPerTrack
    addWarning(warnings, { code: 'FIELD_TRUNCATED', index, field: 'playlist' })
  }

  let bpm: number | null = null
  if (bpmRaw !== null && bpmRaw !== 0) {
    if (typeof bpmRaw !== 'number') addWarning(warnings, { code: 'BPM_INVALID', index, field: 'bpm' })
    else {
      const r = parseBpm(bpmRaw)
      bpm = r.bpm
      if (r.warning) addWarning(warnings, { code: r.warning, index, field: 'bpm' })
    }
  }

  let camelotId: CrateTrack['camelotId'] = null
  if (keyRaw !== '') {
    camelotId = normalizeKey(keyRaw)
    if (camelotId === null) addWarning(warnings, { code: 'KEY_UNRECOGNIZED', index, field: 'key' })
  }

  const rawKeyIn = row[6]
  const roleIn = row[7]
  const commentsIn = row[8]
  if (
    (rawKeyIn !== undefined && typeof rawKeyIn !== 'string') ||
    (roleIn !== undefined && typeof roleIn !== 'string') ||
    (commentsIn !== undefined && typeof commentsIn !== 'string')
  ) {
    return skip('tail')
  }

  const rawKey =
    typeof rawKeyIn === 'string' && rawKeyIn !== ''
      ? cleanField(rawKeyIn, LIBRARY_LIMITS.maxRawKey, warnings, index, 'rawKey')
      : (camelotId ?? '')
  let role: string | null = null
  if (typeof roleIn === 'string' && roleIn !== '') {
    const r = sanitizeText(roleIn, MAX_ROLE)
    for (const f of r.flags) addWarning(warnings, { code: FLAG_TO_WARNING[f], index, field: 'role' })
    role = r.value === '' ? null : r.value
  }

  seen.add(id)
  return {
    id,
    title: cleanField(title, LIBRARY_LIMITS.maxTitle, warnings, index, 'title'),
    artist: cleanField(artist, LIBRARY_LIMITS.maxArtist, warnings, index, 'artist'),
    bpm,
    camelotId,
    rawKey,
    playlist: names,
    role,
    comments:
      typeof commentsIn === 'string' && commentsIn !== ''
        ? cleanField(commentsIn, LIBRARY_LIMITS.maxComments, warnings, index, 'comments')
        : '',
  }
}

/** Valida y sanea una instantánea externa. Nunca lanza. */
export function parseSnapshot(text: string): SnapshotImportResult {
  if (typeof text !== 'string') return fail('SNAPSHOT_MALFORMED')
  // En UTF-16 length ≤ bytes UTF-8: si length ya excede, los bytes también.
  if (text.length > SNAPSHOT_MAX_INPUT_BYTES || byteLength(text) > SNAPSHOT_MAX_INPUT_BYTES) {
    return fail('INPUT_TOO_LARGE')
  }
  let data: unknown
  try {
    data = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
  } catch {
    return fail('SNAPSHOT_MALFORMED')
  }
  if (!isSafeTree(data)) return fail('SNAPSHOT_INVALID')
  if (data === null || typeof data !== 'object' || Array.isArray(data)) return fail('SNAPSHOT_INVALID')
  const root = data as Record<string, unknown>
  if (typeof root.v !== 'number') return fail('SNAPSHOT_INVALID')
  if (root.v !== SNAPSHOT_VERSION) return fail('SNAPSHOT_VERSION_UNSUPPORTED')
  const fmt = FORMATS.find((f) => f === root.fmt)
  if (!fmt || !Array.isArray(root.pl) || !Array.isArray(root.t)) return fail('SNAPSHOT_INVALID')
  if (root.t.length === 0) return fail('NO_TRACKS')
  if (root.t.length > LIBRARY_LIMITS.maxTracks) return fail('TOO_MANY_TRACKS')

  const warnings: ParseWarning[] = []
  const pl = cleanPlaylistNames(root.pl, warnings)
  const seen = new Set<string>()
  const tracks: CrateTrack[] = []
  root.t.forEach((row, i) => {
    const t = parseRow(row, i, fmt, pl, seen, warnings)
    if (t) tracks.push(t)
  })
  if (tracks.length === 0) return fail('NO_TRACKS', warnings)
  const ts = typeof root.ts === 'number' && Number.isFinite(root.ts) && root.ts >= 0 ? Math.floor(root.ts) : null
  return { ok: true, format: fmt, updatedAt: ts, tracks, warnings }
}
