import type { KeyData, NotationMode } from '../types';

export interface KeyLabel {
  primary: string;
  secondary: string;
}

export const NOTATION_OPTIONS: { mode: NotationMode; label: string; hint: string }[] = [
  { mode: 'dual', label: 'Doble', hint: 'Camelot + Open Key' },
  { mode: 'camelot', label: 'Camelot', hint: 'Rekordbox / Serato / VDJ' },
  { mode: 'openkey', label: 'Open Key', hint: 'Traktor' },
  { mode: 'classic', label: 'Clásica', hint: 'Teoría musical' },
];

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
