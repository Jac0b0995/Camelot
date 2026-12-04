import type { KeyData, KeyId, KeyPath, Mode } from '../types';

// Datos base: [número Camelot, modo, inglés, español, alteraciones, mood]
type Row = [number, Mode, string, string, string, string];

const ROWS: Row[] = [
  [1, 'minor', 'Ab minor', 'La♭ menor', '7♭ (o 5♯ como G♯m)', 'Oscuro y profundo'],
  [2, 'minor', 'Eb minor', 'Mi♭ menor', '6♭', 'Tenso e hipnótico'],
  [3, 'minor', 'Bb minor', 'Si♭ menor', '5♭', 'Sombrío y elegante'],
  [4, 'minor', 'F minor', 'Fa menor', '4♭', 'Intenso y dramático'],
  [5, 'minor', 'C minor', 'Do menor', '3♭', 'Serio y poderoso'],
  [6, 'minor', 'G minor', 'Sol menor', '2♭', 'Melancólico y cálido'],
  [7, 'minor', 'D minor', 'Re menor', '1♭', 'Emotivo y nostálgico'],
  [8, 'minor', 'A minor', 'La menor', 'Sin alteraciones', 'Neutro y versátil'],
  [9, 'minor', 'E minor', 'Mi menor', '1♯', 'Melódico y soñador'],
  [10, 'minor', 'B minor', 'Si menor', '2♯', 'Emocional y contenido'],
  [11, 'minor', 'F# minor', 'Fa♯ menor', '3♯', 'Misterioso y envolvente'],
  [12, 'minor', 'C# minor', 'Do♯ menor', '4♯', 'Frío y futurista'],
  [1, 'major', 'B major', 'Si mayor', '5♯', 'Brillante y abierto'],
  [2, 'major', 'F# major', 'Fa♯ mayor', '6♯', 'Luminoso y expansivo'],
  [3, 'major', 'Db major', 'Re♭ mayor', '5♭', 'Cálido y suave'],
  [4, 'major', 'Ab major', 'La♭ mayor', '4♭', 'Soul y esperanzador'],
  [5, 'major', 'Eb major', 'Mi♭ mayor', '3♭', 'Festivo y redondo'],
  [6, 'major', 'Bb major', 'Si♭ mayor', '2♭', 'Optimista y fluido'],
  [7, 'major', 'F major', 'Fa mayor', '1♭', 'Alegre y relajado'],
  [8, 'major', 'C major', 'Do mayor', 'Sin alteraciones', 'Limpio y directo'],
  [9, 'major', 'G major', 'Sol mayor', '1♯', 'Brillante y bailable'],
  [10, 'major', 'D major', 'Re mayor', '2♯', 'Enérgico y triunfal'],
  [11, 'major', 'A major', 'La mayor', '3♯', 'Euforia y energía alta'],
  [12, 'major', 'E major', 'Mi mayor', '4♯', 'Explosivo y vibrante'],
];

const TIPS: Record<Mode, string[]> = {
  major: [
    'Mezcla largas (16–32 compases) para mantener el ambiente festivo.',
    'Recorta graves de la pista entrante (low EQ) antes de soltar el bombo.',
    'Realza medios-altos en la pista entrante para dar brillo sin saturar.',
  ],
  minor: [
    'Mezcla con cortes de graves graduales: las líneas de bajo menores chocan fácil.',
    'Usa filtro pasa-altos en la pista saliente para dejar espacio al nuevo groove.',
    'Cuida los medios: atenúa voces/pads de la pista que sale al entrar la nueva.',
  ],
};

// Posición circular 1–12
const wrap = (n: number): number => ((((n - 1) % 12) + 12) % 12) + 1;

const idOf = (n: number, mode: Mode): KeyId => `${wrap(n)}${mode === 'major' ? 'B' : 'A'}` as KeyId;

function buildPaths(n: number, mode: Mode): Record<'up' | 'continue' | 'down' | 'jump', KeyPath> {
  const other: Mode = mode === 'major' ? 'minor' : 'major';
  return {
    up: {
      type: 'up',
      to: idOf(n + 1, mode),
      label: '↑ Energía +',
      effect: 'Sube la tensión un nivel: la pista gana energía de forma natural.',
    },
    continue: {
      type: 'continue',
      to: idOf(n, other),
      label: '↔ Continuar',
      effect: 'Relativo mayor/menor: mismas notas, cambia el color emocional sin romper el flujo.',
    },
    down: {
      type: 'down',
      to: idOf(n - 1, mode),
      label: '↓ Energía -',
      effect: 'Baja la tensión un nivel: ideal para relajar la pista.',
    },
    jump: {
      type: 'jump',
      to: idOf(n + 2, mode),
      label: '⚡ Salto',
      effect: 'Sube dos pasos: golpe de energía marcado, úsalo en momentos clave.',
    },
  };
}

export const KEYS_24: KeyData[] = ROWS.map(([n, mode, en, es, acc, mood]) => ({
  id: idOf(n, mode),
  mode,
  classicEn: en,
  classicEs: es,
  // Open Key: 8B (Do mayor) = 1d, 8A (La menor) = 1m
  openKey: `${wrap(n + 5)}${mode === 'major' ? 'd' : 'm'}`,
  accidentals: acc,
  mood,
  paths: buildPaths(n, mode),
  tips: TIPS[mode],
}));

export const KEYS_BY_ID: Record<KeyId, KeyData> = Object.fromEntries(
  KEYS_24.map((k) => [k.id, k]),
) as Record<KeyId, KeyData>;
