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
    name: 'Tónica (I, i)',
    feeling: 'Reposo y estabilidad: la sensación de "hogar".',
    electronicUse: 'Base de intros, finales y sostén del groove; aquí la pista se siente asentada.',
  },
  S: {
    id: 'S',
    name: 'Subdominante / Predominante (ii, IV; iv en menor)',
    feeling: 'Se aleja de la estabilidad y prepara la tensión; todavía no es el clímax.',
    electronicUse: 'Sube la expectativa en la subida de un build o en el pre-drop sin llegar al clímax.',
  },
  D: {
    id: 'D',
    name: 'Dominante (V, V7, vii° con sensible elevada)',
    feeling: 'Máxima tensión direccional: pide resolver de vuelta a la tónica (I).',
    electronicUse: 'Ideal para risers y últimos compases del break antes de que entre el drop.',
  },
};

/** vi (VI en menor) y III: destino alternativo de resolución; no empujan hacia la dominante como ii y IV. */
export const DESTINO_ALTERNO = {
  grados: 'vi (VI en menor) / III-7',
  explicacion:
    'Son destinos alternativos de resolución en cadencias rotas (V → vi, o V7/I → III-7). Suenan estables como la tónica, pero no impulsan hacia la dominante como sí lo hacen ii y IV.',
} as const;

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
    effect:
      'El 5.º grado es menor (ej. Em en La menor): evita la sensible y favorece un pulso circular e hipnótico, típico de techno y melodic house.',
  },
  harmonic: {
    id: 'harmonic',
    name: 'Menor armónica',
    change:
      'Eleva medio tono el 7.º grado (ej. G → G# en La menor); así aparece la sensible y el 5.º grado pasa a mayor o a séptima dominante (E o E7).',
    effect: 'Tensión dramática y sabor árabe/oriental; la dominante tiene fuerte atracción direccional hacia la tónica.',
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
  /** Nombre ABRSM en inglés (null si ABRSM no usa uno propio aquí). */
  abrsm: string | null;
  effect: string;
}

/** Regla común a todas las cadencias (ABRSM). */
export const CADENCE_RULE =
  'Una cadencia solo ocurre al cierre de un pensamiento musical, en un reposo o pausa. En menor, localiza primero la sensible elevada para identificar el grado dominante.';

export const CADENCES: Record<CadenceId, CadenceInfo> = {
  authentic: {
    id: 'authentic',
    name: 'Auténtica (perfecta)',
    formula: 'V → I',
    abrsm: 'perfect cadence',
    effect: 'Cierre firme: perfecta para el aterrizaje del drop o el final de una sección.',
  },
  plagal: {
    id: 'plagal',
    name: 'Plagal',
    formula: 'IV → I',
    abrsm: null,
    effect: 'Cierre suave ("amén"); sirve para bajar la energía en un outro o un break emotivo.',
  },
  half: {
    id: 'half',
    name: 'Semicadencia (imperfecta)',
    formula: '→ V',
    abrsm: 'imperfect cadence',
    effect: 'Queda abierta y en suspenso; excelente para mantener la tensión antes del drop.',
  },
  deceptive: {
    id: 'deceptive',
    name: 'Rota (interrumpida)',
    formula: 'V → vi (VI en menor)',
    abrsm: 'interrupted cadence',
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
