// Persistencia local de la librería en IndexedDB (F3-02 · Ola 2). Sin red ni dependencias (INV-1, INV-2, INV-3).
// Ningún método lanza: todo fallo se devuelve como `{ ok: false, error }`.
import type { CrateTrack, LibraryFormat } from './libraryTypes'

export const LIBRARY_DB_NAME = 'camelot-library'
export const LIBRARY_DB_VERSION = 1
export const STORE_TRACKS = 'tracks'
export const STORE_META = 'meta'
/** Clave fija del único registro de `meta`. */
export const META_KEY = 'library'

export interface LibraryMeta {
  format: LibraryFormat
  count: number
  updatedAt: number
  source: 'import' | 'snapshot'
  schema: 1
}

export type StorageErrorCode =
  | 'IDB_UNAVAILABLE'
  | 'IDB_BLOCKED'
  | 'QUOTA_EXCEEDED'
  | 'TX_ABORTED'
  | 'NOT_FOUND'
  | 'INVALID_INPUT'
  | 'UNKNOWN'

export type StorageResult<T> = { ok: true; value: T } | { ok: false; error: StorageErrorCode }

export const storageOk = <T>(value: T): StorageResult<T> => ({ ok: true, value })
export const storageFail = (error: StorageErrorCode): { ok: false; error: StorageErrorCode } => ({
  ok: false,
  error,
})

/** Puerto mínimo de almacenamiento; cada operación de escritura es atómica (una transacción). */
export interface LibraryStorePort {
  /** Reemplaza tracks + meta en una sola transacción: o queda todo o no cambia nada. */
  replaceAll(tracks: readonly CrateTrack[], meta: LibraryMeta): Promise<StorageResult<void>>
  readAll(): Promise<StorageResult<{ tracks: CrateTrack[]; meta: LibraryMeta | null }>>
  readMeta(): Promise<StorageResult<LibraryMeta | null>>
  /** Lee el track, aplica `apply` y actualiza `meta.updatedAt` (si hay meta) en una transacción. */
  patchTrack(
    id: string,
    apply: (track: CrateTrack) => CrateTrack,
    updatedAt: number,
  ): Promise<StorageResult<CrateTrack>>
  /** Borra tracks y meta en una sola transacción. */
  clearAll(): Promise<StorageResult<void>>
  /** Cierra la conexión; la siguiente operación la reabre. */
  close(): void
}

function errName(e: unknown): string {
  return typeof e === 'object' && e !== null && 'name' in e ? String((e as { name: unknown }).name) : ''
}

/** Errores al abrir la BD o iniciar una transacción. */
function mapOpenError(e: unknown): StorageErrorCode {
  const n = errName(e)
  if (n === 'SecurityError' || n === 'InvalidStateError') return 'IDB_UNAVAILABLE'
  if (n === 'QuotaExceededError') return 'QUOTA_EXCEEDED'
  return 'UNKNOWN'
}

/** Errores durante una transacción. */
function mapTxError(e: unknown): StorageErrorCode {
  const n = errName(e)
  if (n === 'QuotaExceededError') return 'QUOTA_EXCEEDED'
  if (n === 'AbortError') return 'TX_ABORTED'
  return 'UNKNOWN'
}

interface TxControl {
  /** Engancha un request: aborta la transacción si falla; `onOk` corre protegido. */
  on<R extends IDBRequest>(req: R, onOk?: (r: R) => void): void
  /** Aborta la transacción con un código concreto (el primero gana). */
  abort(code: StorageErrorCode): void
}

type TxBody<T> = (tx: IDBTransaction, ctl: TxControl) => () => T

export function createIdbPort(factory?: IDBFactory | null): LibraryStorePort {
  const idb: IDBFactory | null =
    factory !== undefined ? factory : typeof globalThis.indexedDB !== 'undefined' ? globalThis.indexedDB : null

  let conn: Promise<StorageResult<IDBDatabase>> | null = null

  function connect(): Promise<StorageResult<IDBDatabase>> {
    if (idb === null) return Promise.resolve(storageFail('IDB_UNAVAILABLE'))
    if (conn) return conn
    const p: Promise<StorageResult<IDBDatabase>> = new Promise((resolve) => {
      let settled = false
      const settle = (r: StorageResult<IDBDatabase>): void => {
        if (!settled) {
          settled = true
          resolve(r)
        }
      }
      let req: IDBOpenDBRequest
      try {
        req = idb.open(LIBRARY_DB_NAME, LIBRARY_DB_VERSION)
      } catch (e) {
        settle(storageFail(mapOpenError(e)))
        return
      }
      req.onupgradeneeded = (ev) => {
        try {
          const db = req.result
          switch (ev.oldVersion) {
            case 0:
              db.createObjectStore(STORE_TRACKS, { keyPath: 'id' })
              db.createObjectStore(STORE_META)
              break
            // Futuras migraciones: case 1: …
          }
        } catch (e) {
          try {
            req.transaction?.abort()
          } catch {
            // ya abortada
          }
          settle(storageFail(mapOpenError(e)))
        }
      }
      req.onsuccess = () => {
        const db = req.result
        if (settled) {
          // Llegó tarde (p. ej. tras `onblocked`): no dejar una conexión abierta sin dueño.
          try {
            db.close()
          } catch {
            // ignorar
          }
          return
        }
        const drop = (): void => {
          if (conn === p) conn = null
        }
        db.onversionchange = () => {
          drop()
          try {
            db.close()
          } catch {
            // ignorar
          }
        }
        // Safari/iOS puede cerrar la conexión en segundo plano: la próxima operación reabre.
        db.onclose = drop
        settle(storageOk(db))
      }
      req.onerror = () => settle(storageFail(mapOpenError(req.error)))
      req.onblocked = () => settle(storageFail('IDB_BLOCKED'))
    })
    conn = p
    // Si open() falla o queda bloqueado, no se cachea el fallo.
    void p.then((r) => {
      if (!r.ok && conn === p) conn = null
    })
    return p
  }

  async function withTx<T>(
    stores: string[],
    mode: IDBTransactionMode,
    body: TxBody<T>,
  ): Promise<StorageResult<T>> {
    try {
      const c = await connect()
      if (!c.ok) return c
      const db = c.value
      return await new Promise<StorageResult<T>>((resolve) => {
        let done = false
        let code: StorageErrorCode | null = null
        const settle = (r: StorageResult<T>): void => {
          if (!done) {
            done = true
            resolve(r)
          }
        }
        let tx: IDBTransaction
        try {
          tx = db.transaction(stores, mode)
        } catch (e) {
          conn = null // conexión cerrada por el navegador: reabrir en la próxima llamada
          settle(storageFail(mapOpenError(e)))
          return
        }
        const abortWith = (c2: StorageErrorCode): void => {
          code ??= c2
          try {
            tx.abort()
          } catch {
            settle(storageFail(code))
          }
        }
        const ctl: TxControl = {
          abort: abortWith,
          on(req, onOk) {
            req.onsuccess = () => {
              if (!onOk) return
              try {
                onOk(req)
              } catch (e) {
                abortWith(mapTxError(e))
              }
            }
            req.onerror = () => abortWith(mapTxError(req.error))
          },
        }
        let result: () => T
        try {
          result = body(tx, ctl)
        } catch (e) {
          abortWith(mapTxError(e))
          return
        }
        tx.oncomplete = () => {
          try {
            settle(storageOk(result()))
          } catch {
            settle(storageFail('UNKNOWN'))
          }
        }
        tx.onabort = () => settle(storageFail(code ?? (tx.error ? mapTxError(tx.error) : 'TX_ABORTED')))
      })
    } catch {
      return storageFail('UNKNOWN')
    }
  }

  const BOTH = [STORE_TRACKS, STORE_META]

  return {
    replaceAll(tracks, meta) {
      return withTx<void>(BOTH, 'readwrite', (tx, ctl) => {
        const ts = tx.objectStore(STORE_TRACKS)
        const ms = tx.objectStore(STORE_META)
        ctl.on(ts.clear())
        for (const t of tracks) ctl.on(ts.put(t))
        ctl.on(ms.put(meta, META_KEY))
        return () => undefined
      })
    },

    readAll() {
      return withTx(BOTH, 'readonly', (tx, ctl) => {
        let tracks: CrateTrack[] = []
        let meta: LibraryMeta | null = null
        ctl.on(tx.objectStore(STORE_TRACKS).getAll(), (r) => {
          tracks = r.result as CrateTrack[]
        })
        ctl.on(tx.objectStore(STORE_META).get(META_KEY), (r) => {
          meta = (r.result as LibraryMeta | undefined) ?? null
        })
        return () => ({ tracks, meta })
      })
    },

    readMeta() {
      return withTx([STORE_META], 'readonly', (tx, ctl) => {
        let meta: LibraryMeta | null = null
        ctl.on(tx.objectStore(STORE_META).get(META_KEY), (r) => {
          meta = (r.result as LibraryMeta | undefined) ?? null
        })
        return () => meta
      })
    },

    patchTrack(id, apply, updatedAt) {
      return withTx<CrateTrack>(BOTH, 'readwrite', (tx, ctl) => {
        const ts = tx.objectStore(STORE_TRACKS)
        const ms = tx.objectStore(STORE_META)
        let updated: CrateTrack | null = null
        ctl.on(ts.get(id), (r) => {
          const current = r.result as CrateTrack | undefined
          if (!current) {
            ctl.abort('NOT_FOUND')
            return
          }
          updated = apply(current)
          ctl.on(ts.put(updated))
          ctl.on(ms.get(META_KEY), (mr) => {
            const m = mr.result as LibraryMeta | undefined
            if (m) ctl.on(ms.put({ ...m, updatedAt }, META_KEY))
          })
        })
        return () => {
          if (updated === null) throw new Error('no-update')
          return updated
        }
      })
    },

    clearAll() {
      return withTx<void>(BOTH, 'readwrite', (tx, ctl) => {
        ctl.on(tx.objectStore(STORE_TRACKS).clear())
        ctl.on(tx.objectStore(STORE_META).clear())
        return () => undefined
      })
    },

    close() {
      const c = conn
      conn = null
      if (!c) return
      void c.then((r) => {
        if (r.ok) {
          try {
            r.value.close()
          } catch {
            // ignorar
          }
        }
      })
    },
  }
}
