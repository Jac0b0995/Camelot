import { RESCATE_3S, type PasoGuia } from '../../data/cabina';
import { getMovesForKey, type MoveId, type RiskLevel } from '../../data/moves';
import type { KeyId } from '../../types';

export interface MoveChip {
  moveId: MoveId;
  label: string;
  toKey: KeyId;
  /** "n/7" notas compartidas. */
  shared: string;
  emotion: string;
  eq: string;
}

export interface RiskGroup {
  risk: RiskLevel;
  title: string;
  icon: string;
  /** Texto de rango, p. ej. "6–7/7". */
  range: string;
  chips: MoveChip[];
}

const GROUPS: { risk: RiskLevel; title: string; icon: string; range: string }[] = [
  { risk: 'safe', title: 'Seguro', icon: '✓', range: '6–7/7' },
  { risk: 'medium', title: 'Medio', icon: '△', range: '4–5/7' },
  { risk: 'high', title: 'Arriesgado', icon: '⚠', range: '0–3/7' },
];

/** Los 10 movimientos desde `keyId`, agrupados por riesgo (solo grupos con chips). */
export function groupMovesByRisk(keyId: KeyId): RiskGroup[] {
  const moves = getMovesForKey(keyId);
  return GROUPS.map((g) => ({
    ...g,
    chips: moves
      .filter((m) => m.riskLevel === g.risk)
      .map((m) => ({
        moveId: m.move.id,
        label: m.move.label,
        toKey: m.toKey,
        shared: `${m.sharedNotes}/7`,
        emotion: m.move.emotion,
        eq: m.move.eqTechnique,
      })),
  })).filter((g) => g.chips.length > 0);
}

/** Solo los 5 pares enarmónicos reales del círculo de quintas. */
const ENHARMONIC_LABELS: Partial<Record<KeyId, string>> = {
  '1A': 'G♯m/A♭m',
  '2A': 'D♯m/E♭m',
  '3A': 'A♯m/B♭m',
  '2B': 'F♯/G♭',
  '3B': 'D♭/C♯',
};

export function enharmonicLabel(id: KeyId): string | null {
  return ENHARMONIC_LABELS[id] ?? null;
}

export function rescueSteps(): readonly PasoGuia[] {
  return RESCATE_3S;
}

/** Un solo chip abierto: tocar el mismo lo cierra. */
export function toggleExpanded(current: MoveId | null, id: MoveId): MoveId | null {
  return current === id ? null : id;
}

/** Orden de preferencia de la acción sugerida en Cabina (avanzar el set con seguridad). */
const HERO_PRIORITY: readonly MoveId[] = ['fifth-up', 'relative', 'diagonal-up', 'fifth-down'];

export interface CabinaHero {
  keyId: KeyId;
  /** Única acción física sugerida: siempre de riesgo seguro y hacia otra tonalidad. */
  action: MoveChip;
}

/** Los 3 datos de Cabina: tonalidad, intención (se resuelve por id en i18n) y 1 acción. */
export function cabinaHero(keyId: KeyId): CabinaHero {
  const safe = getMovesForKey(keyId).filter((m) => m.riskLevel === 'safe' && m.toKey !== keyId);
  const pick =
    HERO_PRIORITY.map((id) => safe.find((m) => m.move.id === id)).find(Boolean) ?? safe[0];
  return {
    keyId,
    action: {
      moveId: pick.move.id,
      label: pick.move.label,
      toKey: pick.toKey,
      shared: `${pick.sharedNotes}/7`,
      emotion: pick.move.emotion,
      eq: pick.move.eqTechnique,
    },
  };
}
