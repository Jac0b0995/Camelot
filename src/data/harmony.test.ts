import { describe, expect, it } from 'vitest';
import {
  CADENCES,
  HARMONIC_FUNCTIONS,
  MINOR_SCALE_VARIANTS,
  MODAL_INTERCHANGE,
  MODES,
} from './harmony';

function allTexts(): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string') out.push(v);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  [HARMONIC_FUNCTIONS, MINOR_SCALE_VARIANTS, CADENCES, MODES, MODAL_INTERCHANGE].forEach(walk);
  return out;
}

describe('harmony data', () => {
  it('tiene 3 funciones, 3 variantes menores, 4 cadencias y 4 modos', () => {
    expect(Object.keys(HARMONIC_FUNCTIONS)).toEqual(['T', 'S', 'D']);
    expect(Object.keys(MINOR_SCALE_VARIANTS)).toEqual(['natural', 'harmonic', 'melodic']);
    expect(Object.keys(CADENCES)).toHaveLength(4);
    expect(Object.keys(MODES)).toHaveLength(4);
  });

  it('todos los textos son no vacíos', () => {
    const texts = allTexts();
    expect(texts.length).toBeGreaterThan(20);
    texts.forEach((t) => expect(t.trim().length).toBeGreaterThan(0));
  });

  it('INV-1: sin teléfonos ni correos', () => {
    allTexts().forEach((t) => {
      expect(t).not.toMatch(/\S+@\S+\.\S+/);
      expect(t).not.toMatch(/\+?\d[\d\s-]{7,}\d/);
    });
  });

  it('cada modo tiene 7 pasos y offset padre coherente', () => {
    Object.values(MODES).forEach((m) => expect(m.steps).toHaveLength(7));
    expect(MODES.dorian.parentOffset).toBe(2);
    expect(MODES.mixolydian.parentOffset).toBe(7);
    expect(MODES.lydian.parentOffset).toBe(5);
    expect(MODES.phrygian.parentOffset).toBe(4);
  });
});
