import type { ReactNode } from 'react'
import { fmt } from '../../i18n/i18n'
import CrateIntentPicker from './CrateIntentPicker'
import type { IntentId } from './crateIntents'
import type { useT } from '../../i18n/langContext'
import type { HarmonicLevel, SortBy } from './crateEngine'
import type { BpmMode, StudioFilterState } from './crateFilterState'
import type { PlaylistInfo } from './crateEngine'

type Dict = ReturnType<typeof useT>['t']

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
const FIELD = `min-h-11 rounded-xl bg-raised px-3 text-sm text-ink ${FOCUS}`
const SEG = `min-h-11 touch-manipulation rounded-xl px-3 text-sm font-semibold ${FOCUS}`
const LBL = 'text-xs font-semibold text-ink-body'

interface Props {
  t: Dict
  value: StudioFilterState
  onChange: (patch: Partial<StudioFilterState>) => void
  /** Cambia el texto de «BPM ref» tecleado (no pisa lo que escribe el usuario). */
  onRefText: (text: string) => void
  onClearRef: () => void
  onReset: () => void
  isDefault: boolean
  playlists: readonly PlaylistInfo[]
  noneCount: number
  /** Valor de playlist ya saneado (nunca apunta a una playlist inexistente). */
  playlistVal: string
  onPlaylist: (value: string) => void
  scopeToggle: ReactNode
  intent: IntentId | null
  onIntent: (next: IntentId | null) => void
}

const LEVELS: readonly HarmonicLevel[] = ['all', 'compatible', 'extended', 'exact']
const BPM_MODES: readonly BpmMode[] = ['off', 'pct', 'range']
const SORTS: readonly SortBy[] = ['harmonic', 'bpm', 'title', 'artist']

export default function CrateFilters({
  t,
  value,
  onChange,
  onRefText,
  onClearRef,
  onReset,
  isDefault,
  playlists,
  noneCount,
  playlistVal,
  onPlaylist,
  scopeToggle,
  intent,
  onIntent,
}: Props) {
  const f = t.crate.filters
  const bpmLabel: Record<BpmMode, string> = { off: f.bpmOff, pct: f.bpmPct, range: f.bpmRange }
  const Seg = <K extends string>(
    name: string,
    items: readonly K[],
    current: K,
    label: (k: K) => string,
    set: (k: K) => void,
  ) => (
    <div role="group" aria-label={name} className="flex flex-wrap gap-1">
      {items.map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={current === k}
          onClick={() => set(k)}
          className={`${SEG} ${current === k ? 'bg-accent text-accent-ink' : 'bg-raised text-ink'}`}
        >
          {label(k)}
        </button>
      ))}
    </div>
  )

  return (
    <div role="group" aria-label={f.aria} className="flex flex-col gap-3 rounded-xl bg-surface p-3">
      <div className="flex flex-col gap-1">
        <span className={LBL}>{f.harmonic}</span>
        {Seg(f.harmonic, LEVELS, value.harmonic, (k) => f[k], (k) => onChange({ harmonic: k }))}
      </div>

      <div className="flex flex-col gap-1">
        <span className={LBL}>{t.crate.intent.title}</span>
        <CrateIntentPicker t={t} value={intent} onChange={onIntent} layout="wrap" />
        {intent !== null && <p className="text-xs text-ink-soft">{t.crate.intent.studioNote}</p>}
      </div>

      <div className="flex flex-col gap-1">
        <span className={LBL}>{f.bpm}</span>
        {Seg(f.bpm, BPM_MODES, value.bpmMode, (k) => bpmLabel[k], (k) => onChange({ bpmMode: k }))}
        {value.bpmMode === 'pct' && (
          <div className="flex items-end gap-2">
            <label className="flex flex-col gap-1">
              <span className={LBL}>{f.refBpm}</span>
              <input
                type="text"
                inputMode="decimal"
                value={value.refText}
                onChange={(e) => onRefText(e.target.value)}
                className={`${FIELD} w-28`}
              />
            </label>
            <button type="button" onClick={onClearRef} className={`${SEG} bg-raised text-ink`}>
              {f.refBpmClear}
            </button>
          </div>
        )}
        {value.bpmMode === 'range' && (
          <div className="flex gap-2">
            <label className="flex flex-col gap-1">
              <span className={LBL}>{f.min}</span>
              <input
                type="text"
                inputMode="decimal"
                value={value.bpmMin}
                onChange={(e) => onChange({ bpmMin: e.target.value })}
                className={`${FIELD} w-24`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LBL}>{f.max}</span>
              <input
                type="text"
                inputMode="decimal"
                value={value.bpmMax}
                onChange={(e) => onChange({ bpmMax: e.target.value })}
                className={`${FIELD} w-24`}
              />
            </label>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex min-w-0 flex-1 items-end gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className={LBL}>{f.playlist}</span>
            <select value={playlistVal} onChange={(e) => onPlaylist(e.target.value)} className={FIELD}>
              <option value="all">{f.playlistAll}</option>
              <option value="none">{fmt(f.playlistNone, { count: noneCount })}</option>
              {playlists.map((p) => (
                <option key={p.name} value={`name:${p.name}`}>
                  {fmt(f.playlistOption, { name: p.name, count: p.count })}
                </option>
              ))}
            </select>
          </label>
          {scopeToggle}
        </div>
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={LBL}>{f.sort}</span>
          <select
            value={value.sortBy}
            onChange={(e) => onChange({ sortBy: e.target.value as SortBy })}
            className={FIELD}
          >
            {SORTS.map((s) => (
              <option key={s} value={s}>
                {t.crate.sort[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={LBL}>{f.search}</span>
          <input
            type="search"
            value={value.query}
            onChange={(e) => onChange({ query: e.target.value })}
            className={`${FIELD} w-full`}
          />
        </label>
        {value.query !== '' && (
          <button type="button" onClick={() => onChange({ query: '' })} className={`${SEG} bg-raised text-ink`}>
            {f.searchClear}
          </button>
        )}
      </div>

      {!isDefault && (
        <button type="button" onClick={onReset} className={`${SEG} self-start bg-raised text-ink`}>
          {f.reset}
        </button>
      )}
    </div>
  )
}
