// Mapeo puro de códigos a claves i18n de la Mesa Crate (F3-03 · Ola 1).
// Solo viajan códigos y conteos: jamás texto del archivo (INV-1, OWASP ASVS V16).
import type { StorageErrorCode } from '../library/libraryDb'
import type { ParseErrorCode } from '../library/libraryTypes'
import type { SnapshotImportError, SnapshotWarningCode } from '../library/snapshot'

/** Error de lectura de archivo (espejo de `FileReadErrorCode` en `services/libraryFile.ts`, que no se puede importar aquí). */
export type FileReadCode = 'NO_FILE' | 'FILE_TOO_LARGE' | 'FILE_EMPTY' | 'READ_ERROR'

export type ErrCode =
  | ParseErrorCode
  | SnapshotImportError
  | StorageErrorCode
  | FileReadCode
  | 'SNAPSHOT_TOO_LARGE'

export type WarnCode = SnapshotWarningCode

export type NoticeCode =
  | 'IMPORTED'
  | 'SNAPSHOT_IMPORTED'
  | 'EXPORTED'
  | 'CLEARED'
  | 'MEMORY_ONLY'
  | 'DOWNLOAD_FAILED'

export type ErrKey = `crate.err.${ErrCode}`
export type WarnKey = `crate.warn.${WarnCode}`
export type NoticeKey = `crate.notice.${NoticeCode}`
export type CrateMsgKey = ErrKey | WarnKey | NoticeKey

// `satisfies Record<…>` obliga a cubrir TODOS los códigos: si el parser añade uno, no compila.
const ERR = {
  EMPTY_INPUT: 1,
  INPUT_TOO_LARGE: 1,
  FORMAT_UNKNOWN: 1,
  XML_DOCTYPE_FORBIDDEN: 1,
  XML_MALFORMED: 1,
  CSV_MISSING_COLUMNS: 1,
  NO_TRACKS: 1,
  TOO_MANY_TRACKS: 1,
  SNAPSHOT_MALFORMED: 1,
  SNAPSHOT_VERSION_UNSUPPORTED: 1,
  SNAPSHOT_INVALID: 1,
  IDB_UNAVAILABLE: 1,
  IDB_BLOCKED: 1,
  QUOTA_EXCEEDED: 1,
  TX_ABORTED: 1,
  NOT_FOUND: 1,
  INVALID_INPUT: 1,
  UNKNOWN: 1,
  NO_FILE: 1,
  FILE_TOO_LARGE: 1,
  FILE_EMPTY: 1,
  READ_ERROR: 1,
  SNAPSHOT_TOO_LARGE: 1,
} as const satisfies Record<ErrCode, 1>

const WARN = {
  BPM_OUT_OF_RANGE: 1,
  BPM_INVALID: 1,
  KEY_UNRECOGNIZED: 1,
  FIELD_TRUNCATED: 1,
  FORMULA_NEUTRALIZED: 1,
  CONTROL_CHARS_STRIPPED: 1,
  XML_TRUNCATED: 1,
  ROW_SKIPPED: 1,
  DUPLICATE_ID: 1,
  COMMENTS_OMITTED: 1,
  RAW_KEY_OMITTED: 1,
} as const satisfies Record<WarnCode, 1>

const NOTICE = {
  IMPORTED: 1,
  SNAPSHOT_IMPORTED: 1,
  EXPORTED: 1,
  CLEARED: 1,
  MEMORY_ONLY: 1,
  DOWNLOAD_FAILED: 1,
} as const satisfies Record<NoticeCode, 1>

export const ERR_CODES = Object.keys(ERR) as ErrCode[]
export const WARN_CODES = Object.keys(WARN) as WarnCode[]
export const NOTICE_CODES = Object.keys(NOTICE) as NoticeCode[]

const has = (o: object, k: unknown): boolean => typeof k === 'string' && Object.hasOwn(o, k)

/** Clave i18n de un error. Un código desconocido en runtime cae en `UNKNOWN` (nunca se muestra texto crudo). */
export function errorKey(code: string): ErrKey {
  return has(ERR, code) ? (`crate.err.${code as ErrCode}` as ErrKey) : 'crate.err.UNKNOWN'
}

/** Clave i18n de un warning, o `null` si el código no se conoce (se descarta). */
export function warningKey(code: string): WarnKey | null {
  return has(WARN, code) ? (`crate.warn.${code as WarnCode}` as WarnKey) : null
}

export function noticeKey(code: NoticeCode): NoticeKey {
  return `crate.notice.${code}`
}

/** Clave de un aviso que puede ser de tipo `NoticeCode` o `ErrCode`. */
export function messageKey(code: NoticeCode | ErrCode): CrateMsgKey {
  return has(NOTICE, code) ? noticeKey(code as NoticeCode) : errorKey(code)
}

export interface WarningSummary {
  code: WarnCode
  count: number
  key: WarnKey
}

/**
 * Agrega warnings por código: solo `{code, count, key}`, sin `index`, `field` ni texto del archivo.
 * Orden: más frecuentes primero y, a igualdad, por código. Códigos desconocidos se descartan.
 */
export function summarizeWarnings(warnings: readonly { code: string }[]): WarningSummary[] {
  const counts = new Map<WarnCode, number>()
  for (const w of warnings) {
    if (!has(WARN, w.code)) continue
    const c = w.code as WarnCode
    counts.set(c, (counts.get(c) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([code, count]) => ({ code, count, key: `crate.warn.${code}` as WarnKey }))
    .sort((a, b) => b.count - a.count || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
}
