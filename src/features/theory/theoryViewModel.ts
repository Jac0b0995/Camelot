import type { KeyId } from '../../types'
import { getMovesForKey } from '../../data/moves'
import {
  CADENCE_RULE,
  DESTINO_ALTERNO,
  HARMONIC_FUNCTIONS,
  MINOR_SCALE_VARIANTS,
  MODAL_INTERCHANGE,
  MODES,
} from '../../data/harmony'
import type { ModeId } from '../../data/harmony'
import {
  FRASEO_BLOQUES,
  KEY_LOCK,
  MEZCLA_LEJANA,
  REGLAS_BREAK,
  REGLA_DROP_ITPRA,
  SENALES_CROWDREADING,
  barsToSeconds,
} from '../../data/cabina'
import { getCadencesForKey, getDiatonicTriads, getMinorVariants, getModeInfo } from './harmonyEngine'

export const ACCORDION_IDS = ['matrix', 'harmony', 'cabina'] as const
export type AccordionId = (typeof ACCORDION_IDS)[number]

/** Una sola sección abierta; tocar la abierta la cierra. */
export function toggleSection(open: AccordionId | null, id: AccordionId): AccordionId | null {
  return open === id ? null : id
}

export interface MatrixRow {
  id: string
  label: string
  toKey: KeyId
  semitones: number
  shared: string
  eq: string
}

export function matrixRows(keyId: KeyId): MatrixRow[] {
  return getMovesForKey(keyId).map((m) => ({
    id: m.move.id,
    label: m.move.label,
    toKey: m.toKey,
    semitones: m.semitoneInterval,
    shared: `${m.sharedNotes}/7`,
    eq: m.move.eqTechnique,
  }))
}

const MODE_IDS: ModeId[] = ['dorian', 'mixolydian', 'lydian', 'phrygian']

export function harmonyVM(keyId: KeyId) {
  const variants = getMinorVariants(keyId)
  return {
    triads: getDiatonicTriads(keyId),
    minors: (['natural', 'harmonic', 'melodic'] as const).map((id) => ({
      ...MINOR_SCALE_VARIANTS[id],
      notes: variants[id].notes,
    })),
    functions: HARMONIC_FUNCTIONS,
    destinoAlterno: DESTINO_ALTERNO,
    cadences: getCadencesForKey(keyId),
    cadenceRule: CADENCE_RULE,
    modes: MODE_IDS.map((id) => {
      const r = getModeInfo(keyId, id)
      return { id, name: MODES[id].name, mood: MODES[id].mood, tonic: r.tonic, characteristic: r.characteristic }
    }),
    interchange: MODAL_INTERCHANGE,
  }
}

export function cabinaGuideVM() {
  return {
    rules: REGLAS_BREAK,
    dropRule: REGLA_DROP_ITPRA,
    signals: SENALES_CROWDREADING,
    farMix: MEZCLA_LEJANA,
    keyLock: { pct: '~5,95 %', delta: KEY_LOCK.deltaRueda, text: KEY_LOCK.explicacion, warning: KEY_LOCK.advertencia },
  }
}

export const DEFAULT_BPM_INPUT = '128'
export const BPM_MIN = 60
export const BPM_MAX = 200

/** Sin clamp: fuera de rango, vacío o inválido → null. */
export function parseBpm(str: string): number | null {
  const s = str.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const n = Number(s)
  return n >= BPM_MIN && n <= BPM_MAX ? n : null
}

function formatSeconds(sec: number): string {
  const total = Math.round(sec)
  if (sec <= 60) return `${total} s`
  const m = Math.floor(total / 60)
  const r = total % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

export function phrasingSeconds(bpm: number): { bars: number; text: string }[] {
  return FRASEO_BLOQUES.map((bars) => ({ bars, text: formatSeconds(barsToSeconds(bpm, bars)) }))
}
