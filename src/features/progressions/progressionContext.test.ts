import { describe, expect, it } from 'vitest'
import { parseContext, serializeContext, stepBadge } from './progressionContext'

describe('stepBadge', () => {
  it('tónica', () => expect(stepBadge('8B', '8B')).toEqual({ kind: 'tonic', text: 'T I' }))
  it('diatónico con función', () => {
    const b = stepBadge('8B', '9B') // V
    expect(b.kind).toBe('diatonic')
    expect(b.text).toBe('D V')
  })
  it('prestado → Modal', () => {
    // 8B (C mayor) → 6B (Bb mayor) = ♭VII, del modo paralelo
    expect(stepBadge('8B', '6B')).toEqual({ kind: 'borrowed', text: 'Modal' })
  })
  it('cromático → Crom.', () => {
    // 8B (C mayor) → 3B (Db mayor) = ♭II
    expect(stepBadge('8B', '3B')).toEqual({ kind: 'chromatic', text: 'Crom.' })
  })
})

describe('parseContext', () => {
  it('válido y round-trip', () => {
    const ctx = { progId: 'amanecer', idx: 2 }
    expect(parseContext(ctx)).toEqual(ctx)
    expect(parseContext(serializeContext(ctx))).toEqual(ctx)
  })
  it('JSON inválido', () => expect(parseContext('{no')).toBeNull())
  it('no objeto / null', () => {
    for (const v of [null, undefined, 5, 'x', true]) expect(parseContext(v)).toBeNull()
  })
  it('ID inexistente', () => {
    expect(parseContext({ progId: 'nada', idx: 0 })).toBeNull()
    expect(parseContext({ progId: 'toString', idx: 0 })).toBeNull()
  })
  it('índice fuera de rango o inválido', () => {
    for (const idx of [-1, 5, 99, 1.5, '1', NaN]) expect(parseContext({ progId: 'amanecer', idx })).toBeNull()
  })
})
