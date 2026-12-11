import { memo, useMemo } from 'react'
import { formatKey } from '../../components/notation'
import { KEYS_BY_ID } from '../../data/keys24'
import { fmt } from '../../i18n/i18n'
import type { useT } from '../../i18n/langContext'
import type { KeyId, NotationMode } from '../../types'
import type { CrateTrack } from '../library/libraryTypes'
import { computeLibraryStats } from './crateEngine'
import { formatShare, toStatsView } from './crateStatsView'

type Dict = ReturnType<typeof useT>['t']

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
const KEY_BTN = `min-h-11 touch-manipulation rounded-xl bg-raised px-3 text-sm font-semibold text-ink ${FOCUS}`

interface Props {
  tracks: readonly CrateTrack[]
  mode: NotationMode
  t: Dict
  onSelect: (k: KeyId) => void
}

/** Radiografía de saturación tonal (solo Modo Estudio). Una pasada por cambio de librería. */
function CrateStats({ tracks, mode, t, onSelect }: Props) {
  const raw = useMemo(() => computeLibraryStats(tracks), [tracks])
  const v = useMemo(() => toStatsView(raw), [raw])
  const label = (k: KeyId) => formatKey(KEYS_BY_ID[k], mode).primary
  const s = t.crate.stats

  return (
    <details className="rounded-xl bg-surface text-sm text-ink-body">
      <summary className={`flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2 font-semibold text-ink ${FOCUS}`}>
        <span>{s.title}</span>
        <span className="font-normal text-ink-body">{fmt(s.summary, { total: v.total, missingKey: v.missingKey })}</span>
        {v.saturated && <span className="font-bold text-accent-text">{s.saturatedFlag}</span>}
      </summary>
      <div className="flex flex-col gap-3 px-3 pb-3">
        <ul className="flex flex-col gap-0.5">
          <li>{fmt(s.total, { total: v.total })}</li>
          <li>{fmt(s.missingKey, { count: v.missingKey })}</li>
          <li>{fmt(s.missingBpm, { count: v.missingBpm })}</li>
          <li>{v.bpmRange === null ? s.noBpm : fmt(s.bpmRange, { range: v.bpmRange })}</li>
        </ul>

        {v.rows.length > 0 && (
          <div role="group" aria-label={s.topKeys} className="flex flex-col gap-2">
            <p className="font-semibold text-ink">{s.topKeys}</p>
            <div className="flex flex-wrap gap-2">
              {v.rows.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => onSelect(r.key)}
                  aria-label={fmt(s.keyButtonAria, { key: label(r.key), count: r.count, pct: r.pct })}
                  className={KEY_BTN}
                >
                  {r.saturated ? '▲ ' : ''}
                  {fmt(s.keyButton, { key: label(r.key), count: r.count, pct: r.pct })}
                </button>
              ))}
            </div>
          </div>
        )}

        {v.saturated ? (
          <div role="status" aria-live="polite" className="flex flex-col gap-2">
            <p className="font-semibold text-ink">{s.saturatedTitle}</p>
            <p>{s.saturatedBody}</p>
            <div className="flex flex-wrap gap-2">
              {v.saturatedKeys.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => onSelect(k)}
                  aria-label={fmt(s.keyButtonAria, { key: label(k), count: raw.byKey[k], pct: formatShare(raw.byKey[k] / raw.keyed) })}
                  className={KEY_BTN}
                >
                  {fmt(s.saturatedButton, { key: label(k), pct: formatShare(raw.byKey[k] / raw.keyed) })}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p>{s.noSaturation}</p>
        )}
      </div>
    </details>
  )
}

export default memo(CrateStats)
