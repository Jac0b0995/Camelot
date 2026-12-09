import { useState } from 'react'
import ActiveKeyCard from '../../components/card/ActiveKeyCard'
import { formatKey } from '../../components/notation'
import Wheel from '../../components/wheel/Wheel'
import { KEYS_BY_ID } from '../../data/keys24'
import { fmt } from '../../i18n/i18n'
import { useT } from '../../i18n/langContext'
import type { KeyId, NotationMode } from '../../types'
import type { WakeLockStatus } from '../mode/appMode'
import { cabinaHero } from './cabinaViewModel'

interface Props {
  active: KeyId
  onSelect: (id: KeyId) => void
  mode: NotationMode
  wake: WakeLockStatus
}

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'

/** Modo Cabina (375 px): tonalidad + intención + 1 acción, legibles de un vistazo. */
export default function CabinaView({ active, onSelect, mode, wake }: Props) {
  const { t } = useT()
  const [more, setMore] = useState(false)
  const [rescue, setRescue] = useState(false)
  const { action } = cabinaHero(active)
  const head = formatKey(KEYS_BY_ID[active], mode)
  const target = formatKey(KEYS_BY_ID[action.toKey], mode).primary
  const move = t.moves[action.moveId]

  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <section className="rounded-2xl bg-surface p-4 text-ink">
        {/* Dato 1: tonalidad ancla. Tocarla despliega la Rueda y los demás movimientos. */}
        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          aria-expanded={more}
          aria-label={fmt(t.cabina.anchorAria, { key: head.primary })}
          className={`flex min-h-[72px] w-full touch-manipulation items-baseline gap-3 rounded-xl text-left ${FOCUS}`}
        >
          <span className="text-7xl font-extrabold leading-none text-accent-text">{head.primary}</span>
          {head.secondary && <span className="text-xl text-ink-soft">{head.secondary}</span>}
        </button>
        {/* Dato 2: intención (dirección + textura). */}
        <p className="mt-2 text-lg font-semibold leading-snug text-ink">{t.mood[active]}</p>

        {/* Dato 3: acción física con botón de 1 toque. */}
        <div className="mt-4 rounded-xl bg-raised p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{t.cabina.next}</p>
          <p className="mt-1 text-base font-bold leading-snug text-ink">{move.label}</p>
          <p className="mt-1 text-sm leading-snug text-ink-body">
            <span className="font-semibold text-ink">{t.card.eq}</span>
            {move.eq}
          </p>
          <button
            type="button"
            onClick={() => onSelect(action.toKey)}
            className={`mt-3 min-h-12 w-full touch-manipulation rounded-xl bg-accent px-3 text-lg font-extrabold text-accent-ink ${FOCUS}`}
          >
            {fmt(t.card.goTo, { key: target })}
          </button>
        </div>
      </section>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setRescue((v) => !v)}
          aria-expanded={rescue}
          className={`min-h-11 flex-1 touch-manipulation rounded-xl bg-red-600 px-3 text-sm font-bold text-white ${FOCUS}`}
        >
          {t.card.rescue}
        </button>
        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          aria-expanded={more}
          aria-label={more ? t.cabina.lessAria : t.cabina.moreAria}
          className={`min-h-11 min-w-24 touch-manipulation rounded-xl bg-raised px-4 text-sm font-bold text-ink hover:bg-raised-hover ${FOCUS}`}
        >
          {more ? t.cabina.less : t.cabina.more}
        </button>
      </div>

      {rescue && (
        <ol className="space-y-2 rounded-xl bg-raised p-3 text-sm text-ink-body">
          {t.rescue.map((p, i) => (
            <li key={p.titulo}>
              <span className="font-bold text-ink">
                {i + 1}. {p.titulo}
              </span>
              <span className="block">{p.accion}</span>
            </li>
          ))}
        </ol>
      )}

      {more && (
        <div className="flex flex-col items-center gap-4">
          <Wheel active={active} onSelect={onSelect} mode={mode} />
          <ActiveKeyCard active={active} onSelect={onSelect} mode={mode} hideRescue />
        </div>
      )}

      <p role="status" aria-live="polite" className="text-xs text-ink-soft">
        {t.wakeLock[wake]}
      </p>
    </div>
  )
}
