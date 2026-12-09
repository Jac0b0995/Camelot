import { describe, expect, it } from 'vitest';
import { KEYS_BY_ID } from '../data/keys24';
import { formatKey, formatKeyShort, splitCenterLabel } from './notation';

describe('splitCenterLabel', () => {
  it('separa raíz y calidad', () => {
    expect(splitCenterLabel('Do mayor')).toEqual({ root: 'Do', quality: 'mayor' });
    expect(splitCenterLabel('La♭ menor')).toEqual({ root: 'La♭', quality: 'menor' });
    expect(splitCenterLabel('Ab minor')).toEqual({ root: 'Ab', quality: 'minor' });
  });
  it('sin sufijo devuelve todo como raíz', () => {
    expect(splitCenterLabel('8B')).toEqual({ root: '8B', quality: '' });
  });
  it('las 24 tonalidades: raíz <= 4 caracteres y calidad mayor/menor', () => {
    for (const k of Object.values(KEYS_BY_ID)) {
      const { root, quality } = splitCenterLabel(k.classicEs);
      expect(root.length).toBeLessThanOrEqual(4);
      expect(['mayor', 'menor']).toContain(quality);
    }
  });
});

describe('formatKey', () => {
  it('modo dual: Camelot + Open Key', () => {
    expect(formatKey(KEYS_BY_ID['8B'], 'dual')).toEqual({ primary: '8B', secondary: '1d' });
  });
  it('modo clásico: nombre completo', () => {
    expect(formatKey(KEYS_BY_ID['1A'], 'classic')).toEqual({ primary: 'La♭ menor', secondary: 'Ab minor' });
  });
});

describe('formatKeyShort', () => {
  it('abrevia menor y mayor en modo clásico', () => {
    expect(formatKeyShort(KEYS_BY_ID['1A'], 'classic')).toEqual({ primary: 'La♭m', secondary: 'Abm' });
    expect(formatKeyShort(KEYS_BY_ID['3B'], 'classic')).toEqual({ primary: 'Re♭', secondary: 'Db' });
  });
  it('no cambia los demás modos', () => {
    for (const m of ['dual', 'camelot', 'openkey'] as const) {
      expect(formatKeyShort(KEYS_BY_ID['8B'], m)).toEqual(formatKey(KEYS_BY_ID['8B'], m));
    }
  });
  it('las 24 etiquetas cortas tienen <= 4 caracteres', () => {
    for (const k of Object.values(KEYS_BY_ID)) {
      expect(formatKeyShort(k, 'classic').primary.length).toBeLessThanOrEqual(4);
    }
  });
});
