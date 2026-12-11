import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SCOPE,
  DEFAULT_STUDIO_FILTERS,
  canToggleScope,
  decodePlaylist,
  effectivePlaylistValue,
  encodePlaylist,
  isStudioFilterDefault,
  toggleScope,
  type ScopeState,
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

describe('toggleScope / canToggleScope (F3-04)', () => {
  const pls = [
    { name: 'Peak', count: 3 },
    { name: 'all', count: 1 },
    { name: 'none', count: 1 },
  ]
  const at = (current: string, lastNamed: string | null = null): ScopeState => ({ current, lastNamed })

  it('estado inicial: todas, sin nada a lo que alternar', () => {
    expect(DEFAULT_SCOPE).toEqual({ current: 'all', lastNamed: null })
    expect(canToggleScope(DEFAULT_SCOPE, pls)).toBe(false)
    expect(toggleScope(DEFAULT_SCOPE, pls)).toEqual(DEFAULT_SCOPE)
  })
  it('playlist → colección memoriza la playlist y vuelve con otro toque', () => {
    const s1 = toggleScope(at('name:Peak'), pls)
    expect(s1).toEqual({ current: 'all', lastNamed: 'name:Peak' })
    expect(canToggleScope(s1, pls)).toBe(true)
    expect(toggleScope(s1, pls)).toEqual({ current: 'name:Peak', lastNamed: 'name:Peak' })
  })
  it('playlists llamadas "all" y "none" no colisionan con los alcances reservados', () => {
    for (const nm of ['all', 'none']) {
      const v = `name:${nm}`
      const s1 = toggleScope(at(v), pls)
      expect(s1).toEqual({ current: 'all', lastNamed: v })
      expect(toggleScope(s1, pls).current).toBe(v)
    }
  })
  it('desde "sin playlist" vuelve a la memorizada; sin memoria no cambia', () => {
    expect(toggleScope(at('none', 'name:Peak'), pls).current).toBe('name:Peak')
    expect(toggleScope(at('none'), pls)).toEqual({ current: 'none', lastNamed: null })
    expect(canToggleScope(at('none'), pls)).toBe(false)
  })
  it('si la playlist memorizada desaparece tras reimportar, no se alterna a un valor fantasma', () => {
    const s = at('all', 'name:Vieja')
    expect(canToggleScope(s, pls)).toBe(false)
    expect(toggleScope(s, pls)).toEqual({ current: 'all', lastNamed: null })
  })
  it('si la playlist actual desaparece se normaliza a todas y se usa la memorizada válida', () => {
    expect(toggleScope(at('name:Vieja', 'name:Peak'), pls)).toEqual({ current: 'name:Peak', lastNamed: 'name:Peak' })
    expect(toggleScope(at('name:Vieja'), pls)).toEqual({ current: 'all', lastNamed: null })
  })
  it('valores memorizados corruptos (no "name:") se ignoran', () => {
    expect(canToggleScope(at('all', 'all'), pls)).toBe(false)
    expect(canToggleScope(at('all', 'none'), pls)).toBe(false)
  })
  it('no muta la entrada', () => {
    const s = at('name:Peak')
    toggleScope(s, pls)
    expect(s).toEqual({ current: 'name:Peak', lastNamed: null })
  })
})
