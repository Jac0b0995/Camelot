import type { KeyId, Mode } from '../../types';
import { CADENCES, MODES } from '../../data/harmony';
import type { CadenceId, HarmonicFunction, ModeId } from '../../data/harmony';
import { idOf, parseKeyId, pitchClass } from '../../data/theory/pitch';
import { scalePitchClasses } from '../../data/theory/scales';
import { semitoneInterval, sharedNotes, spellKey } from '../../data/theory/keyMath';

const mod12 = (x: number): number => ((x % 12) + 12) % 12;

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

// Berklee/ABRSM: S = ii/IV (iv); iii/vi (III/VI) son sustitutos de tónica y destino de cadencia rota.
const MAJOR_FUNCTIONS: HarmonicFunction[] = ['T', 'S', 'T', 'S', 'D', 'T', 'D'];
// Menor natural: v = D débil, VII = subtónica (D débil, sin sensible), III/VI = T (destino alterno).
const MINOR_FUNCTIONS: HarmonicFunction[] = ['T', 'S', 'T', 'S', 'D', 'T', 'D'];

/** KeyId cuya tónica tiene ese pitch class y el modo dado. */
function keyFromPc(pc: number, mode: Mode): KeyId {
  const majorPc = mode === 'major' ? pc : pc + 3;
  return idOf(8 + mod12(majorPc * 7), mode);
}

function tonicName(id: KeyId): string {
  return spellKey(id, 'mik').split(' ')[0];
}

/** Deletrea la escala: cada grado usa la letra siguiente, la alteración sale del pitch class. */
function spellScale(tonic: string, pcs: number[]): string[] {
  const start = LETTERS.indexOf(tonic[0]);
  return pcs.map((pc, i) => {
    const li = (start + i) % 7;
    const diff = ((pc - LETTER_PC[li] + 6 + 12) % 12) - 6;
    const acc = diff === 0 ? '' : diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff);
    return `${LETTERS[li]}${acc}`;
  });
}

export type TriadQuality = 'major' | 'minor' | 'dim';

export interface Triad {
  degree: number;
  roman: string;
  chord: string;
  rootPc: number;
  quality: TriadQuality;
  function: HarmonicFunction;
}

function buildTriad(
  pcs: number[],
  names: string[],
  i: number,
  funcs: HarmonicFunction[],
): Triad {
  const third = mod12(pcs[(i + 2) % 7] - pcs[i]);
  const fifth = mod12(pcs[(i + 4) % 7] - pcs[i]);
  const quality: TriadQuality =
    third === 4 && fifth === 7 ? 'major' : third === 3 && fifth === 6 ? 'dim' : 'minor';
  const roman = quality === 'major' ? ROMAN[i] : ROMAN[i].toLowerCase() + (quality === 'dim' ? '°' : '');
  const suffix = quality === 'major' ? '' : quality === 'minor' ? 'm' : 'dim';
  return {
    degree: i + 1,
    roman,
    chord: `${names[i]}${suffix}`,
    rootPc: pcs[i],
    quality,
    function: funcs[i],
  };
}

function triadsFrom(pcs: number[], names: string[], funcs: HarmonicFunction[]): Triad[] {
  return pcs.map((_, i) => buildTriad(pcs, names, i, funcs));
}

/** 7 tríadas diatónicas (mayor, o menor natural) con romano, cualidad y función. */
export function getDiatonicTriads(keyId: KeyId): Triad[] {
  const pcs = scalePitchClasses(keyId);
  const funcs = parseKeyId(keyId).mode === 'major' ? MAJOR_FUNCTIONS : MINOR_FUNCTIONS;
  return triadsFrom(pcs, spellScale(tonicName(keyId), pcs), funcs);
}

export interface MinorScale {
  pcs: number[];
  notes: string[];
}

export interface AlteredNote {
  degree: number;
  from: string;
  to: string;
}

export interface MinorVariants {
  minorKeyId: KeyId;
  natural: MinorScale;
  harmonic: MinorScale & { altered: AlteredNote[] };
  melodic: MinorScale & { altered: AlteredNote[] };
  dominant: {
    natural: { roman: string; chord: string };
    harmonic: { roman: string; chord: string; seventh: string };
    melodic: { roman: string; chord: string };
  };
}

/** Variantes de la menor (la propia, o la relativa menor si entra una mayor). */
export function getMinorVariants(keyId: KeyId): MinorVariants {
  const { n } = parseKeyId(keyId);
  const minorKeyId = idOf(n, 'minor');
  const tonic = tonicName(minorKeyId);
  const natPcs = scalePitchClasses(minorKeyId);
  const natNotes = spellScale(tonic, natPcs);

  const variant = (raise: number[]) => {
    const pcs = natPcs.map((pc, i) => (raise.includes(i) ? (pc + 1) % 12 : pc));
    const notes = spellScale(tonic, pcs);
    const altered = raise.map((i) => ({ degree: i + 1, from: natNotes[i], to: notes[i] }));
    return { pcs, notes, altered, triads: triadsFrom(pcs, notes, MINOR_FUNCTIONS) };
  };
  const harmonic = variant([6]);
  const melodic = variant([5, 6]);
  const natTriads = triadsFrom(natPcs, natNotes, MINOR_FUNCTIONS);

  return {
    minorKeyId,
    natural: { pcs: natPcs, notes: natNotes },
    harmonic: { pcs: harmonic.pcs, notes: harmonic.notes, altered: harmonic.altered },
    melodic: { pcs: melodic.pcs, notes: melodic.notes, altered: melodic.altered },
    dominant: {
      natural: { roman: natTriads[4].roman, chord: natTriads[4].chord },
      harmonic: {
        roman: harmonic.triads[4].roman,
        chord: harmonic.triads[4].chord,
        seventh: `${harmonic.triads[4].chord}7`,
      },
      melodic: { roman: melodic.triads[4].roman, chord: melodic.triads[4].chord },
    },
  };
}

export interface CadenceChords {
  id: CadenceId;
  name: string;
  formula: string;
  abrsm: string | null;
  romans: [string, string];
  chords: [string, string];
}

/** Pares de acordes reales de las 4 cadencias. En menor, V sale de la armónica (mayor). */
export function getCadencesForKey(keyId: KeyId): CadenceChords[] {
  const isMajor = parseKeyId(keyId).mode === 'major';
  const base = getDiatonicTriads(keyId);
  const dom = isMajor ? base[4] : triadsFrom(
    getMinorVariants(keyId).harmonic.pcs,
    getMinorVariants(keyId).harmonic.notes,
    MINOR_FUNCTIONS,
  )[4];
  const [I, IV, VI] = [base[0], base[3], base[5]];
  const pairs: Record<CadenceId, [typeof I, typeof I]> = {
    authentic: [dom, I],
    plagal: [IV, I],
    half: [I, dom],
    deceptive: [dom, VI],
  };
  return (['authentic', 'plagal', 'half', 'deceptive'] as CadenceId[]).map((id) => {
    const [a, b] = pairs[id];
    return {
      id,
      name: CADENCES[id].name,
      formula: CADENCES[id].formula,
      abrsm: CADENCES[id].abrsm,
      romans: [a.roman, b.roman],
      chords: [a.chord, b.chord],
    };
  });
}

export interface ModeResult {
  mode: ModeId;
  tonic: string;
  pcs: number[];
  notes: string[];
  characteristic: { degree: number; note: string; label: string };
  parentKeyId: KeyId;
  parentName: string;
}

/** Modo sobre la tónica de `keyId`; devuelve la tonalidad mayor Camelot con la misma armadura. */
export function getModeInfo(keyId: KeyId, mode: ModeId): ModeResult {
  const info = MODES[mode];
  const pc = pitchClass(keyId);
  const tonic = tonicName(keyId);
  const pcs = info.steps.map((s) => (pc + s) % 12);
  const notes = spellScale(tonic, pcs);
  const parentPc = ((pc - info.parentOffset) % 12 + 12) % 12;
  const parentKeyId = keyFromPc(parentPc, 'major');
  return {
    mode,
    tonic,
    pcs,
    notes,
    characteristic: {
      degree: info.characteristicDegree,
      note: notes[info.characteristicDegree - 1],
      label: info.characteristicLabel,
    },
    parentKeyId,
    parentName: spellKey(parentKeyId),
  };
}

export type StepRelation = 'tonic' | 'diatonic' | 'borrowed' | 'chromatic';

export interface StepAnalysis {
  relation: StepRelation;
  roman: string;
  function: HarmonicFunction | null;
  semitones: number;
  sharedNotes: number;
}

const CHROMATIC_ROMAN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♭V', 'V', '♭VI', 'VI', '♭VII', 'VII'];

/**
 * Relación de un paso respecto a la tónica inicial. Orden estricto:
 * tonic → diatonic (tónica y cualidad coinciden con un acorde de la raíz) →
 * borrowed (acorde del modo paralelo) → chromatic.
 */
export function analyzeProgressionStep(rootKeyId: KeyId, stepKeyId: KeyId): StepAnalysis {
  const semitones = semitoneInterval(rootKeyId, stepKeyId);
  const shared = sharedNotes(rootKeyId, stepKeyId);
  const root = parseKeyId(rootKeyId);
  const step = parseKeyId(stepKeyId);

  if (rootKeyId === stepKeyId) {
    return {
      relation: 'tonic',
      roman: root.mode === 'major' ? 'I' : 'i',
      function: 'T',
      semitones,
      sharedNotes: shared,
    };
  }

  const stepPc = pitchClass(stepKeyId);
  const quality: TriadQuality = step.mode === 'major' ? 'major' : 'minor';
  const match = (t: Triad) => t.rootPc === stepPc && t.quality === quality;

  const diatonic = getDiatonicTriads(rootKeyId).find(match);
  if (diatonic) {
    return { relation: 'diatonic', roman: diatonic.roman, function: diatonic.function, semitones, sharedNotes: shared };
  }

  const parallel = keyFromPc(pitchClass(rootKeyId), root.mode === 'major' ? 'minor' : 'major');
  const borrowed = getDiatonicTriads(parallel).find(match);
  if (borrowed) {
    return { relation: 'borrowed', roman: borrowed.roman, function: borrowed.function, semitones, sharedNotes: shared };
  }

  const base = CHROMATIC_ROMAN[semitones];
  return {
    relation: 'chromatic',
    roman: quality === 'minor' ? base.toLowerCase() : base,
    function: null,
    semitones,
    sharedNotes: shared,
  };
}
