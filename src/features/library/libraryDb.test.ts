import { describe, expect, it } from 'vitest'
import { createIdbPort, type LibraryMeta } from './libraryDb'
import type { CrateTrack } from './libraryTypes'

// ---------- Mini IDBFactory falso (a mano, sin dependencias) ----------

interface MockReq {
  result?: unknown
  error: { name: string } | null
  onsuccess?: () => void
  onerror?: () => void
  onblocked?: () => void
  onupgradeneeded?: (ev: { oldVersion: number }) => void
  transaction?: { abort(): void }
}

interface MockOpts {
  openError?: string
  /** Número de `open()` iniciales que se bloquean (transitorio). */
  blockOpens?: number
  /** Índice (base 0) del `put` global que falla con QuotaExceededError. */
  quotaOnPutAt?: number
  /** Aborta externamente la transacción en el primer `put`. */
  abortOnPut?: boolean
}

interface MockDb {
  closed: boolean
  onversionchange?: () => void
  onclose?: () => void
  createObjectStore(name: string, options?: { keyPath?: string }): void
  transaction(names: string[], mode: string): MockTx
  close(): void
}

interface MockTx {
  error: { name: string } | null
  oncomplete?: () => void
  onabort?: () => void
  objectStore(name: string): MockStore
  abort(): void
}

interface MockStore {
  put(value: unknown, key?: string): MockReq
  get(key: string): MockReq
  getAll(): MockReq
  clear(): MockReq
}

function createMockFactory(opts: MockOpts = {}) {
  const data = { tracks: new Map<string, unknown>(), meta: new Map<string, unknown>() }
  const created: Array<{ name: string; options?: { keyPath?: string } }> = []
  const dbs: MockDb[] = []
  let opens = 0
  let blocked = opts.blockOpens ?? 0
  let upgraded = false
  let putCount = 0

  function makeDb(): MockDb {
    const db: MockDb = {
      closed: false,
      createObjectStore(name, options) {
        created.push({ name, options })
      },
      close() {
        db.closed = true
      },
      transaction(names, _mode) {
        void _mode
        if (db.closed) throw new DOMException('closed', 'InvalidStateError')
        const snap = { tracks: new Map(data.tracks), meta: new Map(data.meta) }
        let pending = 0
        let finished = false
        const tx: MockTx = {
          error: null,
          abort() {
            if (finished) throw new DOMException('finished', 'InvalidStateError')
            finished = true
            data.tracks = snap.tracks
            data.meta = snap.meta
            queueMicrotask(() => tx.onabort?.())
          },
          objectStore(name) {
            if (!names.includes(name)) throw new DOMException('nf', 'NotFoundError')
            const store = name === 'tracks' ? 'tracks' : 'meta'
            const enqueue = (run: () => unknown, failWith?: string): MockReq => {
              const req: MockReq = { error: null }
              pending++
              queueMicrotask(() => {
                if (finished) return
                if (failWith) {
                  req.error = { name: failWith }
                  req.onerror?.()
                  if (!finished) tx.abort()
                } else {
                  req.result = run()
                  req.onsuccess?.()
                }
                pending--
                queueMicrotask(() => {
                  if (!finished && pending === 0) {
                    finished = true
                    tx.oncomplete?.()
                  }
                })
              })
              return req
            }
            return {
              put(value, key) {
                const n = putCount++
                if (opts.abortOnPut) {
                  const req = enqueue(() => undefined)
                  queueMicrotask(() => {
                    if (!finished) tx.abort()
                  })
                  return req
                }
                if (opts.quotaOnPutAt === n) return enqueue(() => undefined, 'QuotaExceededError')
                return enqueue(() => {
                  const k = key ?? (value as { id: string }).id
                  data[store] = new Map(data[store]).set(k, structuredClone(value))
                })
              },
              get: (key) => enqueue(() => data[store].get(key)),
              getAll: () => enqueue(() => [...data[store].values()]),
              clear: () =>
                enqueue(() => {
                  data[store] = new Map()
                }),
            }
          },
        }
        return tx
      },
    }
    dbs.push(db)
    return db
  }

  const factory = {
    open(): MockReq {
      opens++
      const req: MockReq = { error: null }
      queueMicrotask(() => {
        if (opts.openError) {
          req.error = { name: opts.openError }
          req.onerror?.()
          return
        }
        if (blocked > 0) {
          blocked--
          req.onblocked?.()
          return
        }
        const db = makeDb()
        req.result = db
        if (!upgraded) {
          upgraded = true
          req.onupgradeneeded?.({ oldVersion: 0 })
        }
        req.onsuccess?.()
      })
      return req
    },
  }

  return {
    factory: factory as unknown as IDBFactory,
    data,
    created,
    dbs,
    opens: () => opens,
  }
}

const track = (i: number): CrateTrack => ({
  id: `csv:${i}`,
  title: `T${i}`,
  artist: 'A',
  bpm: 120,
  camelotId: '8A',
  rawKey: '8A',
  playlist: [],
  role: null,
  comments: '',
})
const meta = (updatedAt = 1): LibraryMeta => ({ format: 'csv', count: 2, updatedAt, source: 'import', schema: 1 })

describe('libraryDb · disponibilidad', () => {
  it('factory = null → IDB_UNAVAILABLE en todos los métodos, sin lanzar', async () => {
    const port = createIdbPort(null)
    const bad = { ok: false, error: 'IDB_UNAVAILABLE' }
    expect(await port.replaceAll([track(1)], meta())).toEqual(bad)
    expect(await port.readAll()).toEqual(bad)
    expect(await port.readMeta()).toEqual(bad)
    expect(await port.patchTrack('csv:1', (t) => t, 1)).toEqual(bad)
    expect(await port.clearAll()).toEqual(bad)
    expect(() => port.close()).not.toThrow()
  })

  it('sin factory y sin globalThis.indexedDB (Node) → IDB_UNAVAILABLE', async () => {
    expect(await createIdbPort().readMeta()).toEqual({ ok: false, error: 'IDB_UNAVAILABLE' })
  })

  it('SecurityError al abrir (modo privado) → IDB_UNAVAILABLE', async () => {
    const m = createMockFactory({ openError: 'SecurityError' })
    expect(await createIdbPort(m.factory).readMeta()).toEqual({ ok: false, error: 'IDB_UNAVAILABLE' })
  })

  it('open() que lanza síncrono → IDB_UNAVAILABLE', async () => {
    const throwing = {
      open() {
        throw new DOMException('x', 'SecurityError')
      },
    } as unknown as IDBFactory
    expect(await createIdbPort(throwing).readAll()).toEqual({ ok: false, error: 'IDB_UNAVAILABLE' })
  })

  it('onblocked → IDB_BLOCKED', async () => {
    const m = createMockFactory({ blockOpens: 1 })
    expect(await createIdbPort(m.factory).readMeta()).toEqual({ ok: false, error: 'IDB_BLOCKED' })
  })
})

describe('libraryDb · esquema y CRUD', () => {
  it('onupgradeneeded (oldVersion 0) crea tracks (keyPath id) y meta', async () => {
    const m = createMockFactory()
    await createIdbPort(m.factory).readMeta()
    expect(m.created).toEqual([{ name: 'tracks', options: { keyPath: 'id' } }, { name: 'meta', options: undefined }])
  })

  it('flujo completo replaceAll/readAll/readMeta/patchTrack/clearAll', async () => {
    const m = createMockFactory()
    const port = createIdbPort(m.factory)
    expect(await port.readAll()).toEqual({ ok: true, value: { tracks: [], meta: null } })
    expect(await port.replaceAll([track(1), track(2)], meta(10))).toEqual({ ok: true, value: undefined })
    expect(await port.readMeta()).toEqual({ ok: true, value: meta(10) })
    const all = await port.readAll()
    expect(all).toEqual({ ok: true, value: { tracks: [track(1), track(2)], meta: meta(10) } })

    const patched = await port.patchTrack('csv:1', (t) => ({ ...t, role: 'Peak' }), 99)
    expect(patched).toEqual({ ok: true, value: { ...track(1), role: 'Peak' } })
    expect(await port.readMeta()).toEqual({ ok: true, value: meta(99) })
    expect(await port.patchTrack('csv:404', (t) => t, 1)).toEqual({ ok: false, error: 'NOT_FOUND' })

    expect(await port.replaceAll([track(3)], { ...meta(20), count: 1 })).toEqual({ ok: true, value: undefined })
    const re = await port.readAll()
    expect(re.ok && re.value.tracks.map((t) => t.id)).toEqual(['csv:3'])

    expect(await port.clearAll()).toEqual({ ok: true, value: undefined })
    expect(await port.readAll()).toEqual({ ok: true, value: { tracks: [], meta: null } })
  })

  it('usa una sola conexión para varias operaciones', async () => {
    const m = createMockFactory()
    const port = createIdbPort(m.factory)
    await port.readMeta()
    await port.readAll()
    expect(m.opens()).toBe(1)
  })
})

describe('libraryDb · fallos de transacción', () => {
  it('QuotaExceededError en put durante replaceAll → QUOTA_EXCEEDED y rollback', async () => {
    const m = createMockFactory({ quotaOnPutAt: 3 })
    const port = createIdbPort(m.factory)
    // puts 0..2: libreria inicial (2 tracks + meta)
    expect((await port.replaceAll([track(1), track(2)], meta(1))).ok).toBe(true)
    // put 3: primer track del segundo guardado → falla
    expect(await port.replaceAll([track(7), track(8)], meta(2))).toEqual({ ok: false, error: 'QUOTA_EXCEEDED' })
    const r = await port.readAll()
    expect(r).toEqual({ ok: true, value: { tracks: [track(1), track(2)], meta: meta(1) } })
  })

  it('onabort externo → TX_ABORTED y sin datos a medias', async () => {
    const m = createMockFactory({ abortOnPut: true })
    const port = createIdbPort(m.factory)
    expect(await port.replaceAll([track(1)], meta())).toEqual({ ok: false, error: 'TX_ABORTED' })
    expect(m.data.tracks.size).toBe(0)
    expect(m.data.meta.size).toBe(0)
  })
})

describe('libraryDb · reconexión', () => {
  it('tras un onblocked transitorio la siguiente llamada reabre y opera', async () => {
    const m = createMockFactory({ blockOpens: 1 })
    const port = createIdbPort(m.factory)
    expect(await port.readMeta()).toEqual({ ok: false, error: 'IDB_BLOCKED' })
    expect(await port.replaceAll([track(1)], meta())).toEqual({ ok: true, value: undefined })
    expect(m.opens()).toBe(2)
  })

  it('tras un error de open la siguiente llamada reintenta (no cachea el fallo)', async () => {
    const m = createMockFactory({ openError: 'SecurityError' })
    const port = createIdbPort(m.factory)
    await port.readMeta()
    await port.readMeta()
    expect(m.opens()).toBe(2)
  })

  it('tras db.onclose se reabre y los datos persisten', async () => {
    const m = createMockFactory()
    const port = createIdbPort(m.factory)
    await port.replaceAll([track(1)], meta(5))
    m.dbs[0].closed = true
    m.dbs[0].onclose?.()
    expect(await port.readMeta()).toEqual({ ok: true, value: meta(5) })
    expect(m.opens()).toBe(2)
  })

  it('onversionchange cierra la conexión y la siguiente llamada reabre', async () => {
    const m = createMockFactory()
    const port = createIdbPort(m.factory)
    await port.readMeta()
    m.dbs[0].onversionchange?.()
    expect(m.dbs[0].closed).toBe(true)
    expect((await port.readMeta()).ok).toBe(true)
    expect(m.opens()).toBe(2)
  })

  it('conexión cerrada sin aviso (InvalidStateError en transaction) → error y reapertura posterior', async () => {
    const m = createMockFactory()
    const port = createIdbPort(m.factory)
    await port.readMeta()
    m.dbs[0].closed = true // sin disparar onclose
    expect(await port.readMeta()).toEqual({ ok: false, error: 'IDB_UNAVAILABLE' })
    expect((await port.readMeta()).ok).toBe(true)
    expect(m.opens()).toBe(2)
  })

  it('close() cierra la conexión y permite reabrir', async () => {
    const m = createMockFactory()
    const port = createIdbPort(m.factory)
    await port.readMeta()
    port.close()
    await Promise.resolve()
    expect(m.dbs[0].closed).toBe(true)
    expect((await port.readMeta()).ok).toBe(true)
    expect(m.opens()).toBe(2)
  })
})
