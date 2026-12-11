// Helpers puros del estado de filtros de la Mesa Crate (F3-03 · Ola 3). Sin DOM ni red (INV-1, INV-3).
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
