import type { KeyId } from '../../types';
import { parseKeyId, pitchClass } from './pitch';
import { scalePitchClasses } from './scales';

/** Cantidad de notas compartidas (0–7) entre las escalas de dos tonalidades. */
export function sharedNotes(a: KeyId, b: KeyId): number {
  const setB = new Set(scalePitchClasses(b));
  return scalePitchClasses(a).filter((pc) => setB.has(pc)).length;
}

/** Semitonos ascendentes (0–11) de la tónica de a a la tónica de b. */
export function semitoneInterval(a: KeyId, b: KeyId): number {
  return (((pitchClass(b) - pitchClass(a)) % 12) + 12) % 12;
}

export type SpellPreference = 'mik' | 'enharmonic';

// Convención Mixed In Key (principal): coincide con classicEn de keys24.
const MIK = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MIK_MINOR = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
// Enarmónica (secundaria): equivalente con la otra alteración.
const ENH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'Gb', 'G', 'G#', 'A', 'A#', 'B'];
const ENH_MINOR = ['C', 'Db', 'D', 'D#', 'E', 'F', 'Gb', 'G', 'G#', 'A', 'A#', 'B'];

/** Nombre clásico en inglés, p. ej. "Ab minor". */
export function spellKey(id: KeyId, preference: SpellPreference = 'mik'): string {
  const { mode } = parseKeyId(id);
  const pc = pitchClass(id);
  const table =
    preference === 'mik' ? (mode === 'major' ? MIK : MIK_MINOR) : mode === 'major' ? ENH : ENH_MINOR;
  return `${table[pc]} ${mode}`;
}
