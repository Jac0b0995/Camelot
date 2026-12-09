/** Armonía funcional, menores, cadencias y modos. Textos pedagógicos (sin datos privados). */

export type HarmonicFunction = 'T' | 'S' | 'D';
export type MinorVariantId = 'natural' | 'harmonic' | 'melodic';
export type CadenceId = 'authentic' | 'plagal' | 'half' | 'deceptive';
export type ModeId = 'dorian' | 'mixolydian' | 'lydian' | 'phrygian';

export interface HarmonicFunctionInfo {
  id: HarmonicFunction;
  name: string;
  feeling: string;
  electronicUse: string;
}

export const HARMONIC_FUNCTIONS: Record<HarmonicFunction, HarmonicFunctionInfo> = {
  T: {
    id: 'T',
    name: 'Tónica',
    feeling: 'Reposo, estabilidad, sensación de "hogar".',
    electronicUse: 'Base de intros, finales y sostén del groove; aquí la pista se siente asentada.',
  },
  S: {
    id: 'S',
    name: 'Subdominante',
    feeling: 'Movimiento suave, apertura, se aleja del reposo sin tensión fuerte.',
    electronicUse: 'Sube la expectativa en la subida de un build o en el pre-drop sin llegar al clímax.',
  },
  D: {
    id: 'D',
    name: 'Dominante',
    feeling: 'Tensión que pide resolver de vuelta a la tónica.',
    electronicUse: 'Ideal para risers y últimos compases del break antes de que entre el drop.',
  },
};

export interface MinorVariantInfo {
  id: MinorVariantId;
  name: string;
  change: string;
  effect: string;
}

export const MINOR_SCALE_VARIANTS: Record<MinorVariantId, MinorVariantInfo> = {
  natural: {
    id: 'natural',
    name: 'Menor natural (eólica)',
    change: 'Es la escala base: no se altera ningún grado.',
    effect: 'Oscura y estable; el v menor da una dominante suave, típica de techno y melodic house.',
  },
  harmonic: {
    id: 'harmonic',
    name: 'Menor armónica',
    change: 'Sube el 7.º grado medio tono; así aparece la sensible y el acorde V pasa a mayor.',
    effect: 'Tensión dramática y sabor árabe/oriental; la dominante empuja fuerte hacia la tónica.',
  },
  melodic: {
    id: 'melodic',
    name: 'Menor melódica (ascendente)',
    change: 'Sube los grados 6.º y 7.º; al bajar suele volver a la natural.',
    effect: 'Línea melódica suave y brillante, útil en leads y arpegios que suben sin saltos raros.',
  },
};

export interface CadenceInfo {
  id: CadenceId;
  name: string;
  formula: string;
  effect: string;
}

export const CADENCES: Record<CadenceId, CadenceInfo> = {
  authentic: {
    id: 'authentic',
    name: 'Auténtica',
    formula: 'V → I',
    effect: 'Cierre firme: perfecta para el aterrizaje del drop o el final de una sección.',
  },
  plagal: {
    id: 'plagal',
    name: 'Plagal',
    formula: 'IV → I',
    effect: 'Cierre suave ("amén"); sirve para bajar la energía en un outro o un break emotivo.',
  },
  half: {
    id: 'half',
    name: 'Semicadencia',
    formula: '→ V',
    effect: 'Queda abierta y en suspenso; excelente para mantener la tensión antes del drop.',
  },
  deceptive: {
    id: 'deceptive',
    name: 'Rota',
    formula: 'V → VI',
    effect: 'Sorpresa: se espera la tónica y llega otro acorde; engaña al público en un break.',
  },
};

export interface ModeInfoData {
  id: ModeId;
  name: string;
  steps: readonly number[];
  /** Semitonos que hay de la tónica del modo a la tónica de su mayor padre (hacia abajo). */
  parentOffset: number;
  /** Grado (1–7) de la nota característica. */
  characteristicDegree: number;
  characteristicLabel: string;
  mood: string;
}

export const MODES: Record<ModeId, ModeInfoData> = {
  dorian: {
    id: 'dorian',
    name: 'Dórico',
    steps: [0, 2, 3, 5, 7, 9, 10],
    parentOffset: 2,
    characteristicDegree: 6,
    characteristicLabel: '6.ª mayor',
    mood: 'Menor pero esperanzador y fluido; muy usado en house, deep y groove nocturno.',
  },
  mixolydian: {
    id: 'mixolydian',
    name: 'Mixolidio',
    steps: [0, 2, 4, 5, 7, 9, 10],
    parentOffset: 7,
    characteristicDegree: 7,
    characteristicLabel: '7.ª menor',
    mood: 'Mayor relajado y bailable, con aire de funk y festival.',
  },
  lydian: {
    id: 'lydian',
    name: 'Lidio',
    steps: [0, 2, 4, 6, 7, 9, 11],
    parentOffset: 5,
    characteristicDegree: 4,
    characteristicLabel: '4.ª aumentada',
    mood: 'Mayor luminoso y flotante, sensación de asombro y cielo abierto.',
  },
  phrygian: {
    id: 'phrygian',
    name: 'Frigio',
    steps: [0, 1, 3, 5, 7, 8, 10],
    parentOffset: 4,
    characteristicDegree: 2,
    characteristicLabel: '2.ª menor',
    mood: 'Oscuro, tenso y agresivo; ideal para techno duro y drops sombríos.',
  },
};

export const MODAL_INTERCHANGE = {
  name: 'Intercambio modal',
  description:
    'Tomar prestados acordes del modo paralelo (misma tónica, otro modo). Ej.: en Do mayor usar Fm o Ab desde Do menor.',
  effect:
    'Da un giro de color inesperado sin salir de la tónica; útil para oscurecer o iluminar un drop sin cambiar de tonalidad.',
} as const;
