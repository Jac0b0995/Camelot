import type { Difficulty, KeyId, Progression } from '../types';
import { KEYS_BY_ID } from './keys24';

type Raw = [string, string, string, string, number, Difficulty, [KeyId, number][]];

const RAW: Raw[] = [
  ['amanecer', 'Amanecer', 'Subida gradual y constante, ideal para abrir la noche.', 'Esperanzador', 20, 'easy',
    [['8A', 2], ['9A', 3], ['10A', 5], ['11A', 6], ['12A', 8]]],
  ['fiesta-explosiva', 'Fiesta explosiva', 'Escalada mayor hasta el punto más alto de la pista.', 'Euforia', 25, 'easy',
    [['8B', 3], ['9B', 4], ['10B', 6], ['11B', 8], ['12B', 10]]],
  ['montana-rusa', 'Montaña rusa emocional', 'Alterna menor y mayor para jugar con el ánimo del público.', 'Emotivo', 30, 'medium',
    [['5A', 3], ['6A', 4], ['6B', 6], ['7B', 7], ['8B', 9]]],
  ['descenso-calma', 'Descenso a la calma', 'Baja la energía poco a poco para cerrar o relajar.', 'Relajado', 20, 'easy',
    [['12B', 9], ['11B', 7], ['10B', 6], ['9B', 4], ['8B', 2]]],
  ['viaje-oscuro', 'Viaje oscuro', 'Recorrido en tonalidades menores, tenso e hipnótico.', 'Oscuro', 25, 'medium',
    [['1A', 4], ['3A', 6], ['4A', 7], ['5A', 9]]],
  ['cambio-de-color', 'Cambio de color', 'Cruza entre relativos mayor/menor sin romper el flujo.', 'Cambiante', 30, 'medium',
    [['8A', 3], ['8B', 5], ['9B', 6], ['9A', 5], ['10A', 7]]],
  ['golpe-de-energia', 'Golpe de energía', 'Usa saltos de dos pasos para momentos clave.', 'Intenso', 20, 'hard',
    [['4B', 3], ['6B', 5], ['7B', 6], ['9B', 9]]],
  ['ola-nocturna', 'Ola nocturna', 'Sube y baja en oleadas combinando ambos modos.', 'Envolvente', 35, 'hard',
    [['10A', 4], ['11A', 6], ['10A', 4], ['10B', 5], ['11B', 7], ['11A', 8]]],
];

const PATH_TYPES = ['up', 'continue', 'down', 'jump'] as const;

function validate(list: Progression[]): void {
  if (list.length !== 8) throw new Error(`progressions: se esperaban 8, hay ${list.length}`);
  const ids = new Set<string>();
  for (const p of list) {
    if (ids.has(p.id)) throw new Error(`progressions: id duplicado ${p.id}`);
    ids.add(p.id);
    if (p.steps.length < 2) throw new Error(`${p.id}: necesita al menos 2 pasos`);
    p.steps.forEach((s, i) => {
      if (!KEYS_BY_ID[s.key]) throw new Error(`${p.id}: ID inválido ${s.key}`);
      if (s.energy < 1 || s.energy > 10) throw new Error(`${p.id}: energía fuera de 1–10 en paso ${i + 1}`);
      if (i === 0) return;
      const prev = p.steps[i - 1].key;
      const ok = PATH_TYPES.some((t) => KEYS_BY_ID[prev].paths[t].to === s.key);
      if (!ok) throw new Error(`${p.id}: ${prev} → ${s.key} no es un camino válido`);
    });
  }
}

export const PROGRESSIONS: Progression[] = RAW.map(
  ([id, name, description, mood, durationMin, difficulty, steps]) => ({
    id, name, description, mood, durationMin, difficulty,
    steps: steps.map(([key, energy]) => ({ key, energy })),
  }),
);

validate(PROGRESSIONS);

export const PROGRESSIONS_BY_ID: Record<string, Progression> = Object.fromEntries(
  PROGRESSIONS.map((p) => [p.id, p]),
);
