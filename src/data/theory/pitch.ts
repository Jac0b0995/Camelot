import type { KeyId, Mode } from '../../types';

/** Posición circular 1–12 (Camelot). */
export const wrap = (n: number): number => ((((n - 1) % 12) + 12) % 12) + 1;

export const idOf = (n: number, mode: Mode): KeyId =>
  `${wrap(n)}${mode === 'major' ? 'B' : 'A'}` as KeyId;

/** Descompone un KeyId en número Camelot (1–12) y modo. */
export function parseKeyId(id: KeyId): { n: number; mode: Mode } {
  const n = parseInt(id, 10);
  return { n, mode: id.endsWith('B') ? 'major' : 'minor' };
}

const mod12 = (x: number): number => ((x % 12) + 12) % 12;

/** Pitch class de la tónica (Do = 0). 8B = Do; nA = tónica(nB) - 3. */
export function pitchClass(id: KeyId): number {
  const { n, mode } = parseKeyId(id);
  // Cada paso del círculo Camelot = una quinta (7 semitonos)
  const major = mod12((n - 8) * 7);
  return mode === 'major' ? major : mod12(major - 3);
}
