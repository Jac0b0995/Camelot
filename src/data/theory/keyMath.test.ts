import { describe, expect, it } from 'vitest';
import { KEYS_24 } from '../keys24';
import { semitoneInterval, sharedNotes, spellKey } from './keyMath';
import { idOf } from './pitch';

describe('sharedNotes', () => {
  it('simetría y rango en las 576 parejas', () => {
    let count = 0;
    for (const a of KEYS_24) {
      for (const b of KEYS_24) {
        const n = sharedNotes(a.id, b.id);
        expect(n).toBe(sharedNotes(b.id, a.id));
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(7);
        count++;
      }
    }
    expect(count).toBe(576);
  });
  it('relativa siempre 7/7', () => {
    for (let n = 1; n <= 12; n++) expect(sharedNotes(idOf(n, 'major'), idOf(n, 'minor'))).toBe(7);
  });
  it('vecinas en el círculo comparten 6', () => {
    expect(sharedNotes('8B', '9B')).toBe(6);
    expect(sharedNotes('8B', '7B')).toBe(6);
  });
});

describe('semitoneInterval', () => {
  it('valores clave', () => {
    expect(semitoneInterval('8B', '8B')).toBe(0);
    expect(semitoneInterval('8B', '9B')).toBe(7);
    expect(semitoneInterval('8B', '8A')).toBe(9);
    expect(semitoneInterval('9B', '8B')).toBe(5);
  });
});

describe('spellKey', () => {
  it('convención MIK coincide con classicEn de las 24', () => {
    for (const k of KEYS_24) expect(spellKey(k.id)).toBe(k.classicEn);
  });
  it('claves principales', () => {
    expect(spellKey('8B')).toBe('C major');
    expect(spellKey('8A')).toBe('A minor');
    expect(spellKey('1A')).toBe('Ab minor');
    expect(spellKey('2B')).toBe('F# major');
    expect(spellKey('3B')).toBe('Db major');
    expect(spellKey('1B')).toBe('B major');
  });
  it('enarmonía secundaria', () => {
    expect(spellKey('1A', 'enharmonic')).toBe('G# minor');
    expect(spellKey('2B', 'enharmonic')).toBe('Gb major');
    expect(spellKey('3B', 'enharmonic')).toBe('C# major');
    expect(spellKey('8B', 'enharmonic')).toBe('C major');
  });
});
