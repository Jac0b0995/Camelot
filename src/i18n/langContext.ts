import { createContext, useContext } from 'react'
import type { Dict } from './es'
import { DICTS, type Lang } from './i18n'

export interface LangCtx {
  lang: Lang
  t: Dict
  toggleLang: () => void
}

export const LangContext = createContext<LangCtx>({
  lang: 'es',
  t: DICTS.es,
  toggleLang: () => {},
})

/** Hook de traducción: `const { t, lang } = useT()`. */
export function useT(): LangCtx {
  return useContext(LangContext)
}
