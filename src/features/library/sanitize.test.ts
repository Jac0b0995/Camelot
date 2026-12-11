import { describe, expect, it } from 'vitest'
import { addWarning, LIBRARY_LIMITS, type ParseWarning } from './libraryTypes'
import { parseBpm, sanitizeText } from './sanitize'

describe('sanitizeText · fórmulas', () => {
  it.each(['=CMD()', '+1', '-1', '@SUM(A1)'])('neutraliza %s', (f) => {
    const r = sanitizeText(f, 100)
    expect(r.value).toBe(`'${f}`)
    expect(r.flags).toContain('formula')
  })
  it('prefijos con tab/CR/espacios/ancho cero no evaden la detección', () => {
    for (const p of ['\t', '\r', '\r\n', ' \t ', '​', '\u202E', '\u0000', '<', '﻿']) {
      for (const f of ['=CMD("x")', '+1', '-2', '@x']) {
        const r = sanitizeText(p + f, 100)
        expect(r.value).toBe(`'${f}`)
        expect(r.flags).toContain('formula')
      }
    }
  })
  it('texto normal no se altera', () => {
    expect(sanitizeText('Daft Punk', 100)).toEqual({ value: 'Daft Punk', flags: [] })
    expect(sanitizeText('a=b', 100).value).toBe('a=b')
  })
  it('se puede desactivar (campos numéricos)', () => {
    expect(sanitizeText('-5', 10, false).value).toBe('-5')
  })
})

describe('sanitizeText · limpieza', () => {
  it('elimina controles y bidi', () => {
    const r = sanitizeText('a\u0000b\u202Ec\u007Fd\u0085e', 100)
    expect(r.value).toBe('abcde')
    expect(r.flags).toContain('control')
  })
  it('tab y saltos separan palabras sin dobles espacios', () => {
    expect(sanitizeText('a\t\r\nb', 100).value).toBe('a b')
  })
  it('elimina < y > sin convertir a entidades', () => {
    const r = sanitizeText('<script>alert(1)</script> & "x"', 100)
    expect(r.value).toBe('scriptalert(1)/script & "x"')
    expect(r.value).not.toMatch(/&lt;|&gt;|[<>]/)
  })
  it('un < inicial no oculta una fórmula', () => {
    expect(sanitizeText('<=1', 10).value).toBe("'=1")
  })
  it('trunca respetando el límite, incluido el prefijo, y pares sustitutos', () => {
    const r = sanitizeText('=' + 'a'.repeat(50), 10)
    expect(r.value.length).toBeLessThanOrEqual(10)
    expect(r.flags).toContain('truncated')
    const emoji = sanitizeText('😀'.repeat(10), 5)
    expect(emoji.value).toBe('😀😀')
    expect([...emoji.value].every((c) => c === '😀')).toBe(true)
  })
  it('campo gigante se acota rápido', () => {
    const t0 = performance.now()
    const r = sanitizeText('x'.repeat(10_000_000), LIBRARY_LIMITS.maxTitle)
    expect(r.value).toHaveLength(LIBRARY_LIMITS.maxTitle)
    expect(r.flags).toContain('truncated')
    expect(performance.now() - t0).toBeLessThan(200)
  })
  it('entradas no textuales', () => {
    expect(sanitizeText(null, 10).value).toBe('')
    expect(sanitizeText(undefined, 10).value).toBe('')
    expect(sanitizeText({}, 10).value).toBe('')
    expect(sanitizeText(128, 10).value).toBe('128')
  })
})

describe('parseBpm', () => {
  it('válidos', () => {
    expect(parseBpm(128)).toEqual({ bpm: 128 })
    expect(parseBpm('127.5')).toEqual({ bpm: 127.5 })
    expect(parseBpm('127,5')).toEqual({ bpm: 127.5 })
    expect(parseBpm(' 40 ').bpm).toBe(40)
    expect(parseBpm(250).bpm).toBe(250)
  })
  it('vacío → null sin warning', () => {
    expect(parseBpm('')).toEqual({ bpm: null })
    expect(parseBpm(undefined)).toEqual({ bpm: null })
  })
  it('fuera de rango', () => {
    for (const v of [0, 39.9, 250.1, -120, 9999, '1e3']) {
      expect(parseBpm(v).bpm).toBeNull()
    }
    expect(parseBpm(0).warning).toBe('BPM_OUT_OF_RANGE')
  })
  it('inválidos', () => {
    for (const v of ['abc', NaN, Infinity, {}, '12,3,4', '1e2x']) {
      expect(parseBpm(v)).toEqual({ bpm: null, warning: 'BPM_INVALID' })
    }
  })
})

describe('addWarning', () => {
  it('respeta el tope de 500', () => {
    const w: ParseWarning[] = []
    for (let i = 0; i < 2000; i++) addWarning(w, { code: 'ROW_SKIPPED', index: i })
    expect(w).toHaveLength(LIBRARY_LIMITS.maxWarnings)
    expect(w).toHaveLength(500)
  })
})
