import { describe, expect, it } from 'vitest'
import type { LibraryMeta } from '../library/libraryDb'
import type { CrateTrack } from '../library/libraryTypes'
import {
  crateReducer,
  initialCrateState,
  selectLastImportMs,
  type CrateAction,
  type CrateState,
} from './crateReducer'

const tr = (i: number, over: Partial<CrateTrack> = {}): CrateTrack => ({
  id: `csv:${i}`,
  title: `T${i}`,
  artist: 'A',
  bpm: 120,
  camelotId: '8A',
  rawKey: '8A',
  playlist: [],
  role: null,
  comments: '',
  ...over,
})
const meta = (over: Partial<LibraryMeta> = {}): LibraryMeta => ({
  format: 'csv',
  count: 2,
  updatedAt: 1000,
  source: 'import',
  schema: 1,
  ...over,
})
const run = (s: CrateState, ...as: CrateAction[]) => as.reduce(crateReducer, s)
const begun = (id: number) => crateReducer(initialCrateState, { type: 'op/begin', reqId: id })

describe('estado inicial y carga', () => {
  it('arranca en loading, vacío y con persistencia idb', () => {
    expect(initialCrateState).toMatchObject({ status: 'loading', tracks: [], persistence: 'idb', busy: false })
  })
  it('load/done → ready con pistas y meta', () => {
    const s = run(begun(1), { type: 'load/done', reqId: 1, tracks: [tr(1), tr(2)], meta: meta() })
    expect(s).toMatchObject({ status: 'ready', busy: false, persistence: 'idb', persistError: null })
    expect(s.tracks).toHaveLength(2)
    expect(selectLastImportMs(s)).toBe(1000)
  })
  it('load/failed → ready vacío en memoria con aviso (la app no se rompe)', () => {
    const s = run(begun(1), { type: 'load/failed', reqId: 1, error: 'IDB_UNAVAILABLE' })
    expect(s).toMatchObject({
      status: 'ready',
      tracks: [],
      persistence: 'memory',
      persistError: 'IDB_UNAVAILABLE',
      notice: { level: 'error', code: 'IDB_UNAVAILABLE' },
    })
    expect(selectLastImportMs(s)).toBeNull()
  })
})

describe('importación', () => {
  const ready = run(begun(1), { type: 'load/done', reqId: 1, tracks: [tr(1)], meta: meta({ count: 1 }) })
  const imp = (over: Partial<Extract<CrateAction, { type: 'import/done' }>> = {}): CrateAction => ({
    type: 'import/done',
    reqId: 2,
    tracks: [tr(7), tr(8), tr(9)],
    meta: meta({ count: 3, updatedAt: 5000 }),
    source: 'import',
    saveError: null,
    warnings: [{ code: 'ROW_SKIPPED', count: 2, key: 'crate.warn.ROW_SKIPPED' }],
    ...over,
  })

  it('reemplaza la librería, guarda warnings y avisa IMPORTED', () => {
    const s = run(ready, { type: 'op/begin', reqId: 2 }, imp())
    expect(s.tracks.map((t) => t.id)).toEqual(['csv:7', 'csv:8', 'csv:9'])
    expect(s).toMatchObject({ persistence: 'idb', busy: false, notice: { level: 'info', code: 'IMPORTED' } })
    expect(s.warnings).toHaveLength(1)
    expect(selectLastImportMs(s)).toBe(5000)
  })
  it('snapshot → SNAPSHOT_IMPORTED', () => {
    const s = run(ready, { type: 'op/begin', reqId: 2 }, imp({ source: 'snapshot' }))
    expect(s.notice).toEqual({ level: 'info', code: 'SNAPSHOT_IMPORTED' })
  })
  it('fallo al guardar: conserva las pistas en memoria y avisa MEMORY_ONLY', () => {
    const s = run(ready, { type: 'op/begin', reqId: 2 }, imp({ saveError: 'QUOTA_EXCEEDED' }))
    expect(s.tracks).toHaveLength(3)
    expect(s).toMatchObject({
      persistence: 'memory',
      persistError: 'QUOTA_EXCEEDED',
      notice: { level: 'warn', code: 'MEMORY_ONLY' },
    })
    expect(s.meta?.count).toBe(3)
    expect(selectLastImportMs(s)).toBeNull()
  })
  it('reimportar con éxito tras degradar vuelve a idb', () => {
    const mem = run(ready, { type: 'op/begin', reqId: 2 }, imp({ saveError: 'IDB_UNAVAILABLE' }))
    const s = run(mem, { type: 'op/begin', reqId: 3 }, imp({ reqId: 3 }))
    expect(s).toMatchObject({ persistence: 'idb', persistError: null })
  })
  it('import/failed no toca pistas ni meta y muestra el error', () => {
    const s = run(ready, { type: 'op/begin', reqId: 2 }, {
      type: 'import/failed',
      reqId: 2,
      error: 'XML_MALFORMED',
      warnings: [],
    })
    expect(s.tracks).toEqual(ready.tracks)
    expect(s.meta).toEqual(ready.meta)
    expect(s).toMatchObject({ busy: false, notice: { level: 'error', code: 'XML_MALFORMED' } })
  })
  it('ignora respuestas obsoletas (reqId distinto)', () => {
    const s = run(ready, { type: 'op/begin', reqId: 2 }, { type: 'op/begin', reqId: 3 }, imp({ reqId: 2 }))
    expect(s.tracks).toEqual(ready.tracks)
    expect(s.busy).toBe(true)
    expect(s.reqId).toBe(3)
  })
})

describe('vaciar', () => {
  const loaded = run(begun(1), { type: 'load/done', reqId: 1, tracks: [tr(1)], meta: meta() })
  it('éxito: vacía todo y avisa CLEARED', () => {
    const s = run(loaded, { type: 'op/begin', reqId: 2 }, { type: 'clear/done', reqId: 2, error: null })
    expect(s).toMatchObject({ tracks: [], meta: null, warnings: [], notice: { level: 'info', code: 'CLEARED' } })
    expect(selectLastImportMs(s)).toBeNull()
  })
  it('fallo con datos guardados: no vacía nada y muestra el error', () => {
    const s = run(loaded, { type: 'op/begin', reqId: 2 }, { type: 'clear/done', reqId: 2, error: 'TX_ABORTED' })
    expect(s.tracks).toHaveLength(1)
    expect(s.notice).toEqual({ level: 'error', code: 'TX_ABORTED' })
  })
  it('fallo estando solo en memoria: vacía la sesión igualmente', () => {
    const mem = run(begun(1), { type: 'load/failed', reqId: 1, error: 'IDB_UNAVAILABLE' })
    const withTracks = run(mem, { type: 'op/begin', reqId: 2 }, {
      type: 'import/done', reqId: 2, tracks: [tr(1)], meta: meta(), source: 'import',
      saveError: 'IDB_UNAVAILABLE', warnings: [],
    })
    const s = run(withTracks, { type: 'op/begin', reqId: 3 }, { type: 'clear/done', reqId: 3, error: 'IDB_UNAVAILABLE' })
    expect(s.tracks).toEqual([])
    expect(s.persistence).toBe('memory')
  })
})

describe('edición', () => {
  const loaded = run(begun(1), { type: 'load/done', reqId: 1, tracks: [tr(1), tr(2)], meta: meta() })
  it('reemplaza solo la pista editada y actualiza meta.updatedAt en idb', () => {
    const s = run(loaded, { type: 'edit/applied', track: tr(2, { role: 'peak' }), updatedAt: 9000 })
    expect(s.tracks[1].role).toBe('peak')
    expect(s.tracks[0]).toBe(loaded.tracks[0])
    expect(s.meta?.updatedAt).toBe(9000)
  })
  it('en memoria no toca meta.updatedAt', () => {
    const mem: CrateState = { ...loaded, persistence: 'memory' }
    const s = run(mem, { type: 'edit/applied', track: tr(1, { role: 'x' }), updatedAt: 9000 })
    expect(s.meta?.updatedAt).toBe(1000)
  })
  it('id desconocido → sin cambios', () => {
    expect(run(loaded, { type: 'edit/applied', track: tr(99), updatedAt: 1 })).toBe(loaded)
  })
  it('edit/failed solo muestra aviso y conserva las pistas', () => {
    const s = run(loaded, { type: 'edit/failed', error: 'QUOTA_EXCEEDED' })
    expect(s.tracks).toBe(loaded.tracks)
    expect(s.notice).toEqual({ level: 'error', code: 'QUOTA_EXCEEDED' })
  })
})

describe('avisos', () => {
  it('set y dismiss', () => {
    const a = run(initialCrateState, { type: 'notice/set', notice: { level: 'info', code: 'EXPORTED' } })
    expect(a.notice).toEqual({ level: 'info', code: 'EXPORTED' })
    expect(run(a, { type: 'notice/dismiss' }).notice).toBeNull()
    expect(run(initialCrateState, { type: 'notice/dismiss' })).toBe(initialCrateState)
  })
})

describe('el reducer no muta el estado previo', () => {
  it('estado congelado sigue intacto', () => {
    const s = Object.freeze({ ...initialCrateState })
    expect(() => crateReducer(s, { type: 'op/begin', reqId: 1 })).not.toThrow()
    expect(s.busy).toBe(false)
  })
})
