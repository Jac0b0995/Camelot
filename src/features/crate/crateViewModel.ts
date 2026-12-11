// View-model puro de la Mesa Crate (F3-03 · Ola 1): decide QUÉ se muestra en cada modo, sin React.
// Modo Cabina: regla estricta de 3 datos por pista (Clave · BPM · Título). Sin DOM ni red (INV-1, INV-3).
import type { KeyId } from '../../types'
import type { CrateTrack } from '../library/libraryTypes'
import {
  BPM_PCT_DEFAULT,
  isWithinBpmPct,
  relationOfTrack,
  type CrateFilter,
  type PlaylistFilter,
  type Relation,
  type RelationKind,
} from './crateEngine'

/** Filas por carga progresiva (móvil 375 px / escritorio). */
export const CABINA_PAGE = 30
export const STUDIO_PAGE = 50

export const EMPTY_MARK = '—'

const validBpm = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0

/** `120`, `127.5`; sin BPM válido → `—`. */
export function formatBpm(bpm: number | null): string {
  return validBpm(bpm) ? String(Math.round(bpm * 10) / 10) : EMPTY_MARK
}

/** Exactamente 3 datos. El artista NO está aquí: solo se expone vía `rowArtist` para `aria-label`. */
export interface CabinaRow {
  key: KeyId | null
  bpm: string
  title: string
}

export function toCabinaRow(t: CrateTrack): CabinaRow {
  return { key: t.camelotId, bpm: formatBpm(t.bpm), title: t.title }
}

/** Artista de la pista para el `aria-label` de la fila (nunca visible en Cabina). */
export function rowArtist(t: CrateTrack): string {
  return t.artist
}

export interface StudioRow {
  id: string
  title: string
  artist: string
  bpm: string
  camelotId: KeyId | null
  role: string
  playlists: string[]
  relation: RelationKind | null
}

export function toStudioRow(t: CrateTrack, rel: ReadonlyMap<KeyId, Relation> | null = null): StudioRow {
  return {
    id: t.id,
    title: t.title,
    artist: t.artist,
    bpm: formatBpm(t.bpm),
    camelotId: t.camelotId,
    role: t.role ?? '',
    playlists: t.playlist,
    relation: relationOfTrack(t, rel),
  }
}

// ---------- Ancla y BPM de referencia (D4) ----------

export interface AnchorState {
  anchor: KeyId | null
  refBpm: number | null
}

/**
 * Al tocar una fila: el ancla pasa a su clave y `refBpm` a su BPM, pero cada dato solo se
 * sustituye si la pista lo tiene (una pista sin clave o sin BPM no borra el contexto actual).
 */
export function anchorFromTrack(t: CrateTrack, current: AnchorState): AnchorState {
  return {
    anchor: t.camelotId ?? current.anchor,
    refBpm: validBpm(t.bpm) ? t.bpm : current.refBpm,
  }
}

/** El toggle `BPM ±6 %` solo está activo si hay un BPM de referencia válido. */
export function isBpmToggleActive(refBpm: number | null): boolean {
  return validBpm(refBpm)
}

/** Interpreta el campo numérico opcional de `refBpm` (Estudio): vacío/inválido → `null`. */
export function parseRefBpmInput(raw: string): number | null {
  const s = raw.trim().replace(',', '.')
  if (s === '' || !/^\d{1,3}(\.\d{1,2})?$/.test(s)) return null
  const n = Number(s)
  return validBpm(n) ? n : null
}

// ---------- Filtros por modo ----------

export interface CabinaControls extends AnchorState {
  /** Segmentado `Compatible | Exacto`. */
  compatible: boolean
  /** Toggle `BPM ±6 %`. */
  bpmPct: boolean
  playlist: PlaylistFilter
}

/** Filtro de Cabina: sin búsqueda de texto (D7), solo clave, BPM ±6 % y playlist. */
export function cabinaFilter(c: CabinaControls): CrateFilter {
  return {
    anchor: c.anchor,
    harmonic: c.compatible ? 'compatible' : 'exact',
    bpm:
      c.bpmPct && isBpmToggleActive(c.refBpm)
        ? { mode: 'pct', refBpm: c.refBpm, pct: BPM_PCT_DEFAULT }
        : { mode: 'off' },
    playlist: c.playlist,
    query: '',
  }
}

/** Aviso BPM (REQ-05): `true` si ambos BPM son válidos y la pista queda fuera de ±6 % del `refBpm`. */
export function isBpmOutsideWarnRange(trackBpm: number | null, refBpm: number | null): boolean {
  return validBpm(trackBpm) && validBpm(refBpm) && !isWithinBpmPct(trackBpm, refBpm, BPM_PCT_DEFAULT)
}
