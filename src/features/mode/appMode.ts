// Lógica pura del conmutador Cabina ↔ Estudio y del Wake Lock (ADR-004). Sin DOM ni red.
import type { Theme } from '../../types'

export type AppMode = 'cabina' | 'estudio'
export const APP_MODES: readonly AppMode[] = ['cabina', 'estudio']
export const APP_MODE_KEY = 'appMode'

/** Valor guardado válido; si no, Estudio (la experiencia previa). */
export function parseAppMode(raw: unknown): AppMode {
  return raw === 'cabina' ? 'cabina' : 'estudio'
}

export interface ThemeClasses {
  light: boolean
  dark: boolean
  oled: boolean
}

/** Cabina fuerza negro puro OLED (anula claro/oscuro); Estudio respeta el tema elegido. */
export function themeClasses(appMode: AppMode, theme: Theme): ThemeClasses {
  if (appMode === 'cabina') return { light: false, dark: true, oled: true }
  return { light: theme === 'light', dark: theme === 'dark', oled: false }
}

export type WakeLockStatus = 'unsupported' | 'inactive' | 'active' | 'error'
export type WakeLockAction = 'request' | 'release' | 'none'

/** Qué hacer con el bloqueo de pantalla según habilitación, visibilidad y si ya se tiene. */
export function wakeLockAction(
  enabled: boolean,
  visibility: 'visible' | 'hidden',
  held: boolean,
): WakeLockAction {
  if (!enabled) return held ? 'release' : 'none'
  // Oculta: el navegador ya lo libera solo; se vuelve a pedir al volver a ser visible.
  return visibility === 'visible' && !held ? 'request' : 'none'
}
