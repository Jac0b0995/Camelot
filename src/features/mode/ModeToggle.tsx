import { useT } from '../../i18n/langContext'
import { APP_MODES, type AppMode } from './appMode'

interface Props {
  appMode: AppMode
  onChange: (m: AppMode) => void
}

export default function ModeToggle({ appMode, onChange }: Props) {
  const { t } = useT()
  return (
    <div role="radiogroup" aria-label={t.mode.aria} className="grid w-full max-w-3xl grid-cols-2 gap-2">
      {APP_MODES.map((m) => {
        const selected = m === appMode
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(m)}
            className={`min-h-11 touch-manipulation rounded-xl px-3 py-2 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              selected ? 'bg-accent text-accent-ink' : 'bg-surface text-ink hover:bg-raised'
            }`}
          >
            <span className="block text-sm font-bold">{t.mode[m].label}</span>
            <span className={`block truncate text-[11px] ${selected ? 'text-accent-sub' : 'text-ink-mute'}`}>
              {t.mode[m].hint}
            </span>
          </button>
        )
      })}
    </div>
  )
}
