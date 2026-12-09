import { describe, expect, it } from 'vitest';
import { KEYS_BY_ID } from '../../data/keys24';
import { applyMove, MIX_MOVES, riskFromShared } from '../../data/moves';
import type { KeyId } from '../../types';
import { cabinaHero, enharmonicLabel, groupMovesByRisk, rescueSteps, toggleExpanded } from './cabinaViewModel';

const ALL = Object.keys(KEYS_BY_ID) as KeyId[];

describe('groupMovesByRisk', () => {
  it('reparte los 10 movimientos en todas las tonalidades', () => {
    for (const id of ALL) {
      const total = groupMovesByRisk(id).reduce((n, g) => n + g.chips.length, 0);
      expect(total).toBe(10);
    }
  });

  it('cada chip está en el grupo que corresponde a sus notas compartidas', () => {
    for (const id of ALL) {
      for (const g of groupMovesByRisk(id)) {
        for (const c of g.chips) {
          const n = Number(c.shared.split('/')[0]);
          expect(c.shared.endsWith('/7')).toBe(true);
          expect(riskFromShared(n)).toBe(g.risk);
        }
      }
    }
  });

  it('mantiene el orden safe → medium → high', () => {
    for (const id of ALL) {
      const order = groupMovesByRisk(id).map((g) => g.risk);
      const rank = { safe: 0, medium: 1, high: 2 } as const;
      expect(order).toEqual([...order].sort((a, b) => rank[a] - rank[b]));
    }
  });

  it('destino y notas coinciden con applyMove', () => {
    const chips = groupMovesByRisk('8B').flatMap((g) => g.chips);
    for (const move of MIX_MOVES) {
      const applied = applyMove('8B', move);
      const chip = chips.find((c) => c.moveId === move.id);
      expect(chip?.toKey).toBe(applied.toKey);
      expect(chip?.shared).toBe(`${applied.sharedNotes}/7`);
    }
  });
});

describe('enharmonicLabel', () => {
  it('existe solo en los 5 pares reales', () => {
    const con = ALL.filter((id) => enharmonicLabel(id) !== null).sort();
    expect(con).toEqual(['1A', '2A', '2B', '3A', '3B']);
  });

  it('etiquetas exactas y nunca tonalidades teóricas', () => {
    expect(enharmonicLabel('1A')).toBe('G♯m/A♭m');
    expect(enharmonicLabel('2B')).toBe('F♯/G♭');
    expect(enharmonicLabel('3B')).toBe('D♭/C♯');
    for (const id of ALL) expect(enharmonicLabel(id) ?? '').not.toMatch(/D# major|G# major/);
    expect(enharmonicLabel('5B')).toBeNull();
    expect(enharmonicLabel('4B')).toBeNull();
  });
});

describe('rescueSteps y toggleExpanded', () => {
  it('rescate: 3 pasos en orden', () => {
    expect(rescueSteps().map((p) => p.paso)).toEqual([1, 2, 3]);
  });
  it('toggle: abre, cambia y cierra', () => {
    expect(toggleExpanded(null, 'same')).toBe('same');
    expect(toggleExpanded('same', 'relative')).toBe('relative');
    expect(toggleExpanded('relative', 'relative')).toBeNull();
  });
});

describe('cabinaHero (regla de 3 datos)', () => {
  it('las 24 tonalidades: acción segura hacia otra tonalidad', () => {
    for (const id of ALL) {
      const h = cabinaHero(id);
      expect(h.keyId).toBe(id);
      expect(h.action.toKey).not.toBe(id);
      const applied = applyMove(id, MIX_MOVES.find((m) => m.id === h.action.moveId)!);
      expect(applied.riskLevel).toBe('safe');
      expect(applied.toKey).toBe(h.action.toKey);
    }
  });
  it('prefiere subir por quinta cuando es seguro', () => {
    expect(cabinaHero('8B').action.moveId).toBe('fifth-up');
    expect(cabinaHero('8B').action.toKey).toBe('9B');
  });
});
