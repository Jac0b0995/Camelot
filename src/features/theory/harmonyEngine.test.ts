import { describe, expect, it } from 'vitest';
import {
  analyzeProgressionStep,
  getCadencesForKey,
  getDiatonicTriads,
  getMinorVariants,
  getModeInfo,
} from './harmonyEngine';

describe('getDiatonicTriads', () => {
  it('8B (Do mayor)', () => {
    const t = getDiatonicTriads('8B');
    expect(t.map((x) => x.chord)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
    expect(t.map((x) => x.function)).toEqual(['T', 'S', 'T', 'S', 'D', 'T', 'D']);
    expect(t.map((x) => x.roman)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
  });

  it('8A (La menor natural): VII es subtónica (G mayor)', () => {
    const t = getDiatonicTriads('8A');
    expect(t.map((x) => x.chord)).toEqual(['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G']);
    expect(t[6].function).toBe('D');
    expect(t[2].function).toBe('T');
  });

  it('8A: ii/iv = S; III y VI son T (destino alterno), no S', () => {
    const t = getDiatonicTriads('8A');
    expect(t.map((x) => x.function)).toEqual(['T', 'S', 'T', 'S', 'D', 'T', 'D']);
  });
});

describe('getMinorVariants', () => {
  it('8A: armónica sube G→G# y V = E / E7', () => {
    const v = getMinorVariants('8A');
    expect(v.harmonic.altered).toEqual([{ degree: 7, from: 'G', to: 'G#' }]);
    expect(v.dominant.natural).toEqual({ roman: 'v', chord: 'Em' });
    expect(v.dominant.harmonic).toEqual({ roman: 'V', chord: 'E', seventh: 'E7' });
  });

  it('8A: melódica sube F→F# y G→G#', () => {
    const v = getMinorVariants('8A');
    expect(v.melodic.altered).toEqual([
      { degree: 6, from: 'F', to: 'F#' },
      { degree: 7, from: 'G', to: 'G#' },
    ]);
  });

  it('entrando 8B usa la relativa 8A', () => {
    expect(getMinorVariants('8B').minorKeyId).toBe('8A');
  });
});

describe('getCadencesForKey', () => {
  it('8B', () => {
    const c = getCadencesForKey('8B');
    expect(c.map((x) => x.chords)).toEqual([
      ['G', 'C'],
      ['F', 'C'],
      ['C', 'G'],
      ['G', 'Am'],
    ]);
  });

  it('8A usa V mayor', () => {
    const c = getCadencesForKey('8A');
    expect(c.map((x) => x.chords)).toEqual([
      ['E', 'Am'],
      ['Dm', 'Am'],
      ['Am', 'E'],
      ['E', 'F'],
    ]);
    expect(c[0].romans).toEqual(['V', 'i']);
  });
});

describe('getModeInfo', () => {
  it('A dórico = armadura de 9B (G mayor), característica F#', () => {
    const m = getModeInfo('8A', 'dorian');
    expect(m.notes).toEqual(['A', 'B', 'C', 'D', 'E', 'F#', 'G']);
    expect(m.parentKeyId).toBe('9B');
    expect(m.characteristic.note).toBe('F#');
  });

  it('pc < offset: Do dórico (8B) = armadura de 6B (Si♭ mayor)', () => {
    const m = getModeInfo('8B', 'dorian');
    expect(m.parentKeyId).toBe('6B');
    expect(m.notes).toEqual(['C', 'D', 'Eb', 'F', 'G', 'A', 'Bb']);
  });

  it('otros modos', () => {
    expect(getModeInfo('8B', 'mixolydian').parentKeyId).toBe('7B'); // F mayor
    expect(getModeInfo('8B', 'lydian').characteristic.note).toBe('F#');
    expect(getModeInfo('8A', 'phrygian').characteristic.note).toBe('Bb');
  });
});

describe('analyzeProgressionStep', () => {
  it('misma tonalidad = tonic', () => {
    expect(analyzeProgressionStep('8A', '8A')).toMatchObject({ relation: 'tonic', roman: 'i', function: 'T' });
  });

  it('8B desde 8A = diatonic III (T), no borrowed', () => {
    expect(analyzeProgressionStep('8A', '8B')).toMatchObject({
      relation: 'diatonic',
      roman: 'III',
      function: 'T',
    });
  });

  it('12B y 11B desde 8A = borrowed (modo paralelo La mayor)', () => {
    expect(analyzeProgressionStep('8A', '12B').relation).toBe('borrowed');
    expect(analyzeProgressionStep('8A', '11B').relation).toBe('borrowed');
  });

  it('tónica igual pero cualidad distinta no es diatónica: 12B desde 8B es chromatic', () => {
    expect(analyzeProgressionStep('8B', '12B').relation).toBe('chromatic');
  });

  it('desde 8B: 9A (Mi menor) = diatonic iii; 5A (Do menor) = borrowed', () => {
    expect(analyzeProgressionStep('8B', '9A')).toMatchObject({ relation: 'diatonic', roman: 'iii', function: 'T' });
    expect(analyzeProgressionStep('8B', '5A').relation).toBe('borrowed');
  });

  it('9B desde 8B = diatonic V (D)', () => {
    expect(analyzeProgressionStep('8B', '9B')).toMatchObject({ relation: 'diatonic', roman: 'V', function: 'D' });
  });
});
