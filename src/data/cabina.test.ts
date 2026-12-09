import { describe, expect, it } from 'vitest';
import {
  FRASEO_BLOQUES,
  FRASEO_EXPLICACION,
  KEY_LOCK,
  MEZCLA_LEJANA,
  REGLAS_BREAK,
  RESCATE_3S,
  REGLA_DROP_ITPRA,
  SENALES_CROWDREADING,
  barsToSeconds,
  semitonesToTempoPct,
  wheelDeltaToSemitones,
} from './cabina';

describe('semitonesToTempoPct', () => {
  it('calcula subida, cero y bajada', () => {
    expect(semitonesToTempoPct(1)).toBeCloseTo(5.95, 2);
    expect(semitonesToTempoPct(0)).toBe(0);
    expect(semitonesToTempoPct(-1)).toBeCloseTo(-5.61, 2);
    expect(semitonesToTempoPct(12)).toBeCloseTo(100, 6);
  });
  it('rechaza valores no finitos', () => {
    expect(() => semitonesToTempoPct(NaN)).toThrow(RangeError);
    expect(() => semitonesToTempoPct(Infinity)).toThrow(RangeError);
  });
});

describe('wheelDeltaToSemitones', () => {
  it('convierte pasos de rueda a semitonos', () => {
    expect(wheelDeltaToSemitones(7)).toBe(1);
    expect(wheelDeltaToSemitones(2)).toBe(2);
    expect(wheelDeltaToSemitones(-3)).toBe(3);
    expect(wheelDeltaToSemitones(0)).toBe(0);
  });
  it('maneja vueltas completas sin -0', () => {
    expect(wheelDeltaToSemitones(12)).toBe(0);
    expect(wheelDeltaToSemitones(-12)).toBe(0);
  });
  it('rechaza no enteros', () => {
    expect(() => wheelDeltaToSemitones(1.5)).toThrow(RangeError);
    expect(() => wheelDeltaToSemitones(NaN)).toThrow(RangeError);
  });
  it('coincide con KEY_LOCK.deltaRueda', () => {
    expect(wheelDeltaToSemitones(KEY_LOCK.deltaRueda)).toBe(1);
  });
});

describe('barsToSeconds', () => {
  it('calcula duraciones', () => {
    expect(barsToSeconds(128, 16)).toBe(30);
    expect(barsToSeconds(120, 8)).toBe(16);
    expect(barsToSeconds(120, 0)).toBe(0);
    expect(barsToSeconds(120, 4, 3)).toBe(6);
  });
  it('valida bordes', () => {
    expect(() => barsToSeconds(0, 8)).toThrow(RangeError);
    expect(() => barsToSeconds(-120, 8)).toThrow(RangeError);
    expect(() => barsToSeconds(NaN, 8)).toThrow(RangeError);
    expect(() => barsToSeconds(120, -1)).toThrow(RangeError);
    expect(() => barsToSeconds(120, 8, 0)).toThrow(RangeError);
  });
});

describe('Crowdreading y regla de Drop ITPRA', () => {
  it('cada señal tiene señal, diagnóstico y acción no vacíos', () => {
    for (const s of SENALES_CROWDREADING) {
      expect(s.senal.length).toBeGreaterThan(0);
      expect(s.diagnostico.length).toBeGreaterThan(0);
      expect(s.accion.length).toBeGreaterThan(0);
    }
  });

  it('ITPRA: frustra aterrizar lejos y propone relativa 8A ↔ 8B', () => {
    expect(REGLA_DROP_ITPRA.frustra).toMatch(/Ebm/);
    expect(REGLA_DROP_ITPRA.contraste).toMatch(/8A ↔ 8B/);
  });
});

describe('Pitch +7 / ~6 % sin Key Lock', () => {
  it('~6 % = 1 semitono = +7 pasos (8A → 3A)', () => {
    expect(semitonesToTempoPct(1)).toBeCloseTo(KEY_LOCK.pitchPorSemitonoPct, 1);
    expect(semitonesToTempoPct(0.5)).toBeCloseTo(KEY_LOCK.mitadCaminoPct, 0);
    expect(((8 - 1 + KEY_LOCK.deltaRueda) % 12) + 1).toBe(3);
  });

  it('+2 pasos de rueda = tono entero (2 semitonos)', () => {
    expect(wheelDeltaToSemitones(KEY_LOCK.deltaTonoEntero)).toBe(2);
  });

  it('incluye la advertencia de artefactos de Key Lock', () => {
    expect(KEY_LOCK.advertencia).toMatch(/artefactos/);
    expect(KEY_LOCK.explicacion).toMatch(/\+7/);
  });
});

describe('estructura de la guía', () => {
  it('tiene el número esperado de elementos', () => {
    expect(RESCATE_3S).toHaveLength(3);
    expect(REGLAS_BREAK).toHaveLength(3);
    expect(SENALES_CROWDREADING).toHaveLength(6);
    expect(new Set(SENALES_CROWDREADING.map((s) => s.id)).size).toBe(6);
    expect(MEZCLA_LEJANA).toHaveLength(3);
    expect(FRASEO_BLOQUES).toEqual([8, 16, 32]);
    expect(new Set(REGLAS_BREAK.map((r) => r.id)).size).toBe(3);
  });

  it('INV-1: textos no vacíos, sin emails ni teléfonos', () => {
    const textos: string[] = [];
    const recoger = (v: unknown): void => {
      if (typeof v === 'string') textos.push(v);
      else if (Array.isArray(v)) v.forEach(recoger);
      else if (v && typeof v === 'object') Object.values(v).forEach(recoger);
    };
    recoger([RESCATE_3S, REGLAS_BREAK, SENALES_CROWDREADING, REGLA_DROP_ITPRA, MEZCLA_LEJANA, KEY_LOCK, FRASEO_EXPLICACION]);
    expect(textos.length).toBeGreaterThan(0);
    for (const t of textos) {
      expect(t.trim().length).toBeGreaterThan(0);
      expect(t).not.toMatch(/[\w.+-]+@[\w-]+\.\w+/);
      expect(t).not.toMatch(/\+?\d[\d\s().-]{7,}\d/);
    }
  });
});
