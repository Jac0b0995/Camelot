// Modelo de vista puro de la radiografía tonal (F3-03 · Ola 4). Sin React, DOM ni red.
import type { KeyId } from '../../types'
import type { LibraryStats } from './crateEngine'

export interface StatsKeyRow {
  key: KeyId
  count: number
  /** Porcentaje entero 0–100 sobre las pistas con clave. */
  pct: number
  saturated: boolean
}

export interface StatsView {
  total: number
  missingKey: number
  missingBpm: number
  /** `"92–128"` o `null` si no hay BPM válido. */
  bpmRange: string | null
  rows: StatsKeyRow[]
  saturatedKeys: KeyId[]
  saturated: boolean
}

/** Fracción 0–1 → porcentaje entero acotado a 0–100. */
export function formatShare(share: number): number {
  if (!Number.isFinite(share)) return 0
  return Math.min(100, Math.max(0, Math.round(share * 100)))
}

export function bpmRangeText(min: number | null, max: number | null): string | null {
  if (min === null || max === null) return null
  const a = Math.round(min)
  const b = Math.round(max)
  return a === b ? `${a}` : `${a}–${b}`
}

export function toStatsView(s: LibraryStats): StatsView {
  const sat = new Set<KeyId>(s.saturatedKeys)
  return {
    total: s.total,
    missingKey: s.missingKey,
    missingBpm: s.missingBpm,
    bpmRange: bpmRangeText(s.bpmMin, s.bpmMax),
    rows: s.topKeys.map((k) => ({ key: k.key, count: k.count, pct: formatShare(k.share), saturated: sat.has(k.key) })),
    saturatedKeys: s.saturatedKeys,
    saturated: s.saturated,
  }
}
