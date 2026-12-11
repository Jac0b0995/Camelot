import { memo, useRef, useState, type KeyboardEvent } from 'react'
import { formatKey } from '../../components/notation'
import { KEYS_24, KEYS_BY_ID } from '../../data/keys24'
import { fmt } from '../../i18n/i18n'
import type { useT } from '../../i18n/langContext'
import type { KeyId, NotationMode } from '../../types'
import type { Relation } from './crateEngine'
import type { TrackPatch } from '../library/libraryRepo'
import type { CrateTrack } from '../library/libraryTypes'
import { EMPTY_MARK, isBpmOutsideWarnRange, rowArtist, toCabinaRow, toStudioRow } from './crateViewModel'

type Dict = ReturnType<typeof useT>['t']

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
const MAX_BADGES = 3
const ROLE_INPUT_MAX = 40
const FIELD = `min-h-11 rounded-xl bg-raised px-3 text-sm text-ink disabled:opacity-50 ${FOCUS}`

interface BaseProps {
  track: CrateTrack
  active: KeyId
  mode: NotationMode
  t: Dict
  onPick: (track: CrateTrack) => void
}

const keyLabel = (k: KeyId | null, mode: NotationMode) =>
  k ? formatKey(KEYS_BY_ID[k], mode).primary : EMPTY_MARK

function Shell({
  track,
  active,
  mode,
  t,
  onPick,
  cls,
  children,
}: BaseProps & { cls: string; children: React.ReactNode }) {
  const cr = toCabinaRow(track)
  const aria = fmt(t.crate.trackAria, {
    title: track.title,
    artist: rowArtist(track),
    key: track.camelotId ? keyLabel(track.camelotId, mode) : t.crate.noKey,
    bpm: cr.bpm,
  })
  const selected = track.camelotId !== null && track.camelotId === active
  const base = `flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-1 text-left ${selected ? 'bg-accent text-accent-ink' : 'bg-raised text-ink'} ${cls}`
  // Sin clave ni BPM no hay nada que fijar: queda como grupo de solo lectura.
  if (track.camelotId === null && track.bpm === null) {
    return (
      <div role="group" aria-label={aria} className={base}>
        {children}
      </div>
    )
  }
  return (
    <button
      type="button"
      aria-label={aria}
      aria-pressed={selected}
      onClick={() => onPick(track)}
      className={`${base} touch-manipulation ${FOCUS}`}
    >
      {children}
    </button>
  )
}

/** Fila de Modo Cabina: exactamente 3 datos visibles (Clave · BPM · Título). */
export const CabinaRowItem = memo(function CabinaRowItem(p: BaseProps) {
  const cr = toCabinaRow(p.track)
  return (
    <Shell {...p} cls="">
      <span className="w-12 shrink-0 text-xl font-extrabold text-accent-text">{keyLabel(cr.key, p.mode)}</span>
      <span className="w-12 shrink-0 text-base text-ink-body">{cr.bpm}</span>
      <span className="min-w-0 flex-1 truncate text-base font-semibold">{cr.title}</span>
    </Shell>
  )
})

interface StudioProps extends BaseProps {
  rel: ReadonlyMap<KeyId, Relation> | null
  refBpm: number | null
  /** Resuelve `true` solo si la edición se aplicó. */
  onEdit: (track: CrateTrack, patch: TrackPatch) => Promise<boolean>
  editDisabled: boolean
}

/** Editores locales de tono y rol. Van FUERA del botón de ancla (sin controles anidados). */
function RowEditor({
  track,
  mode,
  t,
  onEdit,
  disabled,
}: {
  track: CrateTrack
  mode: NotationMode
  t: Dict
  onEdit: StudioProps['onEdit']
  disabled: boolean
}) {
  const current = track.role ?? ''
  const [draft, setDraft] = useState(current)
  const skipBlurRef = useRef(false)

  // Resincroniza el borrador cuando la pista o su rol cambian desde fuera (sin efecto: patrón de render).
  const syncKey = `${track.id}\u0000${track.role ?? ''}`
  const [seenKey, setSeenKey] = useState(syncKey)
  if (seenKey !== syncKey) {
    setSeenKey(syncKey)
    setDraft(current)
  }

  const commit = () => {
    const value = draft.trim()
    if (value === current) {
      setDraft(current)
      return
    }
    void onEdit(track, { role: value === '' ? null : value }).then((ok) => {
      if (!ok) setDraft(current)
    })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.currentTarget.blur() // el commit ocurre una sola vez, en onBlur
    } else if (e.key === 'Escape') {
      e.preventDefault()
      skipBlurRef.current = true
      setDraft(current)
      e.currentTarget.blur()
    }
  }

  return (
    <div className="flex gap-2 px-1">
      <select
        aria-label={fmt(t.crate.edit.keyAria, { title: track.title })}
        value={track.camelotId ?? ''}
        disabled={disabled}
        onChange={(e) => {
          const v = e.target.value
          void onEdit(track, { camelotId: v === '' ? null : (v as KeyId) })
        }}
        className={`${FIELD} w-28 shrink-0`}
      >
        <option value="">{t.crate.edit.keyNone}</option>
        {KEYS_24.map((k) => (
          <option key={k.id} value={k.id}>
            {formatKey(k, mode).primary}
          </option>
        ))}
      </select>
      <input
        type="text"
        maxLength={ROLE_INPUT_MAX}
        value={draft}
        disabled={disabled}
        aria-label={fmt(t.crate.edit.roleAria, { title: track.title })}
        placeholder={t.crate.edit.rolePlaceholder}
        autoComplete="off"
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => {
          skipBlurRef.current = false
        }}
        onBlur={() => {
          if (skipBlurRef.current) {
            skipBlurRef.current = false
            return
          }
          commit()
        }}
        onKeyDown={onKeyDown}
        className={`${FIELD} min-w-0 flex-1`}
      />
    </div>
  )
}

/** Fila de Modo Estudio: clave + relación, BPM con aviso, título, artista, rol y playlists. */
export const StudioRowItem = memo(function StudioRowItem({ rel, refBpm, onEdit, editDisabled, ...p }: StudioProps) {
  const sr = toStudioRow(p.track, rel)
  const warn = isBpmOutsideWarnRange(p.track.bpm, refBpm)
  const relText =
    sr.relation === 'exact'
      ? p.t.crate.badge.anchor
      : sr.relation === 'safe'
        ? p.t.crate.badge.compatible
        : sr.relation === 'medium'
          ? p.t.crate.badge.extended
          : null
  const shown = sr.playlists.slice(0, MAX_BADGES)
  const extra = sr.playlists.length - shown.length
  return (
    <div className="flex flex-col gap-1">
    <Shell {...p} cls="items-start py-2">
      <span className="flex w-16 shrink-0 flex-col">
        <span className="text-lg font-extrabold text-accent-text">{keyLabel(sr.camelotId, p.mode)}</span>
        {relText && <span className="text-[11px] font-semibold opacity-80">{relText}</span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{sr.title}</span>
        <span className="block truncate text-xs text-ink-soft">{sr.artist}</span>
        {sr.role !== '' && <span className="block truncate text-xs text-ink-body">{sr.role}</span>}
        {shown.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1">
            {shown.map((n) => (
              <span key={n} className="max-w-[10rem] truncate rounded-md bg-surface px-1.5 text-[11px] text-ink-body">
                {n}
              </span>
            ))}
            {extra > 0 && (
              <span className="rounded-md bg-surface px-1.5 text-[11px] text-ink-body">
                {fmt(p.t.crate.badge.morePlaylists, { n: extra })}
              </span>
            )}
          </span>
        )}
      </span>
      <span className="flex shrink-0 flex-col items-end text-sm text-ink-body">
        <span>{sr.bpm}</span>
        {warn && (
          <span className="text-[11px] font-semibold" role="img" aria-label={p.t.crate.badge.bpmWarnAria}>
            ⚠ {p.t.crate.badge.bpmWarn}
          </span>
        )}
      </span>
    </Shell>
      <RowEditor track={p.track} mode={p.mode} t={p.t} onEdit={onEdit} disabled={editDisabled} />
    </div>
  )
})
