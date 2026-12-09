import type { KeyId, Mode } from '../types';
import { semitoneInterval, sharedNotes } from './theory/keyMath';
import { idOf, parseKeyId } from './theory/pitch';

export type MoveId =
  | 'same'
  | 'relative'
  | 'fifth-up'
  | 'fifth-down'
  | 'diagonal-up'
  | 'diagonal-down'
  | 'energy-boost'
  | 'parallel'
  | 'pay-attention'
  | 'jaws';

export type RiskLevel = 'safe' | 'medium' | 'high';

export interface MixMove {
  id: MoveId;
  label: string;
  /** Pasos en la rueda Camelot. 'parallel': +3 si A->B, -3 si B->A. */
  delta: number | 'parallel';
  /** true si cambia la letra (A <-> B). */
  flipsLetter: boolean;
  emotion: string;
  eqTechnique: string;
}

export interface AppliedMove {
  move: MixMove;
  from: KeyId;
  toKey: KeyId;
  sharedNotes: number;
  semitoneInterval: number;
  riskLevel: RiskLevel;
}

export const MIX_MOVES: readonly MixMove[] = [
  {
    id: 'same',
    label: 'Misma tonalidad',
    delta: 0,
    flipsLetter: false,
    emotion: 'Continuidad total: el ambiente no cambia, solo avanza.',
    eqTechnique: 'Mezcla larga; recorta graves de la entrante y cruza los bajos con cuidado.',
  },
  {
    id: 'relative',
    label: 'Relativa Mayor/Menor',
    delta: 0,
    flipsLetter: true,
    emotion: 'De A a B se abre la luz y sube la euforia; de B a A se oscurece y se profundiza.',
    eqTechnique: 'Mismas notas: mezcla suave y, si hace falta, atenúa medios para que cambie el color.',
  },
  {
    id: 'fifth-up',
    label: 'Subida por quinta',
    delta: 1,
    flipsLetter: false,
    emotion: 'Sube la energía de forma natural, con sensación de avance.',
    eqTechnique: 'Cruza graves en un compás y abre los agudos de la entrante poco a poco.',
  },
  {
    id: 'fifth-down',
    label: 'Bajada por quinta',
    delta: -1,
    flipsLetter: false,
    emotion: 'Relaja la tensión y suaviza el ambiente sin perder el flujo.',
    eqTechnique: 'Filtro pasa-altos en la saliente y entrada gradual de los graves nuevos.',
  },
  {
    id: 'diagonal-up',
    label: 'Diagonal ascendente',
    delta: 1,
    flipsLetter: true,
    emotion: 'Sube la energía y cambia el color emocional a la vez.',
    eqTechnique: 'Mezcla corta con cortes de graves marcados; cuida los medios de voces y pads.',
  },
  {
    id: 'diagonal-down',
    label: 'Diagonal descendente',
    delta: -1,
    flipsLetter: true,
    emotion: 'Baja la energía y vira el ánimo hacia otro matiz.',
    eqTechnique: 'Quita medios a la saliente y deja entrar la nueva pista por los graves.',
  },
  {
    id: 'energy-boost',
    label: 'Energy Boost (+1 tono)',
    delta: 2,
    flipsLetter: false,
    emotion: 'Golpe de energía muy marcado: ideal para momentos clave.',
    eqTechnique: 'Hazlo en un break o corte seco; grave de la entrante sin solaparse con el de la saliente.',
  },
  {
    id: 'parallel',
    label: 'Paralela / Intercambio modal',
    delta: 'parallel',
    flipsLetter: true,
    emotion: 'Misma tónica, otro carácter: de menor a mayor ilumina, de mayor a menor ensombrece.',
    eqTechnique: 'Usa un pasaje sin melodía (percusión o bajo solo) para que el cambio no choque.',
  },
  {
    id: 'pay-attention',
    label: 'Tercera menor ascendente (Pay Attention Mix)',
    delta: -3,
    flipsLetter: false,
    emotion: 'Giro inesperado que llama la atención del público.',
    eqTechnique: 'Entrada con acapella, efectos o solo percusión; evita solapar líneas de bajo.',
  },
  {
    id: 'jaws',
    label: 'Modulación cromática +1 semitono (Jaws Mix)',
    delta: 7,
    flipsLetter: false,
    emotion: 'Tensión creciente tipo "tiburón": el cambio se siente y se nota.',
    eqTechnique: 'Sube el pitch ~6 % sin Key Lock (= +1 semitono) de forma gradual o corta en seco; usa pocas capas melódicas.',
  },
];

/** Riesgo según notas compartidas: >=6 seguro, 4-5 medio, <=3 alto. */
export function riskFromShared(shared: number): RiskLevel {
  if (shared >= 6) return 'safe';
  if (shared >= 4) return 'medium';
  return 'high';
}

export function applyMove(from: KeyId, move: MixMove): AppliedMove {
  const { n, mode } = parseKeyId(from);
  const delta = move.delta === 'parallel' ? (mode === 'minor' ? 3 : -3) : move.delta;
  const toMode: Mode = move.flipsLetter ? (mode === 'major' ? 'minor' : 'major') : mode;
  const toKey = idOf(n + delta, toMode);
  const shared = sharedNotes(from, toKey);
  return {
    move,
    from,
    toKey,
    sharedNotes: shared,
    semitoneInterval: semitoneInterval(from, toKey),
    riskLevel: riskFromShared(shared),
  };
}

export function getMovesForKey(from: KeyId): AppliedMove[] {
  return MIX_MOVES.map((m) => applyMove(from, m));
}
