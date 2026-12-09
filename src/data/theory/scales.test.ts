import { describe, expect, it } from 'vitest';
import { scalePitchClasses } from './scales';

describe('scalePitchClasses', () => {
  it('Do mayor', () => expect(scalePitchClasses('8B')).toEqual([0, 2, 4, 5, 7, 9, 11]));
  it('La menor natural', () => expect(scalePitchClasses('8A')).toEqual([9, 11, 0, 2, 4, 5, 7]));
  it('relativas comparten el mismo conjunto', () => {
    expect([...scalePitchClasses('1A')].sort()).toEqual([...scalePitchClasses('1B')].sort());
  });
  it('siempre 7 notas distintas', () => {
    expect(new Set(scalePitchClasses('3A')).size).toBe(7);
  });
});
