import { useT } from '../../i18n/langContext'

export default function LangToggle() {
  const { t, toggleLang } = useT()
  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={t.lang.toggle}
      className="min-h-11 min-w-11 touch-manipulation rounded-xl bg-surface px-3 text-sm font-bold text-ink hover:bg-raised focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      {t.lang.current}
    </button>
  )
}
