/** Guía de Cabina y física del audio. 100 % puro y offline. */

export interface PasoGuia {
  paso: number;
  titulo: string;
  accion: string;
}

export interface ReglaBreak {
  id: 'una-melodia' | 'compas-extra' | 'bajo-compatible';
  titulo: string;
  razon: string;
}

export interface SenalEstancamiento {
  id: 'adaptacion-auditiva' | 'publico-celular' | 'techo-energetico' | 'master-reflejo';
  titulo: string;
  descripcion: string;
}

/** Protocolo de Rescate en 3 segundos. */
export const RESCATE_3S: readonly PasoGuia[] = [
  {
    paso: 1,
    titulo: 'Diagnostica en 1 segundo',
    accion: 'Escucha si el choque está en los graves (bajos) o en las melodías y vocales.',
  },
  {
    paso: 2,
    titulo: 'Corta un bajo al instante',
    accion:
      'El bajo manda la armonía. Dos bajos a la vez generan beating y cancelación de fase: baja el EQ de graves de uno.',
  },
  {
    paso: 3,
    titulo: 'Recalcula desde el track que quedó sonando',
    accion:
      'Toma los vecinos del track que sigue en el aire, nunca del que salió ni de la playlist previa. Así evitas un segundo choque.',
  },
];

/** Las 3 reglas del Break (REQ-17). */
export const REGLAS_BREAK: readonly ReglaBreak[] = [
  {
    id: 'una-melodia',
    titulo: 'Una sola melodía activa',
    razon: 'Sin el bombo desaparece el colchón rítmico y dos melodías se pisan de inmediato.',
  },
  {
    id: 'compas-extra',
    titulo: 'Un compás extra de anticipación',
    razon:
      'Retrasar la vuelta del ritmo un compás sobre el bloque esperado (16 o 32) multiplica la liberación del drop.',
  },
  {
    id: 'bajo-compatible',
    titulo: 'Bajo de retorno compatible',
    razon:
      'El bajo que entra en el drop debe pertenecer a la escala de la melodía que quedó sonando (ej. bajo en C sobre Cm, nunca Db).',
  },
];

/** Señales de estancamiento armónico (a los 20–30 min). */
export const SENALES_ESTANCAMIENTO: readonly SenalEstancamiento[] = [
  {
    id: 'adaptacion-auditiva',
    titulo: 'Adaptación auditiva',
    descripcion: 'Llevas mucho tiempo en la misma zona de la rueda y el oído ya no percibe cambio.',
  },
  {
    id: 'publico-celular',
    titulo: 'Público mirando el celular',
    descripcion: 'En el break la gente baja la atención a la pantalla en vez de esperar el drop.',
  },
  {
    id: 'techo-energetico',
    titulo: 'Drops sin reacción',
    descripcion: 'Los drops llegan pero no suben la respuesta: hay un techo energético.',
  },
  {
    id: 'master-reflejo',
    titulo: 'Subir el máster por reflejo',
    descripcion: 'Más volumen genera fatiga auditiva, no dinámica. Mejor cambia de zona armónica.',
  },
];

/** Mezcla de tonalidades lejanas en 3 pasos. */
export const MEZCLA_LEJANA: readonly PasoGuia[] = [
  {
    paso: 1,
    titulo: 'Entra sin armonía',
    accion: 'Mete solo percusión o un riff en notas compartidas.',
  },
  {
    paso: 2,
    titulo: 'Mantén cortados los graves',
    accion: 'Deja el EQ de graves del track entrante cortado mientras convive con el otro.',
  },
  {
    paso: 3,
    titulo: 'Libera en el momento justo',
    accion:
      'Suelta acordes y bajo solo cuando salga el track anterior, o con un corte seco al final de frase.',
  },
];

/** Key Lock / Master Tempo y Phrasing. */
export const KEY_LOCK = {
  /** Pasos de rueda Camelot equivalentes a 1 semitono. */
  deltaRueda: 7,
  pitchPorSemitonoPct: 5.95,
  explicacion:
    'Sin Key Lock (Master Tempo), cada ~5,95 % de pitch sube la tonalidad 1 semitono, que en la rueda Camelot es +7. Con Key Lock el tempo cambia sin mover la tonalidad.',
} as const;

/** Bloques de fraseo en compases (4/4). */
export const FRASEO_BLOQUES: readonly number[] = [8, 16, 32];
export const FRASEO_EXPLICACION =
  'La música electrónica se organiza en frases de 8, 16 y 32 compases (4/4). Cambia de track al inicio de una frase.';

/** Cambio de tempo (%) al subir `semitones` semitonos sin Key Lock. */
export function semitonesToTempoPct(semitones: number): number {
  if (!Number.isFinite(semitones)) {
    throw new RangeError('semitones debe ser un número finito');
  }
  return (Math.pow(2, semitones / 12) - 1) * 100;
}

/** Semitonos (0–11) equivalentes a `delta` pasos en la rueda Camelot. */
export function wheelDeltaToSemitones(delta: number): number {
  if (!Number.isInteger(delta)) {
    throw new RangeError('delta debe ser un entero');
  }
  return (((7 * delta) % 12) + 12) % 12;
}

/** Duración en segundos de `bars` compases a `bpm`. */
export function barsToSeconds(bpm: number, bars: number, beatsPerBar = 4): number {
  if (!Number.isFinite(bpm) || bpm <= 0) {
    throw new RangeError('bpm debe ser un número finito mayor que 0');
  }
  if (!Number.isFinite(bars) || bars < 0) {
    throw new RangeError('bars debe ser un número finito mayor o igual que 0');
  }
  if (!Number.isFinite(beatsPerBar) || beatsPerBar <= 0) {
    throw new RangeError('beatsPerBar debe ser un número finito mayor que 0');
  }
  return (bars * beatsPerBar * 60) / bpm;
}
