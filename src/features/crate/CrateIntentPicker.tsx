import type { useT } from '../../i18n/langContext'
import { INTENT_IDS, type IntentId } from './crateIntents'

type Dict = ReturnType<typeof useT>['t']

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'

/** Símbolo por intención: el estado no depende solo del color (WCAG 2.2 AA). */
const SYMBOL: Record<IntentId, string> = {
  hold: '=',
  lift: '↑',
  ease: '↓',
  color: '◐',
  boost: '+',
  contrast: '↔',
}

interface Props {
  t: Dict
  value: IntentId | null
  /** `null` desactiva la intención (se pulsa de nuevo la activa). */
  onChange: (next: IntentId | null) => void
  /** `grid` = cuadrícula 3×2 (Cabina); `wrap` = fila flexible (Estudio). */
  layout: 'grid' | 'wrap'
}

export default function CrateIntentPicker({ t, value, onChange, layout }: Props) {
  const cls = layout === 'grid' ? 'grid grid-cols-3 gap-2' : 'flex flex-wrap gap-1'
  return (
    <div role="group" aria-label={t.crate.intent.aria} className={cls}>
      {INTENT_IDS.map((id) => {
        const on = value === id
        const it = t.crate.intent.items[id]
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            aria-label={`${it.label}. ${it.hint}`}
            title={it.hint}
            onClick={() => onChange(on ? null : id)}
            className={`min-h-11 touch-manipulation rounded-xl px-2 text-sm font-semibold ${FOCUS} ${on ? 'bg-accent text-accent-ink' : 'bg-raised text-ink'}`}
          >
            <span aria-hidden="true">{SYMBOL[id]} </span>
            {it.label}
          </button>
        )
      })}
    </div>
  )
}
