import { describe, expect, it } from 'vitest'
import { MIX_MOVES, getMovesForKey } from '../../data/moves'
import type { CrateTrack } from '../library/libraryTypes'
import { DEFAULT_FILTER, KEY_ORDER, filterTracks, indexTracks } from './crateEngine'
import { cabinaFilter } from './crateViewModel'
import {
  INTENT_IDS,
  INTENT_MOVES,
  intentFilter,
  intentKeys,
  intentTargets,
  rankByIntent,
} from './crateIntents'

let n = 0
const tr = (over: Partial<CrateTrack> = {}): CrateTrack => {
  n++
  return {
    id: `csv:${n}`,
    title: `T${n}`,
    artist: 'A',
    bpm: 120,
    camelotId: '8A',
    rawKey: '8A',
    playlist: [],
    role: null,
    comments: '',
    ...over,
  }
}

describe('INTENT_MOVES', () => {
  it('hay exactamente 6 intenciones y todos los MoveId existen en MIX_MOVES', () => {
    expect(INTENT_IDS).toHaveLength(6)
    const known = new Set(MIX_MOVES.map((m) => m.id))
    for (const i of INTENT_IDS) {
      expect(INTENT_MOVES[i].length).toBeGreaterThan(0)
      for (const id of INTENT_MOVES[i]) expect(known.has(id)).toBe(true)
    }
  })
  it('ningún MoveId se repite entre intenciones y jaws (high) queda fuera', () => {
    const all = INTENT_IDS.flatMap((i) => [...INTENT_MOVES[i]])
    expect(new Set(all).size).toBe(all.length)
    expect(all).not.toContain('jaws')
  })
})

describe('intentTargets (6 × 24 = 144 combinaciones)', () => {
  it('siempre ≥ 1 destino, sin toKey duplicados y nunca high', () => {
    let combos = 0
    for (const anchor of KEY_ORDER) {
      for (const intent of INTENT_IDS) {
        combos++
        const t = intentTargets(anchor, intent)
        expect(t.length).toBeGreaterThanOrEqual(1)
        const keys = t.map((x) => x.toKey)
        expect(new Set(keys).size).toBe(keys.length)
        for (const x of t) {
          expect(x.riskLevel).not.toBe('high')
          expect(x.needsBreakGuard).toBe(false)
        }
      }
    }
    expect(combos).toBe(144)
  })
  it('coincide con getMovesForKey (clave, notas compartidas y riesgo)', () => {
    for (const anchor of KEY_ORDER) {
      const moves = getMovesForKey(anchor)
      for (const intent of INTENT_IDS) {
        for (const x of intentTargets(anchor, intent)) {
          const m = moves.find((o) => o.move.id === x.moveId)!
          expect(x.toKey).toBe(m.toKey)
          expect(x.sharedNotes).toBe(m.sharedNotes)
          expect(x.riskLevel).toBe(m.riskLevel)
        }
      }
    }
  })
  it('8A: hold = 8A; lift = 9A y 9B; ease = 7A y 7B; color = 8B', () => {
    expect(intentTargets('8A', 'hold').map((t) => t.toKey)).toEqual(['8A'])
    expect(intentTargets('8A', 'lift').map((t) => t.toKey)).toEqual(['9A', '9B'])
    expect(intentTargets('8A', 'ease').map((t) => t.toKey)).toEqual(['7A', '7B'])
    expect(intentTargets('8A', 'color').map((t) => t.toKey)).toEqual(['8B'])
  })
  it('ordena safe antes que medium (contrast: ambos medium conservan el orden del mapeo)', () => {
    const t = intentTargets('8A', 'contrast')
    expect(t.map((x) => x.moveId)).toEqual(['parallel', 'pay-attention'])
  })
  it('solo expone identificadores, nunca textos de moves.ts', () => {
    const t = intentTargets('8A', 'boost')[0]
    expect(Object.keys(t).sort()).toEqual(['moveId', 'needsBreakGuard', 'riskLevel', 'sharedNotes', 'toKey'])
  })
  it('es determinista', () => {
    expect(intentTargets('3B', 'lift')).toEqual(intentTargets('3B', 'lift'))
  })
})

describe('intentKeys / intentFilter', () => {
  it('intentKeys devuelve el conjunto de destinos', () => {
    expect([...intentKeys('8A', 'lift')].sort()).toEqual(['9A', '9B'])
  })
  it('intentFilter fija ancla, anula harmonic y conserva BPM/playlist/búsqueda', () => {
    const base = {
      ...DEFAULT_FILTER,
      harmonic: 'exact' as const,
      bpm: { mode: 'pct' as const, refBpm: 120 },
      playlist: { kind: 'name' as const, name: 'Peak' },
      query: 'x',
    }
    const f = intentFilter(base, '8A', 'lift')
    expect(f.anchor).toBe('8A')
    expect(f.harmonic).toBe('all')
    expect(f.bpm).toEqual(base.bpm)
    expect(f.playlist).toEqual(base.playlist)
    expect(f.query).toBe('x')
    expect([...(f.keys ?? [])].sort()).toEqual(['9A', '9B'])
    expect(base.harmonic).toBe('exact')
  })
  it('filtra el Crate por destinos de la intención; sin clave se excluye', () => {
    const a = tr({ camelotId: '9A' })
    const b = tr({ camelotId: '9B' })
    const c = tr({ camelotId: '8A' })
    const d = tr({ camelotId: null })
    const out = filterTracks(indexTracks([a, b, c, d]), intentFilter(DEFAULT_FILTER, '8A', 'lift'))
    expect(out.map((t) => t.id)).toEqual([a.id, b.id])
  })
})

describe('rankByIntent', () => {
  it('destinos por prioridad, luego BPM más cercano, luego id; el resto al final; no muta', () => {
    const lift2 = tr({ camelotId: '9B', bpm: 124 }) // segundo destino
    const lift1far = tr({ camelotId: '9A', bpm: 130 })
    const lift1near = tr({ camelotId: '9A', bpm: 121 })
    const other = tr({ camelotId: '3A' })
    const nokey = tr({ camelotId: null })
    const input = [other, nokey, lift2, lift1far, lift1near]
    const copy = [...input]
    const out = rankByIntent(input, '8A', 'lift', 120)
    expect(out.map((t) => t.id)).toEqual([lift1near.id, lift1far.id, lift2.id, other.id, nokey.id])
    expect(input).toEqual(copy)
  })
  it('sin refBpm desempata por id; lista vacía → vacía', () => {
    const x = tr({ camelotId: '9A', bpm: 100 })
    const y = tr({ camelotId: '9A', bpm: 140 })
    expect(rankByIntent([y, x], '8A', 'lift').map((t) => t.id)).toEqual([x.id, y.id])
    expect(rankByIntent([], '8A', 'lift')).toEqual([])
  })
})

describe('intentFilter sobre cabinaFilter (F3-04 Ola 2)', () => {
  it('anula harmonic y conserva BPM y playlist; boost/contrast no quedan en 0', () => {
    for (const intent of ['boost', 'contrast'] as const) {
      const base = cabinaFilter({
        anchor: '8B',
        refBpm: 124,
        compatible: true,
        bpmPct: true,
        playlist: { kind: 'name', name: 'A' },
      })
      const f = intentFilter(base, '8B', intent)
      expect(f.harmonic).toBe('all')
      expect(f.bpm).toEqual(base.bpm)
      expect(f.playlist).toEqual(base.playlist)
      expect(f.keys?.size ?? 0).toBeGreaterThan(0)
    }
  })
})
