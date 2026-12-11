import { describe, expect, it } from 'vitest'
import type { CrateTrack } from '../library/libraryTypes'
import { relationMap } from './crateEngine'
import {
  CABINA_PAGE,
  EMPTY_MARK,
  STUDIO_PAGE,
  anchorFromTrack,
  cabinaFilter,
  formatBpm,
  isBpmOutsideWarnRange,
  isBpmToggleActive,
  parseRefBpmInput,
  rowArtist,
  toCabinaRow,
  toStudioRow,
} from './crateViewModel'

const t = (over: Partial<CrateTrack> = {}): CrateTrack => ({
  id: 'csv:1',
  title: 'Título',
  artist: 'Artista',
  bpm: 124,
  camelotId: '8A',
  rawKey: '8A',
  playlist: ['P1', 'P2'],
  role: 'opener',
  comments: 'nota privada',
  ...over,
})

describe('Modo Cabina · regla de 3 datos', () => {
  it('la fila tiene EXACTAMENTE 3 campos: key, bpm, title', () => {
    const row = toCabinaRow(t())
    expect(Object.keys(row)).toHaveLength(3)
    expect(Object.keys(row).sort()).toEqual(['bpm', 'key', 'title'])
    expect(row).toEqual({ key: '8A', bpm: '124', title: 'Título' })
  })
  it('no filtra artista, rol, playlist, comentarios ni id (solo el artista vía rowArtist)', () => {
    const json = JSON.stringify(toCabinaRow(t()))
    for (const s of ['Artista', 'opener', 'P1', 'nota privada', 'csv:1']) expect(json).not.toContain(s)
    expect(rowArtist(t())).toBe('Artista')
  })
  it('sin clave o sin BPM muestra marca vacía y sigue siendo de 3 campos', () => {
    const row = toCabinaRow(t({ camelotId: null, bpm: null }))
    expect(row).toEqual({ key: null, bpm: EMPTY_MARK, title: 'Título' })
    expect(Object.keys(row)).toHaveLength(3)
  })
})

describe('formatBpm', () => {
  it('redondea a 1 decimal y marca lo inválido', () => {
    expect(formatBpm(120)).toBe('120')
    expect(formatBpm(127.54)).toBe('127.5')
    expect(formatBpm(null)).toBe(EMPTY_MARK)
    expect(formatBpm(0)).toBe(EMPTY_MARK)
    expect(formatBpm(Number.NaN)).toBe(EMPTY_MARK)
  })
})

describe('toStudioRow', () => {
  it('incluye artista, rol, playlists y relación con el ancla', () => {
    const rel = relationMap('8A')
    const row = toStudioRow(t({ camelotId: '9A' }), rel)
    expect(row).toMatchObject({
      id: 'csv:1', artist: 'Artista', role: 'opener', playlists: ['P1', 'P2'], bpm: '124', relation: 'safe',
    })
    expect(toStudioRow(t({ role: null })).role).toBe('')
    expect(toStudioRow(t()).relation).toBeNull()
  })
})

describe('anchorFromTrack (D4)', () => {
  it('actualiza ancla y refBpm juntos', () => {
    expect(anchorFromTrack(t({ camelotId: '3B', bpm: 130 }), { anchor: '8A', refBpm: 120 })).toEqual({
      anchor: '3B',
      refBpm: 130,
    })
  })
  it('una pista sin BPM conserva el refBpm; sin clave conserva el ancla', () => {
    expect(anchorFromTrack(t({ camelotId: '3B', bpm: null }), { anchor: '8A', refBpm: 120 })).toEqual({
      anchor: '3B',
      refBpm: 120,
    })
    expect(anchorFromTrack(t({ camelotId: null, bpm: 99 }), { anchor: '8A', refBpm: 120 })).toEqual({
      anchor: '8A',
      refBpm: 99,
    })
    expect(anchorFromTrack(t({ camelotId: null, bpm: 0 }), { anchor: null, refBpm: null })).toEqual({
      anchor: null,
      refBpm: null,
    })
  })
})

describe('toggle BPM y campo refBpm', () => {
  it('toggle activo solo con refBpm válido', () => {
    expect(isBpmToggleActive(null)).toBe(false)
    expect(isBpmToggleActive(0)).toBe(false)
    expect(isBpmToggleActive(124)).toBe(true)
  })
  it('parseRefBpmInput acepta coma/punto y rechaza basura', () => {
    expect(parseRefBpmInput(' 124,5 ')).toBe(124.5)
    expect(parseRefBpmInput('128')).toBe(128)
    for (const bad of ['', 'abc', '-5', '0', '1e3', '1234', '12.345']) expect(parseRefBpmInput(bad)).toBeNull()
  })
  it('isBpmOutsideWarnRange: fuera de ±6 % solo con ambos BPM válidos', () => {
    expect(isBpmOutsideWarnRange(140, 120)).toBe(true)
    expect(isBpmOutsideWarnRange(125, 120)).toBe(false)
    expect(isBpmOutsideWarnRange(null, 120)).toBe(false)
    expect(isBpmOutsideWarnRange(140, null)).toBe(false)
  })
})

describe('cabinaFilter (D7: sin búsqueda)', () => {
  const base = { anchor: '8A', refBpm: 124, compatible: true, bpmPct: true, playlist: { kind: 'all' } } as const
  it('compatible/exacto y BPM ±6 %', () => {
    expect(cabinaFilter(base)).toEqual({
      anchor: '8A',
      harmonic: 'compatible',
      bpm: { mode: 'pct', refBpm: 124, pct: 6 },
      playlist: { kind: 'all' },
      query: '',
    })
    expect(cabinaFilter({ ...base, compatible: false }).harmonic).toBe('exact')
  })
  it('toggle BPM inactivo si no hay refBpm, aunque esté marcado', () => {
    expect(cabinaFilter({ ...base, refBpm: null }).bpm).toEqual({ mode: 'off' })
    expect(cabinaFilter({ ...base, bpmPct: false }).bpm).toEqual({ mode: 'off' })
  })
  it('la consulta de texto siempre va vacía', () => {
    expect(cabinaFilter(base).query).toBe('')
  })
})

describe('tamaños de página', () => {
  it('Cabina carga menos filas que Estudio', () => {
    expect(CABINA_PAGE).toBe(30)
    expect(STUDIO_PAGE).toBe(50)
    expect(CABINA_PAGE).toBeLessThan(STUDIO_PAGE)
  })
})
