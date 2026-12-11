import { describe, expect, it } from 'vitest'
import { parseCsvLite } from './csvLite'

function rows(csv: string): { delimiter: string; rows: string[][] } {
  const r = parseCsvLite(csv)
  if (!r.ok) throw new Error(`esperaba ok, obtuve ${r.error}`)
  return { delimiter: r.delimiter, rows: r.rows }
}

describe('parseCsvLite · delimitador', () => {
  it('detecta , ; y tab', () => {
    expect(rows('a,b,c\n1,2,3').delimiter).toBe(',')
    expect(rows('a;b;c\n1;2;3').delimiter).toBe(';')
    expect(rows('a\tb\tc\n1\t2\t3').delimiter).toBe('\t')
  })
  it('; con coma decimal no se confunde', () => {
    const r = rows('Title;Artist;BPM\nX;Y;120,5\nZ;W;98,2')
    expect(r.delimiter).toBe(';')
    expect(r.rows[1]).toEqual(['X', 'Y', '120,5'])
  })
  it('delimitadores dentro de comillas no engañan', () => {
    const r = rows('a;b\n"x,y,z,w";"1,2,3"\n"p,q,r";"4,5,6"')
    expect(r.delimiter).toBe(';')
    expect(r.rows[1]).toEqual(['x,y,z,w', '1,2,3'])
  })
  it('empate o sin delimitadores → coma', () => {
    expect(rows('a\nb\nc').delimiter).toBe(',')
    expect(rows('a,b;c\n1,2;3').delimiter).toBe(',')
  })
})

describe('parseCsvLite · RFC 4180', () => {
  it('elimina BOM', () => {
    expect(rows('﻿Name,BPM\nX,120').rows[0]).toEqual(['Name', 'BPM'])
  })
  it('comillas escapadas y saltos de línea embebidos', () => {
    const r = rows('a,b\n"di ""hola""","l1\nl2"\n')
    expect(r.rows[1]).toEqual(['di "hola"', 'l1\nl2'])
    expect(r.rows).toHaveLength(2)
  })
  it('CRLF, LF y CR', () => {
    expect(rows('a,b\r\n1,2\r\n').rows).toEqual([['a', 'b'], ['1', '2']])
    expect(rows('a,b\n1,2').rows).toEqual([['a', 'b'], ['1', '2']])
    expect(rows('a,b\r1,2').rows).toEqual([['a', 'b'], ['1', '2']])
  })
  it('campos vacíos se conservan; filas vacías se descartan', () => {
    const r = rows('a,b,c\n\n1,,3\n,,\n\r\n4,5,')
    expect(r.rows).toEqual([['a', 'b', 'c'], ['1', '', '3'], ['4', '5', '']])
  })
  it('comilla a mitad de campo es literal', () => {
    expect(rows('a,b\n5" disco,x').rows[1]).toEqual(['5" disco', 'x'])
  })
  it('entrada vacía → sin filas', () => {
    expect(rows('').rows).toEqual([])
    expect(rows('﻿').rows).toEqual([])
  })
})

describe('parseCsvLite · robustez', () => {
  it('comilla sin cerrar conserva la última fila, sin warning y sin colgarse', () => {
    const r = parseCsvLite('a,b\n1,"texto sin cerrar\nmás')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.rows).toEqual([['a', 'b'], ['1', 'texto sin cerrar\nmás']])
    expect(r.warnings).toEqual([])
  })
  it('comilla abierta al final del archivo', () => {
    const r = parseCsvLite('a,b\n1,"')
    expect(r.ok && r.rows).toEqual([['a', 'b'], ['1', '']])
  })
  it('INPUT_TOO_LARGE con límite configurable', () => {
    expect(parseCsvLite('abcd', { maxInputBytes: 3 })).toMatchObject({ ok: false, error: 'INPUT_TOO_LARGE' })
    expect(parseCsvLite('abc', { maxInputBytes: 3 }).ok).toBe(true)
  })
  it('archivo grande se procesa en tiempo lineal', () => {
    const big = 'a,b,c\n' + '1,2,3\n'.repeat(200_000)
    const t0 = Date.now()
    const r = rows(big)
    expect(r.rows).toHaveLength(200_001)
    expect(Date.now() - t0).toBeLessThan(3000)
  })
})
