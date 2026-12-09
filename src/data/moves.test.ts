import { describe, expect, it } from 'vitest';
import type { KeyId } from '../types';
import { KEYS_24, KEYS_BY_ID } from './keys24';
import { MIX_MOVES, getMovesForKey, riskFromShared, type MoveId } from './moves';

const pick = (k: KeyId, id: MoveId) => getMovesForKey(k).find((m) => m.move.id === id)!;

describe('matriz de 10 movimientos', () => {
  it('tiene 10 ids únicos', () => {
    expect(new Set(MIX_MOVES.map((m) => m.id)).size).toBe(10);
  });

  it('notas compartidas [7,7,6,6,6,6,5,4,4,2] en las 24 tonalidades', () => {
    for (const k of KEYS_24) {
      expect(getMovesForKey(k.id).map((m) => m.sharedNotes)).toEqual([7, 7, 6, 6, 6, 6, 5, 4, 4, 2]);
    }
    for (const k of ['8A', '8B', '1A', '12B', '3A', '11B'] as KeyId[]) {
      expect(getMovesForKey(k).map((m) => m.sharedNotes)).toEqual([7, 7, 6, 6, 6, 6, 5, 4, 4, 2]);
    }
  });

  it('destinos de ejemplo', () => {
    expect(pick('8A', 'pay-attention').toKey).toBe('5A');
    expect(pick('8A', 'jaws').toKey).toBe('3A');
    expect(pick('8A', 'parallel').toKey).toBe('11B');
    expect(pick('8B', 'parallel').toKey).toBe('5A');
  });

  it('intervalos físicos en semitonos', () => {
    for (const k of KEYS_24) {
      expect(pick(k.id, 'energy-boost').semitoneInterval).toBe(2);
      expect(pick(k.id, 'pay-attention').semitoneInterval).toBe(3);
      expect(pick(k.id, 'jaws').semitoneInterval).toBe(1);
      expect(pick(k.id, 'parallel').semitoneInterval).toBe(0);
    }
  });

  it('paralela simétrica: misma raíz y 4/7', () => {
    for (const k of ['8A', '8B'] as KeyId[]) {
      const p = pick(k, 'parallel');
      expect(p.semitoneInterval).toBe(0);
      expect(p.sharedNotes).toBe(4);
    }
  });

  it('riesgo por umbral', () => {
    expect(riskFromShared(7)).toBe('safe');
    expect(riskFromShared(6)).toBe('safe');
    expect(riskFromShared(5)).toBe('medium');
    expect(riskFromShared(4)).toBe('medium');
    expect(riskFromShared(3)).toBe('high');
    expect(riskFromShared(2)).toBe('high');
  });

  it('los 4 paths existentes son subconjunto de la matriz', () => {
    const map = { up: 'fifth-up', continue: 'relative', down: 'fifth-down', jump: 'energy-boost' } as const;
    for (const k of KEYS_24) {
      for (const [path, move] of Object.entries(map)) {
        expect(pick(k.id, move).toKey).toBe(KEYS_BY_ID[k.id].paths[path as keyof typeof map].to);
      }
    }
  });

  it('textos pedagógicos no vacíos y sin datos privados (INV-1)', () => {
    const RE_EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
    const RE_TEL = /\+?\d[\d\s().-]{7,}\d/;
    for (const m of MIX_MOVES) {
      for (const t of [m.label, m.emotion, m.eqTechnique]) {
        expect(t.trim().length).toBeGreaterThan(0);
        expect(RE_EMAIL.test(t)).toBe(false);
        expect(RE_TEL.test(t)).toBe(false);
      }
    }
  });
});
