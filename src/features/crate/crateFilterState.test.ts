import { describe, expect, it } from 'vitest'
import {
  DEFAULT_STUDIO_FILTERS,
  decodePlaylist,
  effectivePlaylistValue,
  encodePlaylist,
  isStudioFilterDefault,
} from './crateFilterState'

describe('playlist encode/decode', () => {
  it('ida y vuelta, sin colisión con una playlist llamada "all"', () => {
    for (const f of [{ kind: 'all' }, { kind: 'none' }, { kind: 'name', name: 'all' }, { kind: 'name', name: 'Warm: up' }] as const) {
      expect(decodePlaylist(encodePlaylist(f))).toEqual(f)
    }
    expect(encodePlaylist({ kind: 'name', name: 'all' })).not.toBe('all')
  })
  it('valor desconocido → all', () => {
    expect(decodePlaylist('xyz')).toEqual({ kind: 'all' })
  })
})

describe('effectivePlaylistValue', () => {
  const lists = [{ name: 'A', count: 2 }]
  it('conserva all, none y nombres existentes', () => {
    expect(effectivePlaylistValue('all', lists)).toBe('all')
    expect(effectivePlaylistValue('none', lists)).toBe('none')
    expect(effectivePlaylistValue('name:A', lists)).toBe('name:A')
  })
  it('nombre inexistente → all', () => {
    expect(effectivePlaylistValue('name:B', lists)).toBe('all')
    expect(effectivePlaylistValue('name:A', [])).toBe('all')
  })
})

describe('isStudioFilterDefault', () => {
  it('por defecto es true y cualquier cambio lo vuelve false', () => {
    expect(isStudioFilterDefault(DEFAULT_STUDIO_FILTERS)).toBe(true)
    const d = DEFAULT_STUDIO_FILTERS
    expect(isStudioFilterDefault({ ...d, harmonic: 'exact' })).toBe(false)
    expect(isStudioFilterDefault({ ...d, bpmMode: 'pct' })).toBe(false)
    expect(isStudioFilterDefault({ ...d, refText: '120' })).toBe(false)
    expect(isStudioFilterDefault({ ...d, bpmMin: '100' })).toBe(false)
    expect(isStudioFilterDefault({ ...d, playlistVal: 'none' })).toBe(false)
    expect(isStudioFilterDefault({ ...d, query: 'abc' })).toBe(false)
    expect(isStudioFilterDefault({ ...d, sortBy: 'bpm' })).toBe(false)
  })
  it('espacios solos cuentan como vacío', () => {
    expect(isStudioFilterDefault({ ...DEFAULT_STUDIO_FILTERS, query: '  ', refText: ' ' })).toBe(true)
  })
})
