import type { KeyId } from '../../types';
import { parseKeyId, pitchClass } from './pitch';

export const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11] as const;
export const MINOR_NATURAL_STEPS = [0, 2, 3, 5, 7, 8, 10] as const;

/** Los 7 pitch classes de la escala (mayor o menor natural), ordenados por grado. */
export function scalePitchClasses(id: KeyId): number[] {
  const steps = parseKeyId(id).mode === 'major' ? MAJOR_STEPS : MINOR_NATURAL_STEPS;
  const root = pitchClass(id);
  return steps.map((s) => (root + s) % 12);
}
