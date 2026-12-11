import { useMemo } from 'react'
import { formatKey } from '../../components/notation'
import { KEYS_BY_ID } from '../../data/keys24'
import { fmt } from '../../i18n/i18n'
import type { useT } from '../../i18n/langContext'
import type { KeyId, NotationMode } from '../../types'
import { safeBreaks } from './crateBreaks'
import type { LibraryStats } from './crateEngine'

type Dict = ReturnType<typeof useT>['t']

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'

interface Props {
  t: Dict
  anchor: KeyId
  mode: NotationMode
  stats: LibraryStats
  /** Máximo de tarjetas (1 en Cabina). */
  max: number
  onJump: (key: KeyId) => void
}

/** Rupturas Seguras: solo se monta con el panel abierto, así `safeBreaks` no corre en vano. */
export default function CrateBreakPanel({ t, anchor, mode, stats, max, onJump }: Props) {
  const b = t.crate.breaks
  const items = useMemo(() => safeBreaks(anchor, stats).slice(0, max), [anchor, stats, max])
  const label = (k: KeyId) => formatKey(KEYS_BY_ID[k], mode).primary
  return (
    <div role="group" aria-label={b.aria} className="flex flex-col gap-2">
      {items.map((it) => {
        const key = label(it.toKey)
        const count = it.trackCount ?? 0
        const mv = t.moves[it.moveId]
        return (
          <div key={it.moveId + it.toKey} className="flex flex-col gap-1 rounded-xl bg-surface p-3 text-sm text-ink-body">
            <p className="font-semibold text-ink">{fmt(b.target, { key })}</p>
            <p>{count > 0 ? fmt(b.tracks, { count, key }) : fmt(b.noTracks, { key })}</p>
            <p>
              <span className="font-semibold text-ink">{b.emotion}: </span>
              {mv.emotion}
            </p>
            <p>
              <span className="font-semibold text-ink">{b.eq}: </span>
              {mv.eq}
            </p>
            <p>⚠ {b.bassGuard}</p>
            <p>⚠ {b.bpmGuard}</p>
            {count > 0 && (
              <button
                type="button"
                aria-label={fmt(b.jumpAria, { key })}
                onClick={() => onJump(it.toKey)}
                className={`min-h-11 touch-manipulation rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink ${FOCUS}`}
              >
                {fmt(b.jump, { key })}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
