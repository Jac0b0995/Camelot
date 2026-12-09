import { describe, expect, it } from 'vitest'
import {
  ACCORDION_IDS,
  DEFAULT_BPM_INPUT,
  cabinaGuideVM,
  harmonyVM,
  matrixRows,
  parseBpm,
  phrasingSeconds,
  toggleSection,
} from './theoryViewModel'

describe('acordeón', () => {
  it('tiene 3 secciones', () => expect(ACCORDION_IDS).toEqual(['matrix', 'harmony', 'cabina']))
  it('abre, cambia y cierra', () => {
    expect(toggleSection(null, 'matrix')).toBe('matrix')
    expect(toggleSection('matrix', 'harmony')).toBe('harmony')
    expect(toggleSection('harmony', 'harmony')).toBeNull()
  })
})

describe('matrixRows', () => {
  it('devuelve 10 filas completas', () => {
    const rows = matrixRows('8B')
    expect(rows).toHaveLength(10)
    for (const r of rows) {
      expect(r.label).toBeTruthy()
      expect(r.toKey).toBeTruthy()
      expect(r.shared).toMatch(/^\d\/7$/)
      expect(r.eq).toBeTruthy()
      expect(Number.isInteger(r.semitones)).toBe(true)
    }
    expect(rows[0].toKey).toBe('8B')
    expect(rows[0].shared).toBe('7/7')
  })
})

describe('harmonyVM', () => {
  const vm = harmonyVM('8B')
  it('7 tríadas con función T/S/D', () => {
    expect(vm.triads).toHaveLength(7)
    expect(vm.triads.map((t) => t.function)).toEqual(['T', 'S', 'T', 'S', 'D', 'T', 'D'])
  })
  it('3 menores, 4 cadencias, 4 modos e intercambio modal', () => {
    expect(vm.minors).toHaveLength(3)
    expect(vm.cadences).toHaveLength(4)
    expect(vm.modes).toHaveLength(4)
    expect(vm.modes.every((m) => m.characteristic.note)).toBe(true)
    expect(vm.interchange.name).toBe('Intercambio modal')
  })
})

describe('cabinaGuideVM', () => {
  it('3 reglas, 6 señales, regla ITPRA, mezcla y Key Lock', () => {
    const vm = cabinaGuideVM()
    expect(vm.rules).toHaveLength(3)
    expect(vm.signals).toHaveLength(6)
    expect(vm.dropRule.id).toBe('drop-itpra')
    expect(vm.keyLock.warning).toMatch(/Key Lock/)
    expect(vm.farMix).toHaveLength(3)
    expect(vm.keyLock.pct).toBe('~5,95 %')
  })
})

describe('parseBpm', () => {
  it('valor inicial válido', () => expect(parseBpm(DEFAULT_BPM_INPUT)).toBe(128))
  it('límites incluidos', () => {
    expect(parseBpm('60')).toBe(60)
    expect(parseBpm('200')).toBe(200)
  })
  it('sin clamp: fuera de rango, vacío o inválido → null', () => {
    for (const v of ['59', '201', '', '  ', 'abc', '-5', '1e2']) expect(parseBpm(v)).toBeNull()
  })
})

describe('phrasingSeconds', () => {
  it('128 BPM → 15 s / 30 s / 60 s', () => {
    expect(phrasingSeconds(128).map((p) => p.text)).toEqual(['15 s', '30 s', '60 s'])
  })
  it('120 BPM → 16 s / 32 s / 1:04', () => {
    expect(phrasingSeconds(120).map((p) => p.text)).toEqual(['16 s', '32 s', '1:04'])
  })
})
