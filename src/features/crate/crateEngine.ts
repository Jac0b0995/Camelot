// Motor puro de la Mesa Crate (F3-03 · Ola 1). Sin DOM, red ni IndexedDB (INV-1, INV-3).
// La compatibilidad armónica se deriva de `getMovesForKey` (una sola fuente de teoría).
import { KEYS_24 } from '../../data/keys24'
import { getMovesForKey } from '../../data/moves'
import type { KeyId } from '../../types'
import type { CrateTrack } from '../library/libraryTypes'

// ---------- Armonía ----------

export type RelationKind = 'exact' | 'safe' | 'medium'
export type RelationRank = 0 | 1 | 2
export interface Relation {
  kind: RelationKind
  rank: RelationRank
}

/** Rango de las pistas sin relación con el ancla / sin clave (van al final al ordenar). */
export const RANK_UNRELATED = 3
export const RANK_NO_KEY = 4

export const KEY_ORDER: readonly KeyId[] = KEYS_24.map((k) => k.id)

/**
 * Relación de cada clave con el ancla: 0 `exact` (siempre el propio ancla, aunque
 * `getMovesForKey` incluya o no el auto-movimiento), 1 `safe`, 2 `medium`. `high` queda fuera.
 */
export function relationMap(anchor: KeyId): Map<KeyId, Relation> {
  const map = new Map<KeyId, Relation>()
  map.set(anchor, { kind: 'exact', rank: 0 })
  for (const m of getMovesForKey(anchor)) {
    if (m.riskLevel === 'high') continue
    const rank: RelationRank = m.riskLevel === 'safe' ? 1 : 2
    const cur = map.get(m.toKey)
    if (!cur || rank < cur.rank) map.set(m.toKey, { kind: rank === 1 ? 'safe' : 'medium', rank })
  }
  return map
}

export type HarmonicLevel = 'all' | 'exact' | 'compatible' | 'extended'

/** Claves admitidas: `exact` = ancla; `compatible` = + safe; `extended` = + medium. */
export function compatibleKeys(anchor: KeyId, level: Exclude<HarmonicLevel, 'all'>): Set<KeyId> {
  const maxRank = level === 'exact' ? 0 : level === 'compatible' ? 1 : 2
  const out = new Set<KeyId>()
  for (const [k, r] of relationMap(anchor)) if (r.rank <= maxRank) out.add(k)
  return out
}

// ---------- BPM ----------

export const BPM_PCT_DEFAULT = 6
const EPS = 1e-9

const validBpm = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0

/** Diferencia absoluta en % respecto a `refBpm`. `null` si algún BPM es null, no finito o ≤ 0. */
export function bpmDiffPct(trackBpm: number | null, refBpm: number | null): number | null {
  if (!validBpm(trackBpm) || !validBpm(refBpm)) return null
  return (Math.abs(trackBpm - refBpm) / refBpm) * 100
}

/** `true` solo si ambos BPM son válidos y la diferencia ≤ `pct` (con tolerancia de coma flotante). */
export function isWithinBpmPct(
  trackBpm: number | null,
  refBpm: number | null,
  pct: number = BPM_PCT_DEFAULT,
): boolean {
  const d = bpmDiffPct(trackBpm, refBpm)
  if (d === null || !Number.isFinite(pct) || pct < 0) return false
  return d <= pct + EPS
}

// ---------- Texto e índice ----------

/** Minúsculas, sin tildes ni marcas combinantes, espacios colapsados. */
export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export interface IndexedTrack {
  track: CrateTrack
  /** Título + artista + rol normalizados. */
  search: string
}

/** Calcula el texto de búsqueda una sola vez por librería. */
export function indexTracks(tracks: readonly CrateTrack[]): IndexedTrack[] {
  return tracks.map((track) => ({
    track,
    search: normalizeText(`${track.title} ${track.artist} ${track.role ?? ''}`),
  }))
}

// ---------- Filtrado ----------

export type PlaylistFilter = { kind: 'all' } | { kind: 'none' } | { kind: 'name'; name: string }

export type BpmFilter =
  | { mode: 'off' }
  /** Si `refBpm` es null/≤0 el modo no descarta ninguna pista. */
  | { mode: 'pct'; refBpm: number | null; pct?: number }
  | { mode: 'range'; min: number | null; max: number | null }

export interface CrateFilter {
  anchor: KeyId | null
  harmonic: HarmonicLevel
  bpm: BpmFilter
  playlist: PlaylistFilter
  query: string
  /** Claves admitidas adicionales (p. ej. destinos de una Intención). Se combina con `harmonic` (AND). Vacío = nada coincide. */
  keys?: ReadonlySet<KeyId>
}

export const DEFAULT_FILTER: CrateFilter = {
  anchor: null,
  harmonic: 'all',
  bpm: { mode: 'off' },
  playlist: { kind: 'all' },
  query: '',
}

function matchesBpm(bpm: number | null, f: BpmFilter): boolean {
  if (f.mode === 'off') return true
  if (f.mode === 'pct') {
    if (!validBpm(f.refBpm)) return true
    return isWithinBpmPct(bpm, f.refBpm, f.pct ?? BPM_PCT_DEFAULT)
  }
  const lo = validBpm(f.min) ? f.min : null
  const hi = validBpm(f.max) ? f.max : null
  if (lo === null && hi === null) return true
  if (!validBpm(bpm)) return false
  const [a, b] = lo !== null && hi !== null && lo > hi ? [hi, lo] : [lo, hi]
  return (a === null || bpm >= a) && (b === null || bpm <= b)
}

function matchesPlaylist(t: CrateTrack, f: PlaylistFilter): boolean {
  if (f.kind === 'all') return true
  if (f.kind === 'none') return t.playlist.length === 0
  return t.playlist.includes(f.name)
}

/** Filtra conservando el orden de entrada. Sin ancla, el filtro armónico no se aplica. */
export function filterTracks(index: readonly IndexedTrack[], f: CrateFilter): CrateTrack[] {
  const keys = f.anchor !== null && f.harmonic !== 'all' ? compatibleKeys(f.anchor, f.harmonic) : null
  const tokens = normalizeText(f.query).split(' ').filter(Boolean)
  const out: CrateTrack[] = []
  for (const { track, search } of index) {
    if (keys && (track.camelotId === null || !keys.has(track.camelotId))) continue
    if (f.keys && (track.camelotId === null || !f.keys.has(track.camelotId))) continue
    if (!matchesBpm(track.bpm, f.bpm)) continue
    if (!matchesPlaylist(track, f.playlist)) continue
    if (tokens.length > 0 && !tokens.every((tk) => search.includes(tk))) continue
    out.push(track)
  }
  return out
}

// ---------- Orden ----------

export type SortBy = 'harmonic' | 'bpm' | 'title' | 'artist'

export interface SortOptions {
  by: SortBy
  anchor: KeyId | null
  refBpm: number | null
}

const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
/** BPM ascendente con nulos al final. */
const cmpBpm = (a: number | null, b: number | null): number => {
  if (a === null && b === null) return 0
  if (a === null) return 1
  if (b === null) return -1
  return a - b
}

interface SortRow {
  t: CrateTrack
  title: string
  artist: string
  rank: number
  delta: number
}

/** Orden determinista y estable: el último desempate siempre es `track.id`. No muta la entrada. */
export function sortTracks(tracks: readonly CrateTrack[], opts: SortOptions): CrateTrack[] {
  const rel = opts.anchor !== null ? relationMap(opts.anchor) : null
  const rows: SortRow[] = tracks.map((t) => {
    const rank =
      t.camelotId === null ? RANK_NO_KEY : (rel?.get(t.camelotId)?.rank ?? RANK_UNRELATED)
    const d = bpmDiffPct(t.bpm, opts.refBpm)
    return {
      t,
      title: normalizeText(t.title),
      artist: normalizeText(t.artist),
      rank,
      delta: d === null ? Number.POSITIVE_INFINITY : d,
    }
  })
  const tail = (a: SortRow, b: SortRow): number =>
    cmpStr(a.title, b.title) || cmpStr(a.artist, b.artist) || cmpStr(a.t.id, b.t.id)
  const cmp: Record<SortBy, (a: SortRow, b: SortRow) => number> = {
    harmonic: (a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank
      // Infinity - Infinity = NaN: se compara de forma explícita.
      if (a.delta !== b.delta) return a.delta < b.delta ? -1 : 1
      return tail(a, b)
    },
    bpm: (a, b) => cmpBpm(a.t.bpm, b.t.bpm) || tail(a, b),
    title: (a, b) => tail(a, b),
    artist: (a, b) =>
      cmpStr(a.artist, b.artist) || cmpStr(a.title, b.title) || cmpStr(a.t.id, b.t.id),
  }
  return rows.sort(cmp[opts.by]).map((r) => r.t)
}

/** Relación de una pista con el ancla (para badges); `null` si no hay relación o clave. */
export function relationOfTrack(
  track: CrateTrack,
  rel: ReadonlyMap<KeyId, Relation> | null,
): RelationKind | null {
  if (!rel || track.camelotId === null) return null
  return rel.get(track.camelotId)?.kind ?? null
}

// ---------- Carga progresiva ----------

export interface Page<T> {
  items: T[]
  total: number
  shown: number
  remaining: number
  hasMore: boolean
}

/** Primeras `limit` filas (limit saneado: entero ≥ 0). */
export function paginate<T>(list: readonly T[], limit: number): Page<T> {
  const n = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0
  const items = list.slice(0, n)
  return {
    items,
    total: list.length,
    shown: items.length,
    remaining: list.length - items.length,
    hasMore: list.length > items.length,
  }
}

/** Siguiente límite al pulsar "Mostrar más". */
export function nextLimit(current: number, step: number): number {
  const c = Number.isFinite(current) ? Math.max(0, Math.floor(current)) : 0
  const s = Number.isFinite(step) ? Math.max(1, Math.floor(step)) : 1
  return c + s
}

// ---------- Playlists ----------

export interface PlaylistInfo {
  name: string
  count: number
}

/** Playlists distintas con su número de pistas, ordenadas por nombre; más el conteo sin playlist. */
export function listPlaylists(tracks: readonly CrateTrack[]): { playlists: PlaylistInfo[]; none: number } {
  const counts = new Map<string, number>()
  let none = 0
  for (const t of tracks) {
    if (t.playlist.length === 0) none++
    for (const p of new Set(t.playlist)) counts.set(p, (counts.get(p) ?? 0) + 1)
  }
  const playlists = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => cmpStr(a.name, b.name))
  return { playlists, none }
}

// ---------- Radiografía tonal ----------

/** Una clave está saturada si concentra ≥ 15 % de las pistas con clave (uniforme ≈ 4,2 %). */
export const SATURATION_SHARE = 0.15
/** Muestra mínima de pistas con clave para marcar saturación (evita falsos positivos). */
export const SATURATION_MIN_KEYED = 20
export const TOP_KEYS = 3

export interface KeyShare {
  key: KeyId
  count: number
  /** Fracción 0–1 sobre las pistas con clave. */
  share: number
}

export interface LibraryStats {
  total: number
  byKey: Record<KeyId, number>
  keyed: number
  missingKey: number
  missingBpm: number
  bpmMin: number | null
  bpmMax: number | null
  /** Hasta 3 claves con más pistas (count > 0), por conteo desc y luego orden de la rueda. */
  topKeys: KeyShare[]
  /** Claves saturadas en el orden de la rueda; vacío si la muestra es insuficiente. */
  saturatedKeys: KeyId[]
  saturated: boolean
}

export function computeLibraryStats(tracks: readonly CrateTrack[]): LibraryStats {
  const byKey = Object.fromEntries(KEY_ORDER.map((k) => [k, 0])) as Record<KeyId, number>
  let keyed = 0
  let missingBpm = 0
  let bpmMin: number | null = null
  let bpmMax: number | null = null
  for (const t of tracks) {
    if (t.camelotId !== null) {
      byKey[t.camelotId]++
      keyed++
    }
    if (validBpm(t.bpm)) {
      bpmMin = bpmMin === null ? t.bpm : Math.min(bpmMin, t.bpm)
      bpmMax = bpmMax === null ? t.bpm : Math.max(bpmMax, t.bpm)
    } else {
      missingBpm++
    }
  }
  const shares: KeyShare[] = KEY_ORDER.filter((k) => byKey[k] > 0).map((key) => ({
    key,
    count: byKey[key],
    share: keyed > 0 ? byKey[key] / keyed : 0,
  }))
  // `sort` es estable: a igual conteo se conserva el orden de la rueda.
  const topKeys = [...shares].sort((a, b) => b.count - a.count).slice(0, TOP_KEYS)
  const saturatedKeys =
    keyed >= SATURATION_MIN_KEYED
      ? shares.filter((s) => s.share >= SATURATION_SHARE - EPS).map((s) => s.key)
      : []
  return {
    total: tracks.length,
    byKey,
    keyed,
    missingKey: tracks.length - keyed,
    missingBpm,
    bpmMin,
    bpmMax,
    topKeys,
    saturatedKeys,
    saturated: saturatedKeys.length > 0,
  }
}
