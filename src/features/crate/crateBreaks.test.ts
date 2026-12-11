import { describe, expect, it } from 'vitest'
import { getMovesForKey } from '../../data/moves'
import type { KeyId } from '../../types'
import type { CrateTrack } from '../library/libraryTypes'
import { KEY_ORDER, computeLibraryStats } from './crateEngine'
import { BREAK_MIN_MATCHES, safeBreaks, shouldSuggestBreak } from './crateBreaks'

let n = 0
const tr = (camelotId: KeyId | null): CrateTrack => {
  n++
  return {
    id: `csv:${n}`,
    title: `T${n}`,
    artist: 'A',
    bpm: 120,
    camelotId,
    rawKey: camelotId ?? '',
    playlist: [],
    role: null,
    comments: '',
  }
}
const many = (k: KeyId, count: number) => Array.from({ length: count }, () => tr(k))

describe('safeBreaks', () => {
  it('solo movimientos high, nunca el ancla, para las 24 claves', () => {
    for (const anchor of KEY_ORDER) {
      const highs = getMovesForKey(anchor).filter((m) => m.riskLevel === 'high' && m.toKey !== anchor)
      const out = safeBreaks(anchor)
      expect(out.map((b) => b.moveId).sort()).toEqual(highs.map((m) => m.move.id).sort())
      for (const b of out) {
        expect(b.riskLevel).toBe('high')
        expect(b.toKey).not.toBe(anchor)
        expect(b.trackCount).toBeNull()
      }
    }
  })
  it('solo expone identificadores, nunca textos de moves.ts', () => {
    const b = safeBreaks('8A')[0]
    expect(Object.keys(b).sort()).toEqual(['moveId', 'riskLevel', 'sharedNotes', 'toKey', 'trackCount'])
  })
  it('con stats informa trackCount de la clave destino', () => {
    const dest = safeBreaks('8A')[0].toKey
    const stats = computeLibraryStats(many(dest, 4))
    expect(safeBreaks('8A', stats)[0].trackCount).toBe(4)
    expect(safeBreaks('8A', computeLibraryStats([]))[0].trackCount).toBe(0)
  })
  it('es determinista y no depende de las stats para el conjunto de resultados', () => {
    const a = safeBreaks('5B').map((b) => b.toKey)
    const b = safeBreaks('5B', computeLibraryStats(many('1A', 3))).map((x) => x.toKey)
    expect(a).toEqual(safeBreaks('5B').map((x) => x.toKey))
    expect([...b].sort()).toEqual([...a].sort())
  })
})

describe('shouldSuggestBreak', () => {
  const sat = computeLibraryStats(many('8A', 20)) // 100 % en 8A → saturada
  it('BREAK_MIN_MATCHES = 3', () => {
    expect(BREAK_MIN_MATCHES).toBe(3)
  })
  it('none: 0 coincidencias (también NaN, negativos)', () => {
    for (const m of [0, -2, Number.NaN]) {
      expect(shouldSuggestBreak({ matchCount: m, anchor: '8A' })).toEqual({ suggest: true, reason: 'none' })
    }
  })
  it('few: 1 y 2 coincidencias; 3 ya no', () => {
    expect(shouldSuggestBreak({ matchCount: 1, anchor: '8A' }).reason).toBe('few')
    expect(shouldSuggestBreak({ matchCount: 2, anchor: '8A' }).reason).toBe('few')
    expect(shouldSuggestBreak({ matchCount: 3, anchor: '8A' })).toEqual({ suggest: false, reason: null })
  })
  it('saturated: ≥ 3 coincidencias y ancla saturada; otra ancla no', () => {
    expect(shouldSuggestBreak({ matchCount: 10, anchor: '8A', stats: sat })).toEqual({
      suggest: true,
      reason: 'saturated',
    })
    expect(shouldSuggestBreak({ matchCount: 10, anchor: '2B', stats: sat }).suggest).toBe(false)
  })
  it('prioridad none > few > saturated', () => {
    expect(shouldSuggestBreak({ matchCount: 0, anchor: '8A', stats: sat }).reason).toBe('none')
    expect(shouldSuggestBreak({ matchCount: 2, anchor: '8A', stats: sat }).reason).toBe('few')
  })
  it('sin stats o con muestra insuficiente (19 pistas) no marca saturación', () => {
    const small = computeLibraryStats(many('8A', 19))
    expect(shouldSuggestBreak({ matchCount: 10, anchor: '8A' }).suggest).toBe(false)
    expect(shouldSuggestBreak({ matchCount: 10, anchor: '8A', stats: small }).suggest).toBe(false)
  })
})
