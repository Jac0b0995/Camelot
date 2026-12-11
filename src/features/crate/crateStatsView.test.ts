import { describe, expect, it } from 'vitest'
import type { LibraryStats } from './crateEngine'
import { bpmRangeText, formatShare, toStatsView } from './crateStatsView'

const base = (o: Partial<LibraryStats> = {}): LibraryStats => ({
  total: 0,
  byKey: {} as LibraryStats['byKey'],
  keyed: 0,
  missingKey: 0,
  missingBpm: 0,
  bpmMin: null,
  bpmMax: null,
  topKeys: [],
  saturatedKeys: [],
  saturated: false,
  ...o,
})

describe('formatShare', () => {
  it('redondea y acota a 0-100', () => {
    expect(formatShare(0.234)).toBe(23)
    expect(formatShare(0.005)).toBe(1)
    expect(formatShare(1.4)).toBe(100)
    expect(formatShare(-1)).toBe(0)
    expect(formatShare(Number.NaN)).toBe(0)
  })
})

describe('bpmRangeText', () => {
  it('formatea rango, valor único y ausencia', () => {
    expect(bpmRangeText(92.4, 127.6)).toBe('92–128')
    expect(bpmRangeText(120, 120)).toBe('120')
    expect(bpmRangeText(null, null)).toBeNull()
    expect(bpmRangeText(100, null)).toBeNull()
  })
})

describe('toStatsView', () => {
  it('librería vacía', () => {
    const v = toStatsView(base())
    expect(v.rows).toEqual([])
    expect(v.bpmRange).toBeNull()
    expect(v.saturated).toBe(false)
  })
  it('marca filas saturadas y calcula porcentajes', () => {
    const v = toStatsView(
      base({
        total: 30,
        keyed: 25,
        missingKey: 5,
        missingBpm: 2,
        bpmMin: 90,
        bpmMax: 130,
        topKeys: [
          { key: '8A', count: 10, share: 0.4 },
          { key: '9A', count: 5, share: 0.2 },
          { key: '1B', count: 1, share: 0.04 },
        ],
        saturatedKeys: ['8A', '9A'],
        saturated: true,
      }),
    )
    expect(v.rows.map((r) => [r.key, r.pct, r.saturated])).toEqual([
      ['8A', 40, true],
      ['9A', 20, true],
      ['1B', 4, false],
    ])
    expect(v.bpmRange).toBe('90–130')
    expect(v.missingKey).toBe(5)
    expect(v.saturatedKeys).toEqual(['8A', '9A'])
  })
})
