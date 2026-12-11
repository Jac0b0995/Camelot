import { describe, expect, it } from 'vitest'
import {
  ERR_CODES,
  NOTICE_CODES,
  WARN_CODES,
  errorKey,
  messageKey,
  noticeKey,
  summarizeWarnings,
  warningKey,
} from './crateMessages'

describe('claves i18n', () => {
  it('cada código de error tiene clave crate.err.*', () => {
    expect(ERR_CODES.length).toBe(new Set(ERR_CODES).size)
    for (const c of ERR_CODES) expect(errorKey(c)).toBe(`crate.err.${c}`)
  })
  it('cubre los códigos conocidos de parser, snapshot, almacenamiento y archivo', () => {
    for (const c of [
      'EMPTY_INPUT', 'XML_DOCTYPE_FORBIDDEN', 'CSV_MISSING_COLUMNS', 'TOO_MANY_TRACKS',
      'SNAPSHOT_MALFORMED', 'SNAPSHOT_VERSION_UNSUPPORTED', 'SNAPSHOT_TOO_LARGE',
      'IDB_UNAVAILABLE', 'QUOTA_EXCEEDED', 'TX_ABORTED',
      'NO_FILE', 'FILE_TOO_LARGE', 'FILE_EMPTY', 'READ_ERROR',
    ]) {
      expect(ERR_CODES).toContain(c)
    }
    for (const c of ['BPM_INVALID', 'DUPLICATE_ID', 'COMMENTS_OMITTED', 'RAW_KEY_OMITTED']) {
      expect(WARN_CODES).toContain(c)
    }
  })
  it('un código desconocido o malicioso cae en UNKNOWN sin reflejar el texto', () => {
    expect(errorKey('algo raro <script>')).toBe('crate.err.UNKNOWN')
    expect(errorKey('__proto__')).toBe('crate.err.UNKNOWN')
    expect(errorKey('toString')).toBe('crate.err.UNKNOWN')
    expect(warningKey('toString')).toBeNull()
    expect(warningKey('NOPE')).toBeNull()
  })
  it('messageKey distingue avisos de errores', () => {
    for (const c of NOTICE_CODES) expect(messageKey(c)).toBe(noticeKey(c))
    expect(messageKey('QUOTA_EXCEEDED')).toBe('crate.err.QUOTA_EXCEEDED')
  })
})

describe('summarizeWarnings', () => {
  it('agrega por código y ordena por frecuencia y luego por código', () => {
    const r = summarizeWarnings([
      { code: 'ROW_SKIPPED' },
      { code: 'BPM_INVALID' },
      { code: 'ROW_SKIPPED' },
      { code: 'DUPLICATE_ID' },
    ])
    expect(r).toEqual([
      { code: 'ROW_SKIPPED', count: 2, key: 'crate.warn.ROW_SKIPPED' },
      { code: 'BPM_INVALID', count: 1, key: 'crate.warn.BPM_INVALID' },
      { code: 'DUPLICATE_ID', count: 1, key: 'crate.warn.DUPLICATE_ID' },
    ])
  })
  it('no filtra index, field ni texto del archivo', () => {
    const secreto = 'Titulo-Privado-XYZ'
    const r = summarizeWarnings([
      { code: 'FIELD_TRUNCATED', index: 3, field: secreto } as { code: string },
      { code: secreto },
    ])
    expect(JSON.stringify(r)).not.toContain(secreto)
    expect(r).toHaveLength(1)
    expect(Object.keys(r[0]).sort()).toEqual(['code', 'count', 'key'])
  })
  it('vacío → vacío', () => {
    expect(summarizeWarnings([])).toEqual([])
  })
})
