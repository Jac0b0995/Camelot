import { describe, expect, it } from 'vitest'
import { KEYS_BY_ID } from '../../data/keys24'
import { PROGRESSIONS } from '../../data/progressions'
import type { Difficulty } from '../../types'
import { filtrarProgresiones } from './progressionsFilter'

describe('filtrarProgresiones', () => {
  it('Todas devuelve las 8 en orden original', () => {
    expect(filtrarProgresiones(PROGRESSIONS, 'all').map((p) => p.id)).toEqual(PROGRESSIONS.map((p) => p.id))
  })

  it.each(['easy', 'medium', 'hard'] as Difficulty[])('filtra solo %s', (d) => {
    const r = filtrarProgresiones(PROGRESSIONS, d)
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((p) => p.difficulty === d)).toBe(true)
    expect(r).toEqual(PROGRESSIONS.filter((p) => p.difficulty === d))
  })

  it('los tres niveles suman 8', () => {
    const total = (['easy', 'medium', 'hard'] as Difficulty[])
      .map((d) => filtrarProgresiones(PROGRESSIONS, d).length)
      .reduce((a, b) => a + b, 0)
    expect(total).toBe(8)
  })
})

describe('integridad de PROGRESSIONS', () => {
  it('son exactamente 8 con ids únicos', () => {
    expect(PROGRESSIONS).toHaveLength(8)
    expect(new Set(PROGRESSIONS.map((p) => p.id)).size).toBe(8)
  })

  it('todas las tonalidades existen en keys24', () => {
    for (const p of PROGRESSIONS) for (const s of p.steps) expect(KEYS_BY_ID[s.key]).toBeDefined()
  })
})
