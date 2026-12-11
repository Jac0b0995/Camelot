// Helpers puros del estado de filtros de la Mesa Crate (F3-03 · Ola 3; toggle de alcance F3-04). Sin DOM ni red (INV-1, INV-3).
import type { HarmonicLevel, PlaylistFilter, PlaylistInfo, SortBy } from './crateEngine'

const NAME_PREFIX = 'name:'

export type BpmMode = 'off' | 'pct' | 'range'

/** Valor de `<select>` para un filtro de playlist (`name:` evita colisión con una playlist llamada "all"). */
export function encodePlaylist(f: PlaylistFilter): string {
  return f.kind === 'name' ? `${NAME_PREFIX}${f.name}` : f.kind
}

export function decodePlaylist(v: string): PlaylistFilter {
  if (v === 'none') return { kind: 'none' }
  if (v.startsWith(NAME_PREFIX)) return { kind: 'name', name: v.slice(NAME_PREFIX.length) }
  return { kind: 'all' }
}

/** Si la playlist elegida ya no existe en la librería actual, vuelve a `all` (sin filtros fantasma). */
export function effectivePlaylistValue(v: string, playlists: readonly PlaylistInfo[]): string {
  const f = decodePlaylist(v)
  if (f.kind === 'name') return playlists.some((p) => p.name === f.name) ? v : 'all'
  return f.kind
}

// ---------- Toggle Playlist ↔ Colección (F3-04) ----------

/** Alcance de sesión: `current` (valor codificado) y la última playlist con nombre vista. */
export interface ScopeState {
  current: string
  lastNamed: string | null
}

export const DEFAULT_SCOPE: ScopeState = { current: 'all', lastNamed: null }

/** `lastNamed` utilizable: sigue siendo una playlist con nombre que existe en la librería actual. */
function validLast(s: ScopeState, playlists: readonly PlaylistInfo[]): string | null {
  const v = s.lastNamed
  if (v === null || decodePlaylist(v).kind !== 'name') return null
  return effectivePlaylistValue(v, playlists) === v ? v : null
}

/** Hay algo a lo que alternar: estamos en una playlist con nombre, o hay una memorizada que aún existe. */
export function canToggleScope(s: ScopeState, playlists: readonly PlaylistInfo[]): boolean {
  const cur = effectivePlaylistValue(s.current, playlists)
  return decodePlaylist(cur).kind === 'name' || validLast(s, playlists) !== null
}

/**
 * Playlist con nombre → `all` (memoriza la playlist). `all`/`none` → vuelve a la memorizada si aún existe;
 * si no, no cambia (`canToggleScope` es `false`). El `current` obsoleto se normaliza a `all`.
 */
export function toggleScope(s: ScopeState, playlists: readonly PlaylistInfo[]): ScopeState {
  const cur = effectivePlaylistValue(s.current, playlists)
  if (decodePlaylist(cur).kind === 'name') return { current: 'all', lastNamed: cur }
  const last = validLast(s, playlists)
  if (last !== null) return { current: last, lastNamed: last }
  return { current: cur, lastNamed: null }
}

export interface StudioFilterState {
  harmonic: HarmonicLevel
  bpmMode: BpmMode
  refText: string
  bpmMin: string
  bpmMax: string
  playlistVal: string
  query: string
  sortBy: SortBy
}

export const DEFAULT_STUDIO_FILTERS: StudioFilterState = {
  harmonic: 'all',
  bpmMode: 'off',
  refText: '',
  bpmMin: '',
  bpmMax: '',
  playlistVal: 'all',
  query: '',
  sortBy: 'harmonic',
}

export function isStudioFilterDefault(s: StudioFilterState): boolean {
  const d = DEFAULT_STUDIO_FILTERS
  return (
    s.harmonic === d.harmonic &&
    s.bpmMode === d.bpmMode &&
    s.refText.trim() === d.refText &&
    s.bpmMin.trim() === d.bpmMin &&
    s.bpmMax.trim() === d.bpmMax &&
    s.playlistVal === d.playlistVal &&
    s.query.trim() === d.query &&
    s.sortBy === d.sortBy
  )
}
