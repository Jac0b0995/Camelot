import { describe, expect, it } from 'vitest'
import {
  storageFail,
  storageOk,
  type LibraryMeta,
  type LibraryStorePort,
  type StorageErrorCode,
} from '../library/libraryDb'
import { buildSnapshot } from '../library/libraryParser'
import { createLibraryRepo } from '../library/libraryRepo'
import type { CrateTrack } from '../library/libraryTypes'
import {
  ROLE_MAX,
  applyPatchLocal,
  clearAction,
  editTrackAction,
  exportNoticeAction,
  exportSnapshotText,
  importLibraryAction,
  importSnapshotAction,
  inferFormat,
  loadInitialAction,
  type CrateDeps,
} from './crateActions'
import { crateReducer, initialCrateState } from './crateReducer'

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

function memoryPort() {
  let tracks = new Map<string, CrateTrack>()
  let meta: LibraryMeta | null = null
  const st = { fail: null as StorageErrorCode | null, saves: 0 }
  const port: LibraryStorePort = {
    async replaceAll(ts, m) {
      st.saves++
      if (st.fail) return storageFail(st.fail)
      tracks = new Map(ts.map((t) => [t.id, structuredClone(t)]))
      meta = { ...m }
      return storageOk(undefined)
    },
    async readAll() {
      if (st.fail) return storageFail(st.fail)
      return storageOk({ tracks: [...tracks.values()].map((t) => structuredClone(t)), meta: meta && { ...meta } })
    },
    async readMeta() {
      return storageOk(meta && { ...meta })
    },
    async patchTrack(id, apply, updatedAt) {
      if (st.fail) return storageFail(st.fail)
      const cur = tracks.get(id)
      if (!cur) return storageFail('NOT_FOUND')
      const next = apply(cur)
      tracks.set(id, next)
      if (meta) meta = { ...meta, updatedAt }
      return storageOk(next)
    },
    async clearAll() {
      if (st.fail) return storageFail(st.fail)
      tracks = new Map()
      meta = null
      return storageOk(undefined)
    },
    close() {},
  }
  return { port, st }
}

function setup() {
  const m = memoryPort()
  const deps: CrateDeps = { repo: createLibraryRepo(m.port), now: () => 7777 }
  return { ...m, deps }
}

const CSV = 'Title,Artist,BPM,Key\nUno,Ana,124,8A\nDos,Beto,126,9A\n'

describe('importLibraryAction', () => {
  it('parsea, guarda con updatedAt = now() y devuelve import/done', async () => {
    const { deps } = setup()
    const a = await importLibraryAction(deps, 1, CSV)
    expect(a.type).toBe('import/done')
    if (a.type !== 'import/done') return
    expect(a.tracks).toHaveLength(2)
    expect(a.saveError).toBeNull()
    expect(a.source).toBe('import')
    expect(a.meta).toMatchObject({ count: 2, updatedAt: 7777, format: 'csv', source: 'import' })
    const loaded = await deps.repo.loadLibrary()
    expect(loaded.ok && loaded.value.tracks).toHaveLength(2)
  })
  it('error de parseo → import/failed con código, sin texto del archivo', async () => {
    const { deps, st } = setup()
    const a = await importLibraryAction(deps, 1, '')
    expect(a).toMatchObject({ type: 'import/failed', reqId: 1, error: 'EMPTY_INPUT' })
    expect(st.saves).toBe(0)
    const b = await importLibraryAction(deps, 2, '<?xml version="1.0"?><raro>Secreto-XYZ</raro>')
    expect(b.type).toBe('import/failed')
    expect(JSON.stringify(b)).not.toContain('Secreto-XYZ')
  })
  it('IndexedDB falla al guardar: las pistas siguen en memoria (INV-3)', async () => {
    const { deps, st } = setup()
    st.fail = 'QUOTA_EXCEEDED'
    const a = await importLibraryAction(deps, 1, CSV)
    expect(a).toMatchObject({ type: 'import/done', saveError: 'QUOTA_EXCEEDED' })
    if (a.type !== 'import/done') return
    expect(a.tracks).toHaveLength(2)
    expect(a.meta).toMatchObject({ count: 2, updatedAt: 7777 })
    const s = crateReducer(crateReducer(initialCrateState, { type: 'op/begin', reqId: 1 }), a)
    expect(s).toMatchObject({ persistence: 'memory', persistError: 'QUOTA_EXCEEDED' })
    expect(s.tracks).toHaveLength(2)
  })
  it('nunca lanza aunque el repo lance', async () => {
    const { deps } = setup()
    const bad: CrateDeps = {
      ...deps,
      repo: { ...deps.repo, saveLibrary: () => Promise.reject(new Error('boom')) },
    }
    expect(await importLibraryAction(bad, 1, CSV)).toMatchObject({ type: 'import/failed', error: 'UNKNOWN' })
  })
})

describe('snapshot: exportar → importar (round-trip)', () => {
  it('exportSnapshotText conserva role y claves; importSnapshotAction usa source snapshot y now()', async () => {
    const tracks = [tr(1, { role: 'peak', playlist: ['P'] }), tr(2, { camelotId: '9A', bpm: 126 })]
    const out = exportSnapshotText(tracks, 'csv', 1_700_000_000_000)
    expect(out.ok).toBe(true)
    if (!out.ok) return
    expect(out.bytes).toBeLessThan(250_000)
    const { deps } = setup()
    const a = await importSnapshotAction(deps, 3, out.text)
    expect(a).toMatchObject({ type: 'import/done', reqId: 3, source: 'snapshot', saveError: null })
    if (a.type !== 'import/done') return
    expect(a.tracks.map((t) => [t.id, t.role, t.camelotId])).toEqual([
      ['csv:1', 'peak', '8A'],
      ['csv:2', null, '9A'],
    ])
    // D6: el `ts` del archivo (2023) NO se usa como fecha de importación.
    expect(a.meta.updatedAt).toBe(7777)
  })
  it('snapshot inválido → import/failed con código', async () => {
    const { deps } = setup()
    expect(await importSnapshotAction(deps, 1, '{no es json')).toMatchObject({
      type: 'import/failed',
      error: 'SNAPSHOT_MALFORMED',
    })
    expect(await importSnapshotAction(deps, 1, JSON.stringify({ v: 99, fmt: 'csv', pl: [], t: [] }))).toMatchObject({
      error: 'SNAPSHOT_VERSION_UNSUPPORTED',
    })
  })
})

describe('exportSnapshotText / exportNoticeAction / inferFormat', () => {
  it('sin pistas → NO_TRACKS', () => {
    expect(exportSnapshotText([], 'csv', 1)).toEqual({ ok: false, error: 'NO_TRACKS' })
  })
  it('demasiado grande → SNAPSHOT_TOO_LARGE', () => {
    const big = Array.from({ length: 5000 }, (_, i) =>
      tr(i, { title: `${'x'.repeat(100)}${i}`, artist: 'y'.repeat(100) }),
    )
    expect(buildSnapshot(big, { format: 'csv' }).ok).toBe(false)
    expect(exportSnapshotText(big, 'csv', 1)).toEqual({ ok: false, error: 'SNAPSHOT_TOO_LARGE' })
  })
  it('avisos de exportación', () => {
    const ok = exportSnapshotText([tr(1)], 'csv', 1)
    expect(exportNoticeAction(ok, true)).toEqual({ type: 'notice/set', notice: { level: 'info', code: 'EXPORTED' } })
    expect(exportNoticeAction(ok, false)).toEqual({
      type: 'notice/set',
      notice: { level: 'error', code: 'DOWNLOAD_FAILED' },
    })
    expect(exportNoticeAction({ ok: false, error: 'SNAPSHOT_TOO_LARGE' }, false)).toEqual({
      type: 'notice/set',
      notice: { level: 'error', code: 'SNAPSHOT_TOO_LARGE' },
    })
  })
  it('inferFormat: meta, prefijo de id o csv', () => {
    const meta: LibraryMeta = { format: 'traktor', count: 1, updatedAt: 1, source: 'import', schema: 1 }
    expect(inferFormat({ meta, tracks: [] })).toBe('traktor')
    expect(inferFormat({ meta: null, tracks: [tr(1, { id: 'rekordbox:9' })] })).toBe('rekordbox')
    expect(inferFormat({ meta: null, tracks: [tr(1, { id: 'zzz:9' })] })).toBe('csv')
    expect(inferFormat({ meta: null, tracks: [] })).toBe('csv')
  })
})

describe('loadInitialAction', () => {
  it('lee lo guardado', async () => {
    const { deps } = setup()
    await importLibraryAction(deps, 1, CSV)
    const a = await loadInitialAction(deps, 2)
    expect(a).toMatchObject({ type: 'load/done', reqId: 2 })
    if (a.type === 'load/done') expect(a.tracks).toHaveLength(2)
  })
  it('IDB no disponible → load/failed', async () => {
    const { deps, st } = setup()
    st.fail = 'IDB_UNAVAILABLE'
    expect(await loadInitialAction(deps, 1)).toEqual({ type: 'load/failed', reqId: 1, error: 'IDB_UNAVAILABLE' })
  })
})

describe('applyPatchLocal', () => {
  it('cambia camelotId (normalizado) y role (saneado, vacío → null)', () => {
    expect(applyPatchLocal(tr(1), { camelotId: '9B' })?.camelotId).toBe('9B')
    expect(applyPatchLocal(tr(1), { camelotId: null })?.camelotId).toBeNull()
    expect(applyPatchLocal(tr(1), { role: '  peak ' })?.role).toBe('peak')
    expect(applyPatchLocal(tr(1, { role: 'x' }), { role: '   ' })?.role).toBeNull()
    expect(applyPatchLocal(tr(1, { role: 'x' }), { role: null })?.role).toBeNull()
  })
  it('trunca role al máximo y neutraliza fórmulas', () => {
    expect(applyPatchLocal(tr(1), { role: 'a'.repeat(200) })?.role).toHaveLength(ROLE_MAX)
    expect(applyPatchLocal(tr(1), { role: '=SUM(A1)' })?.role?.startsWith('=')).toBe(false)
  })
  it('clave inválida → null; patch vacío no cambia nada', () => {
    expect(applyPatchLocal(tr(1), { camelotId: '99Z' as never })).toBeNull()
    expect(applyPatchLocal(tr(1), { role: 5 as never })).toBeNull()
    expect(applyPatchLocal(tr(1), {})).toEqual(tr(1))
  })
  it('no muta la pista original ni toca rawKey/comments', () => {
    const t = tr(1, { comments: 'c', rawKey: 'raw' })
    const r = applyPatchLocal(t, { camelotId: '3A', role: 'r' })
    expect(t.camelotId).toBe('8A')
    expect(r).toMatchObject({ rawKey: 'raw', comments: 'c' })
  })
})

describe('editTrackAction', () => {
  it('idb: persiste con updateTrackLocal y devuelve la pista guardada', async () => {
    const { deps } = setup()
    await importLibraryAction(deps, 1, CSV)
    const loaded = await deps.repo.loadLibrary()
    const t = loaded.ok ? loaded.value.tracks[0] : tr(0)
    const a = await editTrackAction(deps, t, { camelotId: '3A', role: 'closer' }, 'idb')
    expect(a).toMatchObject({ type: 'edit/applied', updatedAt: 7777 })
    const again = await deps.repo.loadLibrary()
    const saved = again.ok ? again.value.tracks.find((x) => x.id === t.id) : undefined
    expect(saved).toMatchObject({ camelotId: '3A', role: 'closer' })
  })
  it('memory: aplica en sesión sin tocar el repo', async () => {
    const { deps, st } = setup()
    st.fail = 'IDB_UNAVAILABLE'
    const a = await editTrackAction(deps, tr(1), { role: 'x' }, 'memory')
    expect(a).toMatchObject({ type: 'edit/applied', track: { role: 'x' } })
  })
  it('valor inválido → edit/failed INVALID_INPUT sin llamar al repo', async () => {
    const { deps } = setup()
    expect(await editTrackAction(deps, tr(1), { camelotId: 'zz' as never }, 'idb')).toEqual({
      type: 'edit/failed',
      error: 'INVALID_INPUT',
    })
  })
  it('fallo de IndexedDB → edit/failed con el código', async () => {
    const { deps, st } = setup()
    await importLibraryAction(deps, 1, CSV)
    st.fail = 'QUOTA_EXCEEDED'
    const a = await editTrackAction(deps, tr(1, { id: 'csv:zzz' }), { role: 'x' }, 'idb')
    expect(a).toEqual({ type: 'edit/failed', error: 'QUOTA_EXCEEDED' })
  })
})

describe('clearAction', () => {
  it('vacía lo guardado', async () => {
    const { deps } = setup()
    await importLibraryAction(deps, 1, CSV)
    expect(await clearAction(deps, 2)).toEqual({ type: 'clear/done', reqId: 2, error: null })
    const l = await deps.repo.loadLibrary()
    expect(l.ok && l.value.tracks).toEqual([])
  })
  it('propaga el error de almacenamiento', async () => {
    const { deps, st } = setup()
    st.fail = 'TX_ABORTED'
    expect(await clearAction(deps, 2)).toEqual({ type: 'clear/done', reqId: 2, error: 'TX_ABORTED' })
  })
})
