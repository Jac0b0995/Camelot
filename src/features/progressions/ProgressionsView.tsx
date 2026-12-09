import { useState } from 'react'
import { formatKey } from '../../components/notation'
import { KEYS_BY_ID } from '../../data/keys24'
import { PROGRESSIONS } from '../../data/progressions'
import type { NotationMode } from '../../types'
import EnergyCurve from './EnergyCurve'
import { stepBadge } from './progressionContext'
import { DIFFICULTY_LABEL, FILTROS, filtrarProgresiones, type Filtro } from './progressionsFilter'

interface Props {
  mode: NotationMode
  onOpenStep: (progId: string, idx: number) => void
}

export default function ProgressionsView({ mode, onOpenStep }: Props) {
  const [filtro, setFiltro] = useState<Filtro>('all')
  const lista = filtrarProgresiones(PROGRESSIONS, filtro)

  return (
    <section className="flex w-full max-w-3xl flex-col gap-3" aria-label="Progresiones">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por dificultad">
        {FILTROS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFiltro(f.value)}
            aria-pressed={filtro === f.value}
            className={`min-h-11 flex-1 rounded-xl px-3 font-semibold ${filtro === f.value ? 'bg-accent text-accent-ink' : 'bg-raised text-ink-body'}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <p className="text-sm text-ink-mute">
        {lista.length} de {PROGRESSIONS.length}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {lista.map((p) => (
          <article key={p.id} className="flex min-w-0 flex-col gap-2 rounded-xl bg-surface p-4">
            <h2 className="break-words text-lg font-bold text-ink">{p.name}</h2>
            <p className="text-sm text-accent-text">
              {p.mood} · {p.durationMin} min · {DIFFICULTY_LABEL[p.difficulty]}
            </p>
            <p className="text-sm text-ink-soft">{p.description}</p>
            <EnergyCurve progression={p} />
            <div className="flex flex-wrap gap-2">
              {p.steps.map((s, i) => {
                const label = formatKey(KEYS_BY_ID[s.key], mode)
                const badge = stepBadge(p.steps[0].key, s.key)
                return (
                  <button
                    key={i}
                    onClick={() => onOpenStep(p.id, i)}
                    className="flex min-h-11 min-w-11 flex-col items-center justify-center rounded-xl bg-raised px-3 py-1 text-ink-body active:bg-raised-hover"
                  >
                    <span className="text-sm font-semibold">{label.primary}</span>
                    {label.secondary && <span className="text-xs text-ink-soft">{label.secondary}</span>}
                    <span className="text-xs text-accent-text">{badge.text}</span>
                    <span className="text-xs text-ink-soft">⚡{s.energy}</span>
                  </button>
                )
              })}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
