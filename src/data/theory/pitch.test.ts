import { describe, expect, it } from 'vitest';
import { KEYS_24 } from '../keys24';
import { idOf, parseKeyId, pitchClass, wrap } from './pitch';

describe('pitch', () => {
  it('wrap y idOf cierran el círculo', () => {
    expect(wrap(13)).toBe(1);
    expect(wrap(0)).toBe(12);
    expect(idOf(13, 'major')).toBe('1B');
    expect(idOf(0, 'minor')).toBe('12A');
  });
  it('parseKeyId', () => {
    expect(parseKeyId('11A')).toEqual({ n: 11, mode: 'minor' });
  });
  it('tónicas clave', () => {
    expect(pitchClass('8B')).toBe(0);
    expect(pitchClass('8A')).toBe(9);
    expect(pitchClass('9B')).toBe(7);
    expect(pitchClass('1B')).toBe(11);
  });
  it('12 mayores y 12 menores con tónicas únicas', () => {
    for (const suffix of ['A', 'B'] as const) {
      const pcs = Array.from({ length: 12 }, (_, i) => pitchClass(idOf(i + 1, suffix === 'B' ? 'major' : 'minor')));
      expect(new Set(pcs).size).toBe(12);
    }
    expect(KEYS_24).toHaveLength(24);
  });
});
