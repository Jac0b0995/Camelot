import { describe, expect, it } from 'vitest';
import {
  CADENCES,
  CADENCE_RULE,
  DESTINO_ALTERNO,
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
  [HARMONIC_FUNCTIONS, MINOR_SCALE_VARIANTS, CADENCES, CADENCE_RULE, DESTINO_ALTERNO, MODES, MODAL_INTERCHANGE].forEach(walk);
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

  it('Berklee: S = ii/IV, D = V/V7/vii°, y vi/III es destino alterno', () => {
    expect(HARMONIC_FUNCTIONS.S.name).toMatch(/ii, IV/);
    expect(HARMONIC_FUNCTIONS.D.name).toMatch(/vii°/);
    expect(DESTINO_ALTERNO.explicacion).toMatch(/V → vi/);
    expect(DESTINO_ALTERNO.explicacion).toMatch(/III-7/);
  });

  it('ABRSM: nombres de cadencia y regla de cierre/sensible', () => {
    expect(CADENCES.authentic.abrsm).toBe('perfect cadence');
    expect(CADENCES.half.abrsm).toBe('imperfect cadence');
    expect(CADENCES.deceptive.abrsm).toBe('interrupted cadence');
    expect(CADENCE_RULE).toMatch(/cierre/);
    expect(CADENCE_RULE).toMatch(/sensible elevada/);
  });

  it('menor natural (v menor) vs armónica (7.º elevado, V mayor/V7)', () => {
    expect(MINOR_SCALE_VARIANTS.natural.effect).toMatch(/5\.º grado es menor/);
    expect(MINOR_SCALE_VARIANTS.harmonic.change).toMatch(/G → G#/);
    expect(MINOR_SCALE_VARIANTS.harmonic.change).toMatch(/E o E7/);
  });

  it('cada modo tiene 7 pasos y offset padre coherente', () => {
    Object.values(MODES).forEach((m) => expect(m.steps).toHaveLength(7));
    expect(MODES.dorian.parentOffset).toBe(2);
    expect(MODES.mixolydian.parentOffset).toBe(7);
    expect(MODES.lydian.parentOffset).toBe(5);
    expect(MODES.phrygian.parentOffset).toBe(4);
  });
});
