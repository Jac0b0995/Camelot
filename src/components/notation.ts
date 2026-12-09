import type { KeyData, NotationMode } from '../types';

export interface KeyLabel {
  primary: string;
  secondary: string;
}

/** Modos de nomenclatura; las etiquetas viven en el diccionario i18n. */
export const NOTATION_MODES: readonly NotationMode[] = ['dual', 'camelot', 'openkey', 'classic'];

export function formatKey(key: KeyData, mode: NotationMode): KeyLabel {
  switch (mode) {
    case 'camelot':
      return { primary: key.id, secondary: '' };
    case 'openkey':
      return { primary: key.openKey, secondary: '' };
    case 'classic':
      return { primary: key.classicEs, secondary: key.classicEn };
    default:
      return { primary: key.id, secondary: key.openKey };
  }
}

/** Divide "La♭ menor" → { root: "La♭", quality: "menor" } para la etiqueta central. */
export function splitCenterLabel(name: string): { root: string; quality: string } {
  const m = /^(.+) (mayor|menor|major|minor)$/.exec(name);
  return m ? { root: m[1], quality: m[2] } : { root: name, quality: '' };
}

/** Abrevia "La♭ menor" → "La♭m", "Ab major" → "Ab". */
function shortName(name: string): string {
  return name.replace(/ (menor|minor)$/, 'm').replace(/ (mayor|major)$/, '');
}

/** Variante corta para la Rueda (segmentos pequeños). Solo cambia el modo clásico. */
export function formatKeyShort(key: KeyData, mode: NotationMode): KeyLabel {
  if (mode !== 'classic') return formatKey(key, mode);
  return { primary: shortName(key.classicEs), secondary: shortName(key.classicEn) };
}
