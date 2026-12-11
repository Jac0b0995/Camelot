// Las 6 Intenciones de mezcla de la Mesa Crate (F3-04 · Ola 1). Dominio puro: sin DOM, red ni textos de UI
// (INV-1, INV-3). La teoría sale de `getMovesForKey`; aquí solo se agrupan `MoveId` por intención y se
// devuelven identificadores estructurados (la traducción ES/EN se resuelve en la UI).
import { getMovesForKey, type MoveId, type RiskLevel } from '../../data/moves'
import type { KeyId } from '../../types'
import type { CrateTrack } from '../library/libraryTypes'
import { bpmDiffPct, type CrateFilter } from './crateEngine'

export const INTENT_IDS = ['hold', 'lift', 'ease', 'color', 'boost', 'contrast'] as const
export type IntentId = (typeof INTENT_IDS)[number]

/**
 * Intención → movimientos de `MIX_MOVES`. Todos `safe`/`medium` (verificado en las 24 claves);
 * `riskLevel === 'high'` (`jaws`) queda reservado a las Rupturas Seguras (`crateBreaks.ts`).
 */
export const INTENT_MOVES: Readonly<Record<IntentId, readonly MoveId[]>> = {
  hold: ['same'],
  lift: ['fifth-up', 'diagonal-up'],
  ease: ['fifth-down', 'diagonal-down'],
  color: ['relative'],
  boost: ['energy-boost'],
  contrast: ['parallel', 'pay-attention'],
}

export interface IntentTarget {
  moveId: MoveId
  toKey: KeyId
  sharedNotes: number
  riskLevel: RiskLevel
  /** `true` si el destino es `high`: debe tratarse con la guardia de ruptura. Hoy ninguna intención lo requiere. */
  needsBreakGuard: boolean
}

const RISK_ORDER: Record<RiskLevel, number> = { safe: 0, medium: 1, high: 2 }

/**
 * Destinos de una intención desde `anchor`: sin `toKey` repetidos (gana el de menor riesgo y, a igual
 * riesgo, el primero del mapeo), ordenados safe → medium → high y luego por el orden de `INTENT_MOVES`.
 */
export function intentTargets(anchor: KeyId, intent: IntentId): IntentTarget[] {
  const ids = INTENT_MOVES[intent]
  const moves = getMovesForKey(anchor)
  const all: { t: IntentTarget; order: number }[] = []
  ids.forEach((id, order) => {
    const m = moves.find((x) => x.move.id === id)
    if (!m) return
    all.push({
      order,
      t: {
        moveId: id,
        toKey: m.toKey,
        sharedNotes: m.sharedNotes,
        riskLevel: m.riskLevel,
        needsBreakGuard: m.riskLevel === 'high',
      },
    })
  })
  all.sort((a, b) => RISK_ORDER[a.t.riskLevel] - RISK_ORDER[b.t.riskLevel] || a.order - b.order)
  const seen = new Set<KeyId>()
  const out: IntentTarget[] = []
  for (const { t } of all) {
    if (seen.has(t.toKey)) continue
    seen.add(t.toKey)
    out.push(t)
  }
  return out
}

/** Claves destino de la intención. */
export function intentKeys(anchor: KeyId, intent: IntentId): Set<KeyId> {
  return new Set(intentTargets(anchor, intent).map((t) => t.toKey))
}

/**
 * Filtro del Crate para una intención: fija el ancla, anula el nivel armónico (la intención lo sustituye)
 * y restringe por claves destino. BPM, playlist y búsqueda de `base` se conservan.
 */
export function intentFilter(base: CrateFilter, anchor: KeyId, intent: IntentId): CrateFilter {
  return { ...base, anchor, harmonic: 'all', keys: intentKeys(anchor, intent) }
}

/**
 * Ordena por prioridad de la intención (índice del destino), luego cercanía de BPM a `refBpm` y `id`.
 * Las pistas sin clave o fuera de destinos van al final. No muta la entrada.
 */
export function rankByIntent(
  tracks: readonly CrateTrack[],
  anchor: KeyId,
  intent: IntentId,
  refBpm: number | null = null,
): CrateTrack[] {
  const pos = new Map<KeyId, number>()
  intentTargets(anchor, intent).forEach((t, i) => pos.set(t.toKey, i))
  const rows = tracks.map((t) => {
    const d = bpmDiffPct(t.bpm, refBpm)
    return {
      t,
      p: t.camelotId === null ? Number.POSITIVE_INFINITY : (pos.get(t.camelotId) ?? Number.POSITIVE_INFINITY),
      d: d === null ? Number.POSITIVE_INFINITY : d,
    }
  })
  rows.sort((a, b) => {
    if (a.p !== b.p) return a.p < b.p ? -1 : 1
    if (a.d !== b.d) return a.d < b.d ? -1 : 1
    return a.t.id < b.t.id ? -1 : a.t.id > b.t.id ? 1 : 0
  })
  return rows.map((r) => r.t)
}
