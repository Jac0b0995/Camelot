import { describe, expect, it, vi } from 'vitest'
import { ERR_CODES, errorKey } from '../features/crate/crateMessages'
import { SNAPSHOT_MAX_INPUT_BYTES } from '../features/library/libraryParser'
import {
  buildSnapshotFilename,
  downloadSnapshot,
  type FileReadErrorCode,
  readLocalFileText,
  readSnapshotFileText,
} from './libraryFile'

function fakeFile(size: number, text: () => Promise<string>) {
  return { size, text: vi.fn(text) }
}

describe('buildSnapshotFilename', () => {
  it('rellena mes y día de 1 dígito', () => {
    expect(buildSnapshotFilename(new Date(2026, 0, 5))).toBe('camelot-20260105.camelot.json')
  })
  it('formatea mes y día de 2 dígitos', () => {
    expect(buildSnapshotFilename(new Date(2026, 11, 10))).toBe('camelot-20261210.camelot.json')
  })
  it('fecha inválida → fallback sin NaN', () => {
    const name = buildSnapshotFilename(new Date(Number.NaN))
    expect(name).toMatch(/^camelot-\d{8}\.camelot\.json$/)
    expect(name).not.toContain('NaN')
  })
  it('sin argumento usa hoy', () => {
    expect(buildSnapshotFilename()).toMatch(/^camelot-\d{8}\.camelot\.json$/)
  })
})

describe('readLocalFileText', () => {
  it('null / undefined → NO_FILE', async () => {
    expect(await readLocalFileText(null)).toEqual({ ok: false, error: 'NO_FILE' })
    expect(await readLocalFileText(undefined)).toEqual({ ok: false, error: 'NO_FILE' })
  })
  it('size 0 → FILE_EMPTY sin leer', async () => {
    const f = fakeFile(0, async () => 'x')
    expect(await readLocalFileText(f)).toEqual({ ok: false, error: 'FILE_EMPTY' })
    expect(f.text).not.toHaveBeenCalled()
  })
  it('size inválido (NaN, negativo, Infinity) → READ_ERROR sin leer', async () => {
    for (const size of [Number.NaN, -1, Number.POSITIVE_INFINITY]) {
      const f = fakeFile(size, async () => 'x')
      expect(await readLocalFileText(f)).toEqual({ ok: false, error: 'READ_ERROR' })
      expect(f.text).not.toHaveBeenCalled()
    }
  })
  it('size > maxBytes → FILE_TOO_LARGE sin leer', async () => {
    const f = fakeFile(11, async () => 'x')
    expect(await readLocalFileText(f, 10)).toEqual({ ok: false, error: 'FILE_TOO_LARGE' })
    expect(f.text).not.toHaveBeenCalled()
  })
  it('lectura válida', async () => {
    const f = fakeFile(5, async () => 'hola!')
    expect(await readLocalFileText(f, 10)).toEqual({ ok: true, text: 'hola!' })
  })
  it('text() rechaza → READ_ERROR', async () => {
    const f = fakeFile(5, () => Promise.reject(new Error('boom')))
    expect(await readLocalFileText(f)).toEqual({ ok: false, error: 'READ_ERROR' })
  })
  it('text() lanza síncrono → READ_ERROR', async () => {
    const f = {
      size: 5,
      text: () => {
        throw new Error('boom')
      },
    }
    expect(await readLocalFileText(f)).toEqual({ ok: false, error: 'READ_ERROR' })
  })
  it('size pequeño pero contenido multibyte > maxBytes → FILE_TOO_LARGE', async () => {
    const f = fakeFile(3, async () => '€€€€') // 12 bytes UTF-8
    expect(await readLocalFileText(f, 10)).toEqual({ ok: false, error: 'FILE_TOO_LARGE' })
  })
  it('contenido vacío con size > 0 → FILE_EMPTY', async () => {
    const f = fakeFile(4, async () => '')
    expect(await readLocalFileText(f)).toEqual({ ok: false, error: 'FILE_EMPTY' })
  })
})

describe('readSnapshotFileText', () => {
  it('null → NO_FILE', async () => {
    expect(await readSnapshotFileText(null)).toEqual({ ok: false, error: 'NO_FILE' })
  })
  it('respeta SNAPSHOT_MAX_INPUT_BYTES', async () => {
    const big = fakeFile(SNAPSHOT_MAX_INPUT_BYTES + 1, async () => 'x')
    expect(await readSnapshotFileText(big)).toEqual({ ok: false, error: 'FILE_TOO_LARGE' })
    expect(big.text).not.toHaveBeenCalled()
    const ok = fakeFile(SNAPSHOT_MAX_INPUT_BYTES, async () => '{}')
    expect(await readSnapshotFileText(ok)).toEqual({ ok: true, text: '{}' })
  })
})

describe('downloadSnapshot', () => {
  it('en Node (sin document) devuelve false sin lanzar', () => {
    expect(downloadSnapshot('{}')).toBe(false)
    expect(downloadSnapshot('{}', 'a.camelot.json')).toBe(false)
  })
})

describe('paridad FileReadErrorCode ↔ crateMessages', () => {
  const ALL = {
    NO_FILE: true,
    FILE_TOO_LARGE: true,
    FILE_EMPTY: true,
    READ_ERROR: true,
  } satisfies Record<FileReadErrorCode, true>
  it('cada código de lectura tiene clave crate.err.*', () => {
    for (const c of Object.keys(ALL)) {
      expect(ERR_CODES).toContain(c)
      expect(errorKey(c)).toBe(`crate.err.${c}`)
    }
  })
})
