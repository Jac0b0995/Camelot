// Máquina de estados pura de la Mesa Crate (F3-03 · Ola 1). Sin React, DOM ni red (INV-1, INV-3).
// Degradación INV-3: si IndexedDB falla, las pistas importadas se conservan en memoria de sesión.
import type { LibraryMeta, StorageErrorCode } from '../library/libraryDb'
import type { CrateTrack } from '../library/libraryTypes'
import type { ErrCode, NoticeCode, WarningSummary } from './crateMessages'

export type NoticeLevel = 'info' | 'warn' | 'error'

/** Aviso para la UI: solo código + nivel (la UI lo traduce con `messageKey`). */
export interface CrateNotice {
  level: NoticeLevel
  code: NoticeCode | ErrCode
}

export interface CrateState {
  status: 'loading' | 'ready'
  tracks: CrateTrack[]
  meta: LibraryMeta | null
  /** `idb`: lo mostrado está guardado; `memory`: solo vive en esta sesión. */
  persistence: 'idb' | 'memory'
  /** Motivo por el que se degradó a memoria (para el aviso persistente). */
  persistError: StorageErrorCode | null
  notice: CrateNotice | null
  /** Resumen del último import (códigos y conteos, sin texto del archivo). */
  warnings: WarningSummary[]
  /** Operación de librería en curso (carga/import/vaciar). */
  busy: boolean
  /** Id de la última operación iniciada; las respuestas con otro id se ignoran. */
  reqId: number
}

export const initialCrateState: CrateState = {
  status: 'loading',
  tracks: [],
  meta: null,
  persistence: 'idb',
  persistError: null,
  notice: null,
  warnings: [],
  busy: false,
  reqId: 0,
}

export type CrateAction =
  | { type: 'op/begin'; reqId: number }
  | { type: 'load/done'; reqId: number; tracks: CrateTrack[]; meta: LibraryMeta | null }
  | { type: 'load/failed'; reqId: number; error: StorageErrorCode }
  | {
      type: 'import/done'
      reqId: number
      tracks: CrateTrack[]
      meta: LibraryMeta
      source: 'import' | 'snapshot'
      /** `null` si se guardó; si no, la pista queda solo en memoria. */
      saveError: StorageErrorCode | null
      warnings: WarningSummary[]
    }
  | { type: 'import/failed'; reqId: number; error: ErrCode; warnings: WarningSummary[] }
  | { type: 'clear/done'; reqId: number; error: StorageErrorCode | null }
  | { type: 'edit/applied'; track: CrateTrack; updatedAt: number }
  | { type: 'edit/failed'; error: ErrCode }
  | { type: 'notice/set'; notice: CrateNotice }
  | { type: 'notice/dismiss' }

export function crateReducer(state: CrateState, a: CrateAction): CrateState {
  switch (a.type) {
    case 'op/begin':
      return { ...state, busy: true, reqId: a.reqId }

    case 'notice/set':
      return { ...state, notice: a.notice }
    case 'notice/dismiss':
      return state.notice === null ? state : { ...state, notice: null }

    case 'edit/applied': {
      const i = state.tracks.findIndex((t) => t.id === a.track.id)
      if (i < 0) return state
      const tracks = state.tracks.slice()
      tracks[i] = a.track
      const meta =
        state.meta && state.persistence === 'idb' ? { ...state.meta, updatedAt: a.updatedAt } : state.meta
      return { ...state, tracks, meta, notice: null }
    }
    case 'edit/failed':
      return { ...state, notice: { level: 'error', code: a.error } }

    default:
      break
  }

  // Respuestas de operaciones de librería: se ignoran si ya hay otra más reciente.
  if (a.reqId !== state.reqId) return state

  switch (a.type) {
    case 'load/done':
      return {
        ...state,
        status: 'ready',
        busy: false,
        tracks: a.tracks,
        meta: a.meta,
        persistence: 'idb',
        persistError: null,
      }
    case 'load/failed':
      // Sin acceso a IndexedDB la app sigue usable: librería vacía y trabajo en memoria.
      return {
        ...state,
        status: 'ready',
        busy: false,
        tracks: [],
        meta: null,
        persistence: 'memory',
        persistError: a.error,
        notice: { level: 'error', code: a.error },
      }
    case 'import/done':
      return {
        ...state,
        status: 'ready',
        busy: false,
        tracks: a.tracks,
        meta: a.meta,
        persistence: a.saveError === null ? 'idb' : 'memory',
        persistError: a.saveError,
        warnings: a.warnings,
        notice:
          a.saveError === null
            ? { level: 'info', code: a.source === 'snapshot' ? 'SNAPSHOT_IMPORTED' : 'IMPORTED' }
            : { level: 'warn', code: 'MEMORY_ONLY' },
      }
    case 'import/failed':
      // El estado previo (pistas, meta) no se toca.
      return { ...state, busy: false, notice: { level: 'error', code: a.error }, warnings: a.warnings }
    case 'clear/done':
      if (a.error !== null && state.persistence === 'idb') {
        // No se pudo borrar lo guardado: se conserva todo para no mentir sobre lo que hay en disco.
        return { ...state, busy: false, notice: { level: 'error', code: a.error } }
      }
      return {
        ...state,
        busy: false,
        tracks: [],
        meta: null,
        warnings: [],
        persistence: a.error === null ? 'idb' : state.persistence,
        persistError: a.error === null ? null : state.persistError,
        notice: { level: 'info', code: 'CLEARED' },
      }
  }
}

/**
 * Valor para `<IosInstallBanner lastImportMs>`: `meta.updatedAt` (ms) solo si hay datos guardados.
 * `null` = no hay librería durable (vacía o solo en memoria).
 */
export function selectLastImportMs(state: CrateState): number | null {
  return state.persistence === 'idb' && state.meta ? state.meta.updatedAt : null
}
