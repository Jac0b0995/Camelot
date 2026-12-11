import { describe, expect, it } from 'vitest'
import { KEYS_24 } from '../../data/keys24'
import { spellKey } from '../../data/theory/keyMath'
import { normalizeKey, traktorKeyToId } from './keyNormalizer'

describe('traktorKeyToId', () => {
  it('casos obligatorios', () => {
    expect(traktorKeyToId(0)).toBe('8B')
    expect(traktorKeyToId(11)).toBe('1B')
    expect(traktorKeyToId(12)).toBe('5A')
    expect(traktorKeyToId(21)).toBe('8A')
    expect(traktorKeyToId(23)).toBe('10A')
  })
  it('recorre las 24 claves sin repetir ninguna', () => {
    const ids = Array.from({ length: 24 }, (_, i) => traktorKeyToId(i))
    expect(ids.every((x) => x !== null)).toBe(true)
    expect(new Set(ids).size).toBe(24)
  })
  it('acepta texto numérico y rechaza fuera de rango o basura', () => {
    expect(traktorKeyToId('12')).toBe('5A')
    for (const v of [-1, 24, 1.5, NaN, 'x', '', null, undefined, '99', '1e1']) {
      expect(traktorKeyToId(v)).toBeNull()
    }
  })
})

describe('normalizeKey', () => {
  it('Camelot en cualquier formato', () => {
    expect(normalizeKey('8A')).toBe('8A')
    expect(normalizeKey(' 08b ')).toBe('8B')
    expect(normalizeKey('12a')).toBe('12A')
  })
  it('Open Key coincide con KEYS_24 para las 24 claves', () => {
    for (const k of KEYS_24) {
      expect(normalizeKey(k.openKey)).toBe(k.id)
      expect(normalizeKey(k.openKey.toUpperCase())).toBe(k.id)
    }
  })
  it('notación clásica en inglés coincide con KEYS_24 para las 24 claves', () => {
    for (const k of KEYS_24) expect(normalizeKey(k.classicEn)).toBe(k.id)
  })
  it('spellKey enarmónico y abreviaturas', () => {
    for (const k of KEYS_24) expect(normalizeKey(spellKey(k.id, 'enharmonic'))).toBe(k.id)
    expect(normalizeKey('Am')).toBe('8A')
    expect(normalizeKey('C')).toBe('8B')
    expect(normalizeKey('F#m')).toBe('11A')
    expect(normalizeKey('Dbmaj')).toBe('3B')
    expect(normalizeKey('Bb')).toBe('6B')
    expect(normalizeKey('Cmin')).toBe('5A')
    expect(normalizeKey('CM')).toBe('8B')
  })
  it('unicode y enarmónicos', () => {
    expect(normalizeKey('G♯m')).toBe(normalizeKey('Abm'))
    expect(normalizeKey('G♯m')).toBe('1A')
    expect(normalizeKey('D♭')).toBe('3B')
    expect(normalizeKey('E#')).toBe('7B')
    expect(normalizeKey('Cb')).toBe('1B')
  })
  it('basura → null', () => {
    for (const v of ['', ' ', 'H', 'Hm', 'Am7', '13A', '0A', '8C', 'Zz', 'A'.repeat(50), '=1+1', null, undefined, 8, {}]) {
      expect(normalizeKey(v)).toBeNull()
    }
  })
})
