// Hook fino de la Mesa Crate (F3-03 · Ola 2): une reducer + acciones puras + helpers de archivo locales.
// Sin red (INV-1); si IndexedDB falla, las pistas se conservan en memoria de sesión (INV-3).
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { getDefaultLibraryRepo, type TrackPatch } from '../library/libraryRepo'
import type { CrateTrack } from '../library/libraryTypes'
import {
  buildSnapshotFilename,
  downloadSnapshot,
  readLocalFileText,
  readSnapshotFileText,
} from '../../services/libraryFile'
import {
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
import { crateReducer, initialCrateState, selectLastImportMs } from './crateReducer'

type ImportKind = 'library' | 'snapshot'

export type CratePending =
  | { kind: 'replace'; file: File; source: ImportKind }
  | { kind: 'clear' }
  | null

export function useCrate(onLibraryChange?: (lastImportMs: number | null) => void) {
  const [state, dispatch] = useReducer(crateReducer, initialCrateState)
  const [pending, setPending] = useState<CratePending>(null)
  const stateRef = useRef(state)
  const reqRef = useRef(0)
  const mountedRef = useRef(true)
  const emittedRef = useRef<number | null | undefined>(undefined)
  const cbRef = useRef(onLibraryChange)

  useEffect(() => {
    stateRef.current = state
    cbRef.current = onLibraryChange
  })

  const deps = useMemo<CrateDeps>(() => ({ repo: getDefaultLibraryRepo(), now: () => Date.now() }), [])

  const begin = useCallback((): number => {
    const id = ++reqRef.current
    dispatch({ type: 'op/begin', reqId: id })
    return id
  }, [])

  // Carga inicial (el reducer descarta respuestas de operaciones más antiguas).
  useEffect(() => {
    mountedRef.current = true
    const id = begin()
    void loadInitialAction(deps, id).then((a) => {
      if (mountedRef.current) dispatch(a)
    })
    return () => {
      mountedRef.current = false
    }
  }, [deps, begin])

  // Notifica `lastImportMs` solo cuando cambia (sin bucles).
  const lastImportMs = selectLastImportMs(state)
  useEffect(() => {
    if (state.status !== 'ready') return
    if (emittedRef.current === lastImportMs) return
    emittedRef.current = lastImportMs
    cbRef.current?.(lastImportMs)
  }, [state.status, lastImportMs])

  const runImport = useCallback(
    async (file: File, source: ImportKind) => {
      const id = begin()
      const read = source === 'snapshot' ? await readSnapshotFileText(file) : await readLocalFileText(file)
      if (!mountedRef.current) return
      if (!read.ok) {
        dispatch({ type: 'import/failed', reqId: id, error: read.error, warnings: [] })
        return
      }
      const a =
        source === 'snapshot'
          ? await importSnapshotAction(deps, id, read.text)
          : await importLibraryAction(deps, id, read.text)
      if (mountedRef.current) dispatch(a)
    },
    [begin, deps],
  )

  const requestImport = useCallback(
    (file: File | null | undefined, source: ImportKind) => {
      const s = stateRef.current
      if (s.busy || s.status !== 'ready' || !file) return
      if (s.tracks.length > 0) setPending({ kind: 'replace', file, source })
      else void runImport(file, source)
    },
    [runImport],
  )

  const importLibraryFile = useCallback((f: File | null | undefined) => requestImport(f, 'library'), [requestImport])
  const importSnapshotFile = useCallback((f: File | null | undefined) => requestImport(f, 'snapshot'), [requestImport])

  const clearLibrary = useCallback(() => {
    const s = stateRef.current
    if (s.busy || s.status !== 'ready' || s.tracks.length === 0) return
    setPending({ kind: 'clear' })
  }, [])

  const cancelPending = useCallback(() => setPending(null), [])

  const confirmPending = useCallback(() => {
    const p = pending
    if (!p || stateRef.current.busy) return
    setPending(null)
    if (p.kind === 'replace') {
      void runImport(p.file, p.source)
    } else {
      const id = begin()
      void clearAction(deps, id).then((a) => {
        if (mountedRef.current) dispatch(a)
      })
    }
  }, [pending, begin, deps, runImport])

  const exportSnapshot = useCallback(() => {
    const s = stateRef.current
    if (s.busy) return
    const out = exportSnapshotText(s.tracks, inferFormat(s), Date.now())
    const ok = out.ok && downloadSnapshot(out.text, buildSnapshotFilename())
    dispatch(exportNoticeAction(out, ok))
  }, [])

  const dismissNotice = useCallback(() => dispatch({ type: 'notice/dismiss' }), [])

  // Edición local de camelotId / role (Estudio). Devuelve true solo si se aplicó.
  const editTrack = useCallback(
    async (track: CrateTrack, patch: TrackPatch): Promise<boolean> => {
      const a = await editTrackAction(deps, track, patch, stateRef.current.persistence)
      if (mountedRef.current) dispatch(a)
      return a.type === 'edit/applied'
    },
    [deps],
  )

  return {
    state,
    pending,
    importLibraryFile,
    importSnapshotFile,
    exportSnapshot,
    clearLibrary,
    confirmPending,
    cancelPending,
    dismissNotice,
    editTrack,
  }
}
