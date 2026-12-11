// Rupturas Seguras de la Mesa Crate (F3-04 · Ola 1). Dominio puro: sin DOM, red ni textos de UI
// (INV-1, INV-3). Una ruptura es un movimiento `riskLevel === 'high'` desde el ancla (excluido del Crate
// normal); la UI le añade la técnica EQ, la guardia de graves y el aviso BPM ±6 % con sus claves i18n.
import { getMovesForKey, type MoveId, type RiskLevel } from '../../data/moves'
import type { KeyId } from '../../types'
import { KEY_ORDER, type LibraryStats } from './crateEngine'

/** Con menos coincidencias que esto se sugiere una ruptura. */
export const BREAK_MIN_MATCHES = 3

export interface SafeBreak {
  moveId: MoveId
  toKey: KeyId
  sharedNotes: number
  riskLevel: RiskLevel
  /** Pistas de la colección en `toKey`; `null` si no se pasaron estadísticas. */
  trackCount: number | null
}

const keyPos = (k: KeyId): number => KEY_ORDER.indexOf(k)

/**
 * Rupturas desde `anchor`. Con `stats`, primero las claves con pistas (más pistas primero); luego
 * `sharedNotes` descendente y orden de la rueda como desempate determinista.
 */
export function safeBreaks(anchor: KeyId, stats?: LibraryStats | null): SafeBreak[] {
  const out: SafeBreak[] = getMovesForKey(anchor)
    .filter((m) => m.riskLevel === 'high' && m.toKey !== anchor)
    .map((m) => ({
      moveId: m.move.id,
      toKey: m.toKey,
      sharedNotes: m.sharedNotes,
      riskLevel: m.riskLevel,
      trackCount: stats ? (stats.byKey[m.toKey] ?? 0) : null,
    }))
  return out.sort((a, b) => {
    const ha = (a.trackCount ?? 0) > 0 ? 0 : 1
    const hb = (b.trackCount ?? 0) > 0 ? 0 : 1
    if (ha !== hb) return ha - hb
    if (a.trackCount !== b.trackCount) return (b.trackCount ?? 0) - (a.trackCount ?? 0)
    if (a.sharedNotes !== b.sharedNotes) return b.sharedNotes - a.sharedNotes
    return keyPos(a.toKey) - keyPos(b.toKey)
  })
}

export type BreakReason = 'none' | 'few' | 'saturated'

export interface BreakSuggestion {
  suggest: boolean
  reason: BreakReason | null
}

/** Prioridad: `none` (0 coincidencias) > `few` (< `BREAK_MIN_MATCHES`) > `saturated` (ancla saturada). */
export function shouldSuggestBreak(input: {
  matchCount: number
  anchor: KeyId
  stats?: LibraryStats | null
}): BreakSuggestion {
  const n = Number.isFinite(input.matchCount) ? Math.max(0, Math.floor(input.matchCount)) : 0
  let reason: BreakReason | null = null
  if (n === 0) reason = 'none'
  else if (n < BREAK_MIN_MATCHES) reason = 'few'
  else if (input.stats?.saturatedKeys.includes(input.anchor)) reason = 'saturated'
  return { suggest: reason !== null, reason }
}
