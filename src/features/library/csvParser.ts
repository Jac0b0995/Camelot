// Adaptador CSV universal (Serato History, Engine DJ, exports genéricos) → CrateTrack[]. Puro (F3-01 · Ola 4).
import { addWarning, LIBRARY_LIMITS, type CrateTrack, type ParseResult, type ParseWarning } from './libraryTypes'
import { normalizeKey } from './keyNormalizer'
import { parseBpm } from './sanitize'
import { cleanField, createIdAllocator } from './trackId'
import { parseCsvLite } from './csvLite'

type Field = 'title' | 'artist' | 'key' | 'bpm' | 'comments' | 'playlist'

const ALIASES: Record<Field, readonly string[]> = {
  title: ['title', 'name', 'track', 'trackname', 'tracktitle', 'song', 'songtitle'],
  artist: ['artist', 'artists', 'artistname', 'author'],
  key: ['key', 'initialkey', 'tonality', 'musicalkey', 'camelot', 'camelotkey', 'openkey'],
  bpm: ['bpm', 'tempo', 'averagebpm', 'avgbpm'],
  comments: ['comment', 'comments', 'notes', 'note'],
  playlist: ['playlist', 'playlists', 'crate', 'crates', 'folder'],
}

const ALIAS_TO_FIELD = new Map<string, Field>()
for (const field of Object.keys(ALIASES) as Field[]) for (const a of ALIASES[field]) ALIAS_TO_FIELD.set(a, field)

/** Minúsculas, sin diacríticos, sin espacios/guiones/guiones bajos. */
function normalizeHeader(h: string): string {
  return h
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[\s\-_]+/g, '')
}

export function parseCsv(input: string): ParseResult {
  if (input.trim() === '') return { ok: false, error: 'EMPTY_INPUT', warnings: [] }
  const csv = parseCsvLite(input)
  if (!csv.ok) return { ok: false, error: csv.error, warnings: csv.warnings }
  const warnings: ParseWarning[] = [...csv.warnings]

  const header = csv.rows[0]
  if (!header) return { ok: false, error: 'CSV_MISSING_COLUMNS', warnings }
  const col: Partial<Record<Field, number>> = {}
  header.forEach((h, i) => {
    const f = ALIAS_TO_FIELD.get(normalizeHeader(h))
    if (f !== undefined && col[f] === undefined) col[f] = i // primera coincidencia gana
  })
  if (col.title === undefined || (col.key === undefined && col.bpm === undefined)) {
    return { ok: false, error: 'CSV_MISSING_COLUMNS', warnings }
  }

  const rows = csv.rows.slice(1)
  if (rows.length > LIBRARY_LIMITS.maxTracks) return { ok: false, error: 'TOO_MANY_TRACKS', warnings }

  const cell = (row: string[], f: Field): string => {
    const i = col[f]
    return i === undefined ? '' : (row[i] ?? '')
  }
  const allocId = createIdAllocator('csv', warnings)
  const tracks: CrateTrack[] = []

  rows.forEach((row, index) => {
    const title = cleanField(cell(row, 'title'), LIBRARY_LIMITS.maxTitle, warnings, index, 'title')
    if (title === '') {
      addWarning(warnings, { code: 'ROW_SKIPPED', index })
      return
    }
    const artist = cleanField(cell(row, 'artist'), LIBRARY_LIMITS.maxArtist, warnings, index, 'artist')

    const bpmRaw = cell(row, 'bpm')
    const { bpm, warning } = parseBpm(bpmRaw)
    if (warning) addWarning(warnings, { code: warning, index, field: 'bpm' })

    // La clave se interpreta sobre el valor crudo, antes de neutralizar fórmulas.
    const keyRaw = cell(row, 'key')
    const camelotId = normalizeKey(keyRaw)
    if (camelotId === null && keyRaw.trim() !== '') addWarning(warnings, { code: 'KEY_UNRECOGNIZED', index, field: 'key' })
    const rawKey = cleanField(keyRaw, LIBRARY_LIMITS.maxRawKey, warnings, index, 'key')

    const comments = cleanField(cell(row, 'comments'), LIBRARY_LIMITS.maxComments, warnings, index, 'comments')
    const pl = cleanField(cell(row, 'playlist'), LIBRARY_LIMITS.maxPlaylistName, warnings, index, 'playlist')

    tracks.push({
      id: allocId([title, artist, bpmRaw.trim(), rawKey], index),
      title,
      artist,
      bpm,
      camelotId,
      rawKey,
      playlist: pl === '' ? [] : [pl],
      role: null,
      comments,
    })
  })

  if (tracks.length === 0) return { ok: false, error: 'NO_TRACKS', warnings }
  return { ok: true, format: 'csv', tracks, warnings }
}
