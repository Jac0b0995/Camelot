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

/** Señal de pista (Crowdreading): qué se ve, qué significa y qué hacer. */
export interface SenalCrowdreading {
  id: 'balanceo-grave' | 'frente-denso' | 'dispersion' | 'break-distraido' | 'drop-indiferente' | 'silencio-atento';
  senal: string;
  diagnostico: string;
  accion: string;
}

/** Regla de Drop basada en ITPRA (Huron): Tensión-Predicción-Reacción. */
export interface ReglaDropItpra {
  id: 'drop-itpra';
  titulo: string;
  teoria: string;
  frustra: string;
  contraste: string;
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

/** Regla de Drop ITPRA (David Huron). */
export const REGLA_DROP_ITPRA: ReglaDropItpra = {
  id: 'drop-itpra',
  titulo: 'Regla de Drop (ITPRA)',
  teoria:
    'El build-up crea tensión y el cerebro predice la resolución en I (ej. Am). El drop es la reacción a esa predicción.',
  frustra:
    'Si el build-up exigía resolver en I y aterrizas en una tonalidad distante (ej. Ebm), frustras la predicción del público.',
  contraste:
    'Cambia a la relativa (8A ↔ 8B, mismas 7 notas) o ejecuta una modulación preparada al inicio de una nueva sección: así el drop es un golpe narrativo de contraste.',
};

/** 6 señales de Crowdreading: observar, diagnosticar y actuar. */
export const SENALES_CROWDREADING: readonly SenalCrowdreading[] = [
  {
    id: 'balanceo-grave',
    senal: 'Balanceo rítmico en los pies y avance hacia el centro al caer el grave',
    diagnostico: 'Respuesta física genuina a la frecuencia y al groove',
    accion: 'Sostener el hilo armónico actual y dosificar la tensión hacia el siguiente capítulo.',
  },
  {
    id: 'frente-denso',
    senal: 'Zona frontal densa, saltos sincronizados y coros espontáneos',
    diagnostico: 'Alta confianza colectiva y máximo nivel de implicación',
    accion: 'Aprovechar la anticipación acumulada para descargar un tema clave o una resolución limpia.',
  },
  {
    id: 'dispersion',
    senal: 'Baile intenso seguido de dispersión hacia barra o salida',
    diagnostico: 'Fatiga por escalada demasiado rápida o falta de respiro',
    accion: 'No subir volumen ni BPM; descender a un groove respirable y reducir densidad rítmica.',
  },
  {
    id: 'break-distraido',
    senal: 'Conversaciones, brazos cruzados o teléfonos levantados en el break',
    diagnostico: 'Caída de tensión narrativa o estancamiento de color armónico',
    accion:
      'Reenganchar con un giro de color (A hacia B, o +2), una vocal reconocible o un emergency booster.',
  },
  {
    id: 'drop-indiferente',
    senal: 'Indiferencia ante un drop o éxito conocido',
    diagnostico: 'Techo energético previo o selección ajena al momento de la sala',
    accion: 'Reestablecer un pulso físico sencillo y reconstruir confianza en bloque sin cambios desesperados.',
  },
  {
    id: 'silencio-atento',
    senal: 'Silencio atento y cambio en la cadencia del baile tras un giro',
    diagnostico: 'La pista está siendo desafiada creativamente, no perdida',
    accion: 'Mantener la calma y observar la tendencia durante dos o tres temas antes de corregir.',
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
  /** Pasos de rueda equivalentes a un tono entero (2 semitonos). */
  deltaTonoEntero: 2,
  pitchPorSemitonoPct: 5.95,
  /** Pitch a mitad de camino entre dos tonalidades. */
  mitadCaminoPct: 3,
  explicacion:
    'Con Key Lock (Master Tempo) desactivado, ~6 % (~5,95 %) de pitch equivale a 1 semitono = +7 posiciones en Camelot (ej. +6 % convierte 8A en 3A). Un ~3 % deja el tema a mitad de camino entre dos tonalidades. +2 pasos en la rueda equivalen a un tono entero (2 semitonos).',
  advertencia:
    'Activar Key Lock congela la tonalidad al cambiar el BPM, pero el estiramiento temporal introduce artefactos en voces y transientes al superar márgenes moderados (como ±6 % en reproductores Nexus).',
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
