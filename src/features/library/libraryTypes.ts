// Contratos del Parser Universal Offline (F3-01 / ADR-002). Sin DOM ni red (INV-1, INV-3).
import type { KeyId } from '../../types'

export type LibraryFormat = 'rekordbox' | 'traktor' | 'virtualdj' | 'csv'

export interface CrateTrack {
  id: string
  title: string
  artist: string
  /** BPM validado (40–250) o null. */
  bpm: number | null
  camelotId: KeyId | null
  /** Texto original de la clave, ya saneado. */
  rawKey: string
  /** Playlists a las que pertenece (puede ser []). */
  playlist: string[]
  /** Reservado: edición local en Estudio (F3-03). null por defecto. */
  role: string | null
  comments: string
}

export type ParseWarningCode =
  | 'BPM_OUT_OF_RANGE'
  | 'BPM_INVALID'
  | 'KEY_UNRECOGNIZED'
  | 'FIELD_TRUNCATED'
  | 'FORMULA_NEUTRALIZED'
  | 'CONTROL_CHARS_STRIPPED'
  | 'XML_TRUNCATED'
  | 'ROW_SKIPPED'
  | 'DUPLICATE_ID'

/** Los warnings nunca incluyen texto del archivo (sin PII). */
export interface ParseWarning {
  code: ParseWarningCode
  index?: number
  field?: string
}

export type ParseErrorCode =
  | 'EMPTY_INPUT'
  | 'INPUT_TOO_LARGE'
  | 'FORMAT_UNKNOWN'
  | 'XML_DOCTYPE_FORBIDDEN'
  | 'XML_MALFORMED'
  | 'CSV_MISSING_COLUMNS'
  | 'NO_TRACKS'
  | 'TOO_MANY_TRACKS'

export type ParseResult =
  | { ok: true; format: LibraryFormat; tracks: CrateTrack[]; warnings: ParseWarning[] }
  | { ok: false; error: ParseErrorCode; warnings: ParseWarning[] }

export const LIBRARY_LIMITS = {
  maxInputBytes: 64 * 1024 * 1024,
  maxTracks: 50_000,
  maxXmlDepth: 64,
  maxWarnings: 500,
  maxTitle: 200,
  maxArtist: 200,
  maxComments: 1000,
  maxPlaylistName: 200,
  maxPlaylistsPerTrack: 50,
  maxRawKey: 40,
  bpmMin: 40,
  bpmMax: 250,
} as const

/** Agrega un warning respetando el tope; superado el tope no acumula más objetos. */
export function addWarning(warnings: ParseWarning[], w: ParseWarning): void {
  if (warnings.length < LIBRARY_LIMITS.maxWarnings) warnings.push(w)
}
