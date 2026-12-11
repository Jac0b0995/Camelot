// API de dominio de la librería local (F3-02 · Ola 2), desacoplada de IndexedDB mediante `LibraryStorePort`.
// Ningún método lanza: siempre `StorageResult`.
import type { KeyId } from '../../types'
import { normalizeKey } from './keyNormalizer'
import {
  createIdbPort,
  storageFail,
  storageOk,
  type LibraryMeta,
  type LibraryStorePort,
  type StorageResult,
} from './libraryDb'
import { LIBRARY_LIMITS, type CrateTrack, type LibraryFormat } from './libraryTypes'
import { sanitizeText } from './sanitize'

/** Mismo tope que `snapshot.ts` (MAX_ROLE). */
const MAX_ROLE = 40

export interface SaveInfo {
  format: LibraryFormat
  source: 'import' | 'snapshot'
  updatedAt?: number
}

export interface TrackPatch {
  camelotId?: KeyId | null
  role?: string | null
}

export interface LibraryRepo {
  saveLibrary(tracks: readonly CrateTrack[], info: SaveInfo): Promise<StorageResult<LibraryMeta>>
  loadLibrary(): Promise<StorageResult<{ tracks: CrateTrack[]; meta: LibraryMeta | null }>>
  getMeta(): Promise<StorageResult<LibraryMeta | null>>
  updateTrackLocal(id: string, patch: TrackPatch, updatedAt?: number): Promise<StorageResult<CrateTrack>>
  clearLibrary(): Promise<StorageResult<void>>
}

async function guard<T>(fn: () => Promise<StorageResult<T>>): Promise<StorageResult<T>> {
  try {
    return await fn()
  } catch {
    return storageFail('UNKNOWN')
  }
}

export function createLibraryRepo(port: LibraryStorePort = createIdbPort()): LibraryRepo {
  return {
    saveLibrary: (tracks, info) =>
      guard(async () => {
        if (!Array.isArray(tracks) || tracks.length > LIBRARY_LIMITS.maxTracks) {
          return storageFail('INVALID_INPUT')
        }
        const meta: LibraryMeta = {
          format: info.format,
          count: tracks.length,
          updatedAt: info.updatedAt ?? Date.now(),
          source: info.source,
          schema: 1,
        }
        const r = await port.replaceAll(tracks, meta)
        return r.ok ? storageOk(meta) : r
      }),

    loadLibrary: () => guard(() => port.readAll()),

    getMeta: () => guard(() => port.readMeta()),

    updateTrackLocal: (id, patch, updatedAt) =>
      guard(async () => {
        if (typeof id !== 'string' || id === '') return storageFail('INVALID_INPUT')
        const hasKey = patch.camelotId !== undefined
        const hasRole = patch.role !== undefined
        let camelotId: KeyId | null = null
        let role: string | null = null
        if (hasKey && patch.camelotId !== null) {
          const k = typeof patch.camelotId === 'string' ? normalizeKey(patch.camelotId) : null
          if (k === null) return storageFail('INVALID_INPUT')
          camelotId = k
        }
        if (hasRole && patch.role !== null) {
          if (typeof patch.role !== 'string') return storageFail('INVALID_INPUT')
          const s = sanitizeText(patch.role, MAX_ROLE, true).value
          role = s === '' ? null : s
        }
        return port.patchTrack(
          id,
          (t) => ({ ...t, ...(hasKey ? { camelotId } : {}), ...(hasRole ? { role } : {}) }),
          updatedAt ?? Date.now(),
        )
      }),

    clearLibrary: () => guard(() => port.clearAll()),
  }
}

let defaultRepo: LibraryRepo | null = null

/** Repo por defecto sobre IndexedDB real; se crea al primer uso (no abre la BD al importar el módulo). */
export function getDefaultLibraryRepo(): LibraryRepo {
  defaultRepo ??= createLibraryRepo()
  return defaultRepo
}
