import { describe, expect, it } from 'vitest'
import {
  storageFail,
  storageOk,
  type LibraryMeta,
  type LibraryStorePort,
  type StorageErrorCode,
} from './libraryDb'
import { createLibraryRepo } from './libraryRepo'
import { LIBRARY_LIMITS, type CrateTrack } from './libraryTypes'

const track = (i: number, over: Partial<CrateTrack> = {}): CrateTrack => ({
  id: `csv:${i}`,
  title: `T${i}`,
  artist: 'A',
  bpm: 120,
  camelotId: '8A',
  rawKey: '8A',
  playlist: ['p'],
  role: null,
  comments: '',
  ...over,
})

/** Puerto en memoria con rollback real: si una escritura falla a mitad, se restaura el estado previo. */
function createMemoryPort() {
  let tracks = new Map<string, CrateTrack>()
  let meta: LibraryMeta | null = null
  const state = {
    calls: 0,
    failAtPut: null as number | null,
    failCode: 'QUOTA_EXCEEDED' as StorageErrorCode,
    throwOnCall: false,
  }
  const port: LibraryStorePort = {
    async replaceAll(ts, m) {
      state.calls++
      if (state.throwOnCall) throw new Error('boom')
      const backupT = tracks
      const backupM = meta
      try {
        tracks = new Map()
        let n = 0
        for (const t of ts) {
          if (state.failAtPut !== null && n === state.failAtPut) throw new Error('fail')
          tracks.set(t.id, structuredClone(t))
          n++
        }
        meta = { ...m }
        return storageOk(undefined)
      } catch {
        tracks = backupT
        meta = backupM
        return storageFail(state.failCode)
      }
    },
    async readAll() {
      state.calls++
      return storageOk({ tracks: [...tracks.values()].map((t) => structuredClone(t)), meta: meta && { ...meta } })
    },
    async readMeta() {
      state.calls++
      return storageOk(meta && { ...meta })
    },
    async patchTrack(id, apply, updatedAt) {
      state.calls++
      const cur = tracks.get(id)
      if (!cur) return storageFail('NOT_FOUND')
      const next = apply(cur)
      tracks.set(id, next)
      if (meta) meta = { ...meta, updatedAt }
      return storageOk(next)
    },
    async clearAll() {
      state.calls++
      tracks = new Map()
      meta = null
      return storageOk(undefined)
    },
    close() {},
  }
  return { port, state }
}

async function seeded() {
  const m = createMemoryPort()
  const repo = createLibraryRepo(m.port)
  await repo.saveLibrary([track(1), track(2)], { format: 'csv', source: 'import', updatedAt: 1000 })
  return { ...m, repo }
}

describe('libraryRepo · lectura/escritura', () => {
  it('estado inicial vacío', async () => {
    const repo = createLibraryRepo(createMemoryPort().port)
    expect(await repo.loadLibrary()).toEqual({ ok: true, value: { tracks: [], meta: null } })
    expect(await repo.getMeta()).toEqual({ ok: true, value: null })
  })

  it('round-trip save/load/getMeta', async () => {
    const { repo } = await seeded()
    const meta: LibraryMeta = { format: 'csv', count: 2, updatedAt: 1000, source: 'import', schema: 1 }
    const saved = await repo.saveLibrary([track(1), track(2)], { format: 'csv', source: 'import', updatedAt: 1000 })
    expect(saved).toEqual({ ok: true, value: meta })
    const loaded = await repo.loadLibrary()
    expect(loaded).toEqual({ ok: true, value: { tracks: [track(1), track(2)], meta } })
    expect(await repo.getMeta()).toEqual({ ok: true, value: meta })
  })

  it('usa Date.now() si no se pasa updatedAt', async () => {
    const repo = createLibraryRepo(createMemoryPort().port)
    const before = Date.now()
    const r = await repo.saveLibrary([track(1)], { format: 'rekordbox', source: 'snapshot' })
    expect(r.ok && r.value.updatedAt >= before).toBe(true)
  })

  it.each(['QUOTA_EXCEEDED', 'TX_ABORTED'] as const)('atomicidad: fallo %s a mitad conserva lo previo', async (code) => {
    const { repo, state } = await seeded()
    state.failAtPut = 1
    state.failCode = code
    const r = await repo.saveLibrary([track(7), track(8), track(9)], { format: 'csv', source: 'import', updatedAt: 5 })
    expect(r).toEqual({ ok: false, error: code })
    const loaded = await repo.loadLibrary()
    expect(loaded.ok && loaded.value.tracks.map((t) => t.id)).toEqual(['csv:1', 'csv:2'])
    expect(loaded.ok && loaded.value.meta?.updatedAt).toBe(1000)
  })

  it('más de maxTracks → INVALID_INPUT sin tocar el almacén', async () => {
    const { repo, state } = await seeded()
    const calls = state.calls
    const big = new Array<CrateTrack>(LIBRARY_LIMITS.maxTracks + 1)
    expect(await repo.saveLibrary(big, { format: 'csv', source: 'import' })).toEqual({
      ok: false,
      error: 'INVALID_INPUT',
    })
    expect(state.calls).toBe(calls)
  })

  it('clearLibrary vacía tracks y meta', async () => {
    const { repo } = await seeded()
    expect((await repo.clearLibrary()).ok).toBe(true)
    expect(await repo.loadLibrary()).toEqual({ ok: true, value: { tracks: [], meta: null } })
  })
})

describe('libraryRepo · updateTrackLocal', () => {
  it('actualiza solo camelotId', async () => {
    const { repo } = await seeded()
    const r = await repo.updateTrackLocal('csv:1', { camelotId: '9B' }, 2000)
    expect(r).toEqual({ ok: true, value: track(1, { camelotId: '9B' }) })
  })

  it('actualiza solo role', async () => {
    const { repo } = await seeded()
    const r = await repo.updateTrackLocal('csv:1', { role: 'Peak' })
    expect(r).toEqual({ ok: true, value: track(1, { role: 'Peak' }) })
  })

  it('limpia ambos a null', async () => {
    const { repo } = await seeded()
    await repo.updateTrackLocal('csv:1', { role: 'Peak' })
    const r = await repo.updateTrackLocal('csv:1', { camelotId: null, role: null })
    expect(r).toEqual({ ok: true, value: track(1, { camelotId: null, role: null }) })
  })

  it('normaliza camelotId de entrada válida', async () => {
    const { repo } = await seeded()
    const r = await repo.updateTrackLocal('csv:1', { camelotId: '12b' as never })
    expect(r.ok && r.value.camelotId).toBe('12B')
  })

  it('sanea role: fórmula, control, HTML, 40 chars y solo espacios', async () => {
    const { repo } = await seeded()
    const role = async (v: string) => {
      const r = await repo.updateTrackLocal('csv:1', { role: v })
      return r.ok ? r.value.role : r.error
    }
    expect(await role('=SUM(A1)')).toBe("'=SUM(A1)")
    expect(await role('a\u0000b\u202Ec')).toBe('abc')
    expect(await role('<b>x</b>')).toBe('bx/b')
    expect(await role('x'.repeat(100))).toBe('x'.repeat(40))
    expect(await role('   ')).toBeNull()
  })

  it('rechaza camelotId inválido sin modificar nada', async () => {
    const { repo } = await seeded()
    expect(await repo.updateTrackLocal('csv:1', { camelotId: 'zzz' as never })).toEqual({
      ok: false,
      error: 'INVALID_INPUT',
    })
    const l = await repo.loadLibrary()
    expect(l.ok && l.value.tracks[0].camelotId).toBe('8A')
  })

  it('actualiza meta.updatedAt', async () => {
    const { repo } = await seeded()
    await repo.updateTrackLocal('csv:2', { role: 'Warm' }, 4242)
    const m = await repo.getMeta()
    expect(m.ok && m.value?.updatedAt).toBe(4242)
  })

  it('NOT_FOUND si el id no existe', async () => {
    const { repo } = await seeded()
    expect(await repo.updateTrackLocal('csv:99', { role: 'x' })).toEqual({ ok: false, error: 'NOT_FOUND' })
  })
})

describe('libraryRepo · nunca lanza', () => {
  it('un puerto que lanza produce { ok:false, UNKNOWN }', async () => {
    const m = createMemoryPort()
    m.state.throwOnCall = true
    const repo = createLibraryRepo(m.port)
    await expect(repo.saveLibrary([track(1)], { format: 'csv', source: 'import' })).resolves.toEqual({
      ok: false,
      error: 'UNKNOWN',
    })
  })

  it('puerto con todos los métodos rechazando → UNKNOWN', async () => {
    const reject = () => Promise.reject(new Error('x'))
    const repo = createLibraryRepo({
      replaceAll: reject,
      readAll: reject,
      readMeta: reject,
      patchTrack: reject,
      clearAll: reject,
      close() {},
    })
    const bad = { ok: false, error: 'UNKNOWN' }
    expect(await repo.loadLibrary()).toEqual(bad)
    expect(await repo.getMeta()).toEqual(bad)
    expect(await repo.clearLibrary()).toEqual(bad)
    expect(await repo.updateTrackLocal('a', { role: 'x' })).toEqual(bad)
  })
})
