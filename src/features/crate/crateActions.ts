// Pipelines asíncronos de la Mesa Crate (F3-03 · Ola 1). Reciben TEXTO (nunca `File`) y devuelven
// la acción lista para `dispatch`: la lectura de archivos y la descarga viven en la capa React.
// Sin red ni DOM (INV-1, INV-3). Ninguna función lanza.
import { normalizeKey } from '../library/keyNormalizer'
import type { LibraryMeta } from '../library/libraryDb'
import { buildSnapshot, parseLibrary, parseSnapshot } from '../library/libraryParser'
import type { LibraryRepo, TrackPatch } from '../library/libraryRepo'
import type { CrateTrack, LibraryFormat } from '../library/libraryTypes'
import { sanitizeText } from '../library/sanitize'
import { summarizeWarnings, type ErrCode, type WarningSummary } from './crateMessages'
import type { CrateAction, CrateState } from './crateReducer'

export interface CrateDeps {
  repo: LibraryRepo
  /** Reloj inyectable (ms). */
  now: () => number
}

/** Mismo tope que `libraryRepo.ts` y `snapshot.ts` (`MAX_ROLE`). */
export const ROLE_MAX = 40

const FORMATS: readonly LibraryFormat[] = ['rekordbox', 'traktor', 'virtualdj', 'csv']

// ---------- Carga ----------

export async function loadInitialAction(deps: CrateDeps, reqId: number): Promise<CrateAction> {
  const r = await deps.repo.loadLibrary()
  return r.ok
    ? { type: 'load/done', reqId, tracks: r.value.tracks, meta: r.value.meta }
    : { type: 'load/failed', reqId, error: r.error }
}

// ---------- Importación ----------

async function persist(
  deps: CrateDeps,
  reqId: number,
  tracks: CrateTrack[],
  format: LibraryFormat,
  source: 'import' | 'snapshot',
  warnings: WarningSummary[],
): Promise<CrateAction> {
  // D6: `updatedAt` es el momento (ms) en que se guarda, nunca el `ts` del archivo.
  const updatedAt = deps.now()
  const saved = await deps.repo.saveLibrary(tracks, { format, source, updatedAt })
  const meta: LibraryMeta = saved.ok
    ? saved.value
    : { format, count: tracks.length, updatedAt, source, schema: 1 }
  // Si no se pudo guardar, las pistas igualmente quedan en memoria de sesión.
  return {
    type: 'import/done',
    reqId,
    tracks,
    meta,
    source,
    saveError: saved.ok ? null : saved.error,
    warnings,
  }
}

/** Importa texto XML/NML/CSV de un software DJ. Reemplaza toda la librería (D5: la confirmación es de la UI). */
export async function importLibraryAction(deps: CrateDeps, reqId: number, text: string): Promise<CrateAction> {
  try {
    const r = parseLibrary(text)
    const warnings = summarizeWarnings(r.warnings)
    if (!r.ok) return { type: 'import/failed', reqId, error: r.error, warnings }
    return await persist(deps, reqId, r.tracks, r.format, 'import', warnings)
  } catch {
    return { type: 'import/failed', reqId, error: 'UNKNOWN', warnings: [] }
  }
}

/** Importa texto `.camelot.json`. */
export async function importSnapshotAction(deps: CrateDeps, reqId: number, text: string): Promise<CrateAction> {
  try {
    const r = parseSnapshot(text)
    const warnings = summarizeWarnings(r.warnings)
    if (!r.ok) return { type: 'import/failed', reqId, error: r.error, warnings }
    return await persist(deps, reqId, r.tracks, r.format, 'snapshot', warnings)
  } catch {
    return { type: 'import/failed', reqId, error: 'UNKNOWN', warnings: [] }
  }
}

// ---------- Exportación ----------

export type ExportOutcome =
  | { ok: true; text: string; bytes: number; warnings: WarningSummary[] }
  | { ok: false; error: ErrCode }

/** Formato de origen: el de `meta`, o el prefijo de los ids (`rekordbox:…`), o `csv`. */
export function inferFormat(state: Pick<CrateState, 'meta' | 'tracks'>): LibraryFormat {
  if (state.meta) return state.meta.format
  const prefix = state.tracks[0]?.id.split(':', 1)[0]
  return FORMATS.find((f) => f === prefix) ?? 'csv'
}

/** Serializa las pistas actuales a `.camelot.json`. La descarga real la hace la capa React. */
export function exportSnapshotText(
  tracks: readonly CrateTrack[],
  format: LibraryFormat,
  nowMs: number,
): ExportOutcome {
  if (tracks.length === 0) return { ok: false, error: 'NO_TRACKS' }
  try {
    const r = buildSnapshot(tracks, { format, nowMs })
    if (!r.ok) return { ok: false, error: r.error }
    return { ok: true, text: r.text, bytes: r.bytes, warnings: summarizeWarnings(r.warnings) }
  } catch {
    return { ok: false, error: 'UNKNOWN' }
  }
}

/** Aviso tras intentar exportar y descargar. */
export function exportNoticeAction(outcome: ExportOutcome, downloaded: boolean): CrateAction {
  if (!outcome.ok) return { type: 'notice/set', notice: { level: 'error', code: outcome.error } }
  return {
    type: 'notice/set',
    notice: downloaded ? { level: 'info', code: 'EXPORTED' } : { level: 'error', code: 'DOWNLOAD_FAILED' },
  }
}

// ---------- Edición local (Estudio) ----------

/** Aplica y valida un parche con las mismas reglas que `libraryRepo.updateTrackLocal`. `null` si es inválido. */
export function applyPatchLocal(track: CrateTrack, patch: TrackPatch): CrateTrack | null {
  let next = track
  if (patch.camelotId !== undefined) {
    if (patch.camelotId === null) {
      next = { ...next, camelotId: null }
    } else {
      const k = typeof patch.camelotId === 'string' ? normalizeKey(patch.camelotId) : null
      if (k === null) return null
      next = { ...next, camelotId: k }
    }
  }
  if (patch.role !== undefined) {
    if (patch.role === null) {
      next = { ...next, role: null }
    } else {
      if (typeof patch.role !== 'string') return null
      const s = sanitizeText(patch.role, ROLE_MAX, true).value
      next = { ...next, role: s === '' ? null : s }
    }
  }
  return next
}

/**
 * Edita `camelotId`/`role`. En modo `idb` persiste con `updateTrackLocal`; en modo `memory`
 * solo cambia el estado de sesión (no hay nada guardado que actualizar).
 */
export async function editTrackAction(
  deps: CrateDeps,
  track: CrateTrack,
  patch: TrackPatch,
  persistence: CrateState['persistence'],
): Promise<CrateAction> {
  try {
    const local = applyPatchLocal(track, patch)
    if (local === null) return { type: 'edit/failed', error: 'INVALID_INPUT' }
    const updatedAt = deps.now()
    if (persistence === 'memory') return { type: 'edit/applied', track: local, updatedAt }
    const r = await deps.repo.updateTrackLocal(track.id, patch, updatedAt)
    return r.ok ? { type: 'edit/applied', track: r.value, updatedAt } : { type: 'edit/failed', error: r.error }
  } catch {
    return { type: 'edit/failed', error: 'UNKNOWN' }
  }
}

// ---------- Vaciar ----------

/** Borra lo guardado. La confirmación del usuario es responsabilidad de la UI (Estudio). */
export async function clearAction(deps: CrateDeps, reqId: number): Promise<CrateAction> {
  const r = await deps.repo.clearLibrary()
  return { type: 'clear/done', reqId, error: r.ok ? null : r.error }
}
