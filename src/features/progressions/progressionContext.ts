import { PROGRESSIONS_BY_ID } from '../../data/progressions'
import type { KeyId } from '../../types'
import { analyzeProgressionStep, type StepRelation } from '../theory/harmonyEngine'

export const PROG_CTX_KEY = 'progCtx'

export interface ProgCtx {
  progId: string
  idx: number
}

export interface StepBadge {
  kind: StepRelation
  text: string
}

/** Etiqueta armónica de un paso respecto a la tónica inicial. */
export function stepBadge(rootKey: KeyId, stepKey: KeyId): StepBadge {
  const a = analyzeProgressionStep(rootKey, stepKey)
  if (a.relation === 'borrowed') return { kind: 'borrowed', text: 'Modal' }
  if (a.relation === 'chromatic') return { kind: 'chromatic', text: 'Crom.' }
  return { kind: a.relation, text: `${a.function ?? ''} ${a.roman}`.trim() }
}

export function serializeContext(ctx: ProgCtx): string {
  return JSON.stringify(ctx)
}

/** Acepta string JSON u objeto; devuelve null ante cualquier dato inválido. */
export function parseContext(raw: unknown): ProgCtx | null {
  let v: unknown = raw
  if (typeof raw === 'string') {
    try {
      v = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (typeof v !== 'object' || v === null) return null
  const { progId, idx } = v as Record<string, unknown>
  if (typeof progId !== 'string' || typeof idx !== 'number' || !Number.isInteger(idx)) return null
  const prog = Object.prototype.hasOwnProperty.call(PROGRESSIONS_BY_ID, progId) ? PROGRESSIONS_BY_ID[progId] : undefined
  if (!prog || idx < 0 || idx >= prog.steps.length) return null
  return { progId, idx }
}
