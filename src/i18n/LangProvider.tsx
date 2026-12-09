import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { storageService } from '../services/storageService'
import { LangContext } from './langContext'
import { DICTS, LANG_STORAGE_KEY, otherLang, resolveLang, type Lang } from './i18n'

export default function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() =>
    resolveLang(storageService.get<string>(LANG_STORAGE_KEY), navigator.language),
  )

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const value = useMemo(
    () => ({
      lang,
      t: DICTS[lang],
      toggleLang: () => {
        const next = otherLang(lang)
        setLang(next)
        storageService.set(LANG_STORAGE_KEY, next)
      },
    }),
    [lang],
  )

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}
