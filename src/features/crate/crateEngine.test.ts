import { describe, expect, it } from 'vitest'
import { getMovesForKey } from '../../data/moves'
import type { KeyId } from '../../types'
import type { CrateTrack } from '../library/libraryTypes'
import {
  DEFAULT_FILTER,
  KEY_ORDER,
  RANK_NO_KEY,
  RANK_UNRELATED,
  SATURATION_MIN_KEYED,
  bpmDiffPct,
  compatibleKeys,
  computeLibraryStats,
  filterTracks,
  indexTracks,
  isWithinBpmPct,
  listPlaylists,
  nextLimit,
  normalizeText,
  paginate,
  relationMap,
  relationOfTrack,
  sortTracks,
  type CrateFilter,
} from './crateEngine'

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
const f = (over: Partial<CrateFilter> = {}): CrateFilter => ({ ...DEFAULT_FILTER, ...over })
const ids = (ts: CrateTrack[]) => ts.map((t) => t.id)

describe('relationMap / compatibleKeys', () => {
  it('el ancla siempre es rango 0 exact, para las 24 claves', () => {
    for (const k of KEY_ORDER) expect(relationMap(k).get(k)).toEqual({ kind: 'exact', rank: 0 })
  })
  it('safe y medium coinciden con riskLevel de getMovesForKey; high queda fuera', () => {
    for (const k of KEY_ORDER) {
      const rel = relationMap(k)
      for (const m of getMovesForKey(k)) {
        if (m.toKey === k) continue
        const got = rel.get(m.toKey)
        if (m.riskLevel === 'high') {
          // Una clave solo puede estar si otro movimiento la hace safe/medium.
          const better = getMovesForKey(k).some((o) => o.toKey === m.toKey && o.riskLevel !== 'high')
          expect(got !== undefined).toBe(better)
        } else {
          expect(got).toBeDefined()
          expect(got!.rank).toBeLessThanOrEqual(m.riskLevel === 'safe' ? 1 : 2)
        }
      }
    }
  })
  it('8A: compatible incluye ancla, relativa y vecinos ±1; exact solo el ancla', () => {
    const c = compatibleKeys('8A', 'compatible')
    for (const k of ['8A', '8B', '7A', '9A'] as KeyId[]) expect(c.has(k)).toBe(true)
    expect([...compatibleKeys('8A', 'exact')]).toEqual(['8A'])
  })
  it('extended ⊇ compatible ⊇ exact y no contiene claves high', () => {
    for (const k of KEY_ORDER) {
      const e = compatibleKeys(k, 'exact')
      const c = compatibleKeys(k, 'compatible')
      const x = compatibleKeys(k, 'extended')
      for (const v of e) expect(c.has(v)).toBe(true)
      for (const v of c) expect(x.has(v)).toBe(true)
      expect(x.size).toBeLessThan(24)
    }
  })
  it('un movimiento con riesgo menor gana si una clave aparece dos veces (rango mínimo)', () => {
    const rel = relationMap('8B')
    for (const [, r] of rel) expect([0, 1, 2]).toContain(r.rank)
    expect(rel.get('8A')?.rank).toBe(1)
  })
})

describe('BPM', () => {
  it('bpmDiffPct: valores válidos, null y ≤ 0', () => {
    expect(bpmDiffPct(106, 100)).toBeCloseTo(6)
    expect(bpmDiffPct(94, 100)).toBeCloseTo(6)
    expect(bpmDiffPct(null, 100)).toBeNull()
    expect(bpmDiffPct(100, null)).toBeNull()
    expect(bpmDiffPct(100, 0)).toBeNull()
    expect(bpmDiffPct(-5, 100)).toBeNull()
    expect(bpmDiffPct(Number.NaN, 100)).toBeNull()
  })
  it('isWithinBpmPct: ±6 % por defecto, borde inclusivo, null/≤0 → false', () => {
    expect(isWithinBpmPct(106, 100)).toBe(true)
    expect(isWithinBpmPct(106.1, 100)).toBe(false)
    expect(isWithinBpmPct(128, 124)).toBe(true)
    expect(isWithinBpmPct(120, 100, 25)).toBe(true)
    expect(isWithinBpmPct(null, 100)).toBe(false)
    expect(isWithinBpmPct(100, null)).toBe(false)
    expect(isWithinBpmPct(100, 0)).toBe(false)
    expect(isWithinBpmPct(100, 100, -1)).toBe(false)
  })
})

describe('normalizeText / indexTracks', () => {
  it('quita tildes, mayúsculas y espacios extra', () => {
    expect(normalizeText('  Ñandú  CAFÉ ')).toBe('nandu cafe')
  })
  it('indexa título, artista y rol', () => {
    const [x] = indexTracks([tr({ title: 'Canción', artist: 'Beyoncé', role: 'Peak' })])
    expect(x.search).toBe('cancion beyonce peak')
  })
})

describe('filterTracks', () => {
  const a = tr({ camelotId: '8A', bpm: 124, playlist: ['Warmup'], title: 'Alfa' })
  const b = tr({ camelotId: '9A', bpm: 126, playlist: ['Warmup', 'Peak'], title: 'Beta', role: 'opener' })
  const c = tr({ camelotId: '3B', bpm: 140, playlist: [], title: 'Gamma' })
  const d = tr({ camelotId: null, bpm: null, playlist: ['Peak'], title: 'Delta Ñu' })
  const all = [a, b, c, d]
  const idx = indexTracks(all)

  it('sin filtros devuelve todo en el mismo orden', () => {
    expect(filterTracks(idx, f())).toEqual(all)
  })
  it('armónico: exact / compatible / all; sin clave se excluye', () => {
    expect(ids(filterTracks(idx, f({ anchor: '8A', harmonic: 'exact' })))).toEqual([a.id])
    expect(ids(filterTracks(idx, f({ anchor: '8A', harmonic: 'compatible' })))).toEqual([a.id, b.id])
    expect(filterTracks(idx, f({ anchor: '8A', harmonic: 'all' }))).toHaveLength(4)
  })
  it('keys (F3-04): restringe a las claves dadas; sin clave se excluye; vacío no deja nada', () => {
    expect(ids(filterTracks(idx, f({ keys: new Set<KeyId>(['9A', '3B']) })))).toEqual([b.id, c.id])
    expect(filterTracks(idx, f({ keys: new Set<KeyId>() }))).toEqual([])
  })
  it('keys se combina en AND con harmonic, BPM y playlist', () => {
    const keys = new Set<KeyId>(['8A', '9A'])
    expect(ids(filterTracks(idx, f({ anchor: '8A', harmonic: 'exact', keys })))).toEqual([a.id])
    expect(ids(filterTracks(idx, f({ keys, playlist: { kind: 'name', name: 'Peak' } })))).toEqual([b.id])
    expect(ids(filterTracks(idx, f({ keys, bpm: { mode: 'range', min: 125, max: null } })))).toEqual([b.id])
  })
  it('regresión: sin keys (undefined) el resultado es idéntico al de antes', () => {
    expect(filterTracks(idx, f({ keys: undefined }))).toEqual(filterTracks(idx, f()))
    expect(ids(filterTracks(idx, f({ anchor: '8A', harmonic: 'compatible' })))).toEqual([a.id, b.id])
  })
  it('sin ancla el filtro armónico no se aplica', () => {
    expect(filterTracks(idx, f({ anchor: null, harmonic: 'exact' }))).toHaveLength(4)
  })
  it('BPM pct: ±6 % sobre refBpm; sin BPM se excluye; refBpm null no descarta', () => {
    expect(ids(filterTracks(idx, f({ bpm: { mode: 'pct', refBpm: 125 } })))).toEqual([a.id, b.id])
    expect(filterTracks(idx, f({ bpm: { mode: 'pct', refBpm: null } }))).toHaveLength(4)
    expect(filterTracks(idx, f({ bpm: { mode: 'pct', refBpm: 0 } }))).toHaveLength(4)
    expect(ids(filterTracks(idx, f({ bpm: { mode: 'pct', refBpm: 125, pct: 1 } })))).toEqual([a.id, b.id])
  })
  it('BPM range: límites inclusivos, abierto por un lado, min>max se intercambia', () => {
    expect(ids(filterTracks(idx, f({ bpm: { mode: 'range', min: 126, max: null } })))).toEqual([b.id, c.id])
    expect(ids(filterTracks(idx, f({ bpm: { mode: 'range', min: null, max: 124 } })))).toEqual([a.id])
    expect(ids(filterTracks(idx, f({ bpm: { mode: 'range', min: 130, max: 120 } })))).toEqual([a.id, b.id])
    expect(filterTracks(idx, f({ bpm: { mode: 'range', min: null, max: null } }))).toHaveLength(4)
  })
  it('playlist: nombre, sin playlist, todas', () => {
    expect(ids(filterTracks(idx, f({ playlist: { kind: 'name', name: 'Peak' } })))).toEqual([b.id, d.id])
    expect(ids(filterTracks(idx, f({ playlist: { kind: 'none' } })))).toEqual([c.id])
  })
  it('búsqueda normalizada: tokens AND, tildes, rol', () => {
    expect(ids(filterTracks(idx, f({ query: 'delta nu' })))).toEqual([d.id])
    expect(ids(filterTracks(idx, f({ query: 'OPENER' })))).toEqual([b.id])
    expect(filterTracks(idx, f({ query: 'alfa beta' }))).toEqual([])
    expect(filterTracks(idx, f({ query: '   ' }))).toHaveLength(4)
  })
  it('combina todos los filtros', () => {
    const r = filterTracks(
      idx,
      f({
        anchor: '8A',
        harmonic: 'compatible',
        bpm: { mode: 'pct', refBpm: 125 },
        playlist: { kind: 'name', name: 'Peak' },
        query: 'beta',
      }),
    )
    expect(ids(r)).toEqual([b.id])
  })
  it('no muta la entrada', () => {
    const copy = [...idx]
    filterTracks(idx, f({ query: 'a' }))
    expect(idx).toEqual(copy)
  })
})

describe('sortTracks', () => {
  it('harmonic: exact → safe → medium → sin relación → sin clave; luego |ΔBPM|, título, id', () => {
    const exact = tr({ camelotId: '8A', bpm: 130, title: 'z' })
    const safeNear = tr({ camelotId: '9A', bpm: 121, title: 'b' })
    const safeFar = tr({ camelotId: '7A', bpm: 135, title: 'a' })
    const far = tr({ camelotId: '2B', bpm: 120, title: 'c' })
    const nokey = tr({ camelotId: null, bpm: 120, title: 'd' })
    const out = sortTracks([nokey, far, safeFar, exact, safeNear], { by: 'harmonic', anchor: '8A', refBpm: 120 })
    expect(ids(out)).toEqual([exact.id, safeNear.id, safeFar.id, far.id, nokey.id])
    expect(RANK_UNRELATED).toBeLessThan(RANK_NO_KEY)
  })
  it('harmonic: BPM null va al final de su rango', () => {
    const a = tr({ camelotId: '8A', bpm: null, title: 'a' })
    const b = tr({ camelotId: '8A', bpm: 200, title: 'b' })
    expect(ids(sortTracks([a, b], { by: 'harmonic', anchor: '8A', refBpm: 120 }))).toEqual([b.id, a.id])
  })
  it('sin ancla ni refBpm cae a título → artista → id', () => {
    const a = tr({ title: 'x', artist: 'b' })
    const b = tr({ title: 'x', artist: 'a' })
    expect(ids(sortTracks([a, b], { by: 'harmonic', anchor: null, refBpm: null }))).toEqual([b.id, a.id])
  })
  it('bpm: ascendente, nulos al final', () => {
    const a = tr({ bpm: 130 })
    const b = tr({ bpm: null })
    const c = tr({ bpm: 90 })
    expect(ids(sortTracks([a, b, c], { by: 'bpm', anchor: null, refBpm: null }))).toEqual([c.id, a.id, b.id])
  })
  it('title/artist ignoran tildes y mayúsculas', () => {
    const a = tr({ title: 'Zeta', artist: 'Óscar' })
    const b = tr({ title: 'álamo', artist: 'Zoe' })
    expect(ids(sortTracks([a, b], { by: 'title', anchor: null, refBpm: null }))).toEqual([b.id, a.id])
    expect(ids(sortTracks([a, b], { by: 'artist', anchor: null, refBpm: null }))).toEqual([a.id, b.id])
  })
  it('id es el último desempate: orden idéntico sin importar la entrada', () => {
    const ts = Array.from({ length: 8 }, () => tr({ title: 'Igual', artist: 'Igual', bpm: 120, camelotId: '8A' }))
    const o = { by: 'harmonic', anchor: '8A', refBpm: 120 } as const
    const expected = ids(sortTracks(ts, o))
    expect(expected).toEqual([...expected].sort())
    for (const variant of [[...ts].reverse(), [...ts.slice(3), ...ts.slice(0, 3)]]) {
      expect(ids(sortTracks(variant, o))).toEqual(expected)
    }
  })
  it('no muta la entrada', () => {
    const ts = [tr({ bpm: 130 }), tr({ bpm: 90 })]
    const before = [...ts]
    sortTracks(ts, { by: 'bpm', anchor: null, refBpm: null })
    expect(ts).toEqual(before)
  })
})

describe('relationOfTrack', () => {
  it('devuelve el tipo de relación o null', () => {
    const rel = relationMap('8A')
    expect(relationOfTrack(tr({ camelotId: '8A' }), rel)).toBe('exact')
    expect(relationOfTrack(tr({ camelotId: '9A' }), rel)).toBe('safe')
    expect(relationOfTrack(tr({ camelotId: null }), rel)).toBeNull()
    expect(relationOfTrack(tr({ camelotId: '8A' }), null)).toBeNull()
  })
})

describe('paginate / nextLimit', () => {
  const list = Array.from({ length: 120 }, (_, i) => i)
  it('corta, cuenta y marca hasMore', () => {
    expect(paginate(list, 50)).toMatchObject({ shown: 50, total: 120, remaining: 70, hasMore: true })
    expect(paginate(list, 500)).toMatchObject({ shown: 120, remaining: 0, hasMore: false })
    expect(paginate([], 50)).toMatchObject({ shown: 0, total: 0, hasMore: false })
  })
  it('sanea límites inválidos', () => {
    expect(paginate(list, -5).items).toEqual([])
    expect(paginate(list, Number.NaN).items).toEqual([])
    expect(paginate(list, 2.9).items).toEqual([0, 1])
  })
  it('nextLimit suma el paso (mínimo 1)', () => {
    expect(nextLimit(50, 50)).toBe(100)
    expect(nextLimit(Number.NaN, 0)).toBe(1)
  })
})

describe('listPlaylists', () => {
  it('cuenta pistas por playlist (sin duplicar) y las sin playlist', () => {
    const r = listPlaylists([
      tr({ playlist: ['B', 'A', 'A'] }),
      tr({ playlist: ['A'] }),
      tr({ playlist: [] }),
    ])
    expect(r).toEqual({ playlists: [{ name: 'A', count: 2 }, { name: 'B', count: 1 }], none: 1 })
  })
})

describe('computeLibraryStats', () => {
  it('librería vacía', () => {
    const s = computeLibraryStats([])
    expect(s).toMatchObject({ total: 0, keyed: 0, missingKey: 0, missingBpm: 0, bpmMin: null, bpmMax: null })
    expect(s.topKeys).toEqual([])
    expect(s.saturated).toBe(false)
    expect(Object.keys(s.byKey)).toHaveLength(24)
  })
  it('cuenta por clave, faltantes y rango BPM', () => {
    const s = computeLibraryStats([
      tr({ camelotId: '8A', bpm: 100 }),
      tr({ camelotId: '8A', bpm: 140 }),
      tr({ camelotId: '9A', bpm: null }),
      tr({ camelotId: null, bpm: 0 }),
    ])
    expect(s.byKey['8A']).toBe(2)
    expect(s.byKey['9A']).toBe(1)
    expect(s).toMatchObject({ total: 4, keyed: 3, missingKey: 1, missingBpm: 2, bpmMin: 100, bpmMax: 140 })
    expect(s.topKeys.map((k) => k.key)).toEqual(['8A', '9A'])
    expect(s.topKeys[0].share).toBeCloseTo(2 / 3)
  })
  it('topKeys: máximo 3, desempate por orden de la rueda', () => {
    const ks: KeyId[] = ['5B', '2A', '9A', '1B']
    const s = computeLibraryStats(ks.map((k) => tr({ camelotId: k })))
    // KEY_ORDER: 1A..12A y luego 1B..12B → 2A, 9A, 1B, 5B.
    expect(s.topKeys.map((k) => k.key)).toEqual(['2A', '9A', '1B'])
  })
  it('no marca saturación con muestra insuficiente', () => {
    const s = computeLibraryStats(Array.from({ length: SATURATION_MIN_KEYED - 1 }, () => tr({ camelotId: '8A' })))
    expect(s.saturated).toBe(false)
    expect(s.saturatedKeys).toEqual([])
  })
  it('marca saturación determinista con muestra suficiente', () => {
    const heavy = Array.from({ length: 10 }, () => tr({ camelotId: '8A' }))
    const rest = KEY_ORDER.filter((k) => k !== '8A').map((k) => tr({ camelotId: k }))
    const s = computeLibraryStats([...heavy, ...rest])
    expect(s.keyed).toBe(33)
    expect(s.saturatedKeys).toEqual(['8A'])
    expect(s.saturated).toBe(true)
    expect(computeLibraryStats([...rest, ...heavy]).saturatedKeys).toEqual(['8A'])
  })
  it('distribución uniforme no se marca saturada', () => {
    const ts = KEY_ORDER.flatMap((k) => [tr({ camelotId: k }), tr({ camelotId: k })])
    expect(computeLibraryStats(ts).saturated).toBe(false)
  })
})

describe('escala', () => {
  it('2.000 y 50.000 pistas sintéticas: filtra y ordena con resultados coherentes', () => {
    for (const size of [2000, 50_000]) {
      const ts = Array.from({ length: size }, (_, i) =>
        tr({ id: `csv:big${i}`, camelotId: KEY_ORDER[i % 24], bpm: 100 + (i % 60), title: `Pista ${i}` }),
      )
      const out = sortTracks(filterTracks(indexTracks(ts), f({ anchor: '8A', harmonic: 'compatible' })), {
        by: 'harmonic',
        anchor: '8A',
        refBpm: 120,
      })
      const ok = compatibleKeys('8A', 'compatible')
      expect(out.length).toBeGreaterThan(0)
      expect(out.every((t) => ok.has(t.camelotId!))).toBe(true)
      expect(out[0].camelotId).toBe('8A')
      expect(paginate(out, 50).items).toHaveLength(50)
    }
  })
})
