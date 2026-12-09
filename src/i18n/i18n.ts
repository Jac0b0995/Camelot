// Lógica i18n pura (sin DOM ni red): INV-2 / INV-3.
import { en } from './en'
import { es, type Dict } from './es'

export type Lang = 'es' | 'en'
export const LANGS: readonly Lang[] = ['es', 'en']
export const LANG_STORAGE_KEY = 'lang'

export const DICTS: Record<Lang, Dict> = { es, en }

/** Idioma guardado si es válido; si no, el del navegador (en* → en); por defecto es. */
export function resolveLang(saved: unknown, navLang?: string | null): Lang {
  if (saved === 'es' || saved === 'en') return saved
  return navLang?.toLowerCase().startsWith('en') ? 'en' : 'es'
}

export function otherLang(lang: Lang): Lang {
  return lang === 'es' ? 'en' : 'es'
}

/** Sustituye `{nombre}` por su valor; si falta el parámetro deja el marcador. */
export function fmt(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m))
}
