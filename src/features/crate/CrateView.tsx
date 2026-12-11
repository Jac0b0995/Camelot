import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { formatKey } from '../../components/notation'
import { KEYS_BY_ID } from '../../data/keys24'
import { fmt } from '../../i18n/i18n'
import { useT } from '../../i18n/langContext'
import type { KeyId, NotationMode } from '../../types'
import type { TrackPatch } from '../library/libraryRepo'
import type { CrateTrack } from '../library/libraryTypes'
import CrateBreakPanel from './CrateBreakPanel'
import CrateFilters from './CrateFilters'
import CrateIntentPicker from './CrateIntentPicker'
import CrateScopeToggle from './CrateScopeToggle'
import CrateStats from './CrateStats'
import { CabinaRowItem, StudioRowItem } from './CrateRow'
import { shouldSuggestBreak } from './crateBreaks'
import { intentFilter, rankByIntent, type IntentId } from './crateIntents'
import {
  computeLibraryStats,
  filterTracks,
  indexTracks,
  listPlaylists,
  nextLimit,
  paginate,
  relationMap,
  sortTracks,
  type BpmFilter,
  type CrateFilter,
} from './crateEngine'
import {
  DEFAULT_SCOPE,
  DEFAULT_STUDIO_FILTERS,
  decodePlaylist,
  effectivePlaylistValue,
  isStudioFilterDefault,
  toggleScope,
  type ScopeState,
  type StudioFilterState,
} from './crateFilterState'
import { messageKey } from './crateMessages'
import {
  CABINA_PAGE,
  STUDIO_PAGE,
  anchorFromTrack,
  cabinaFilter,
  formatBpm,
  isBpmToggleActive,
  parseRefBpmInput,
} from './crateViewModel'
import { useCrate } from './useCrate'

interface Props {
  active: KeyId
  onSelect: (k: KeyId) => void
  mode: NotationMode
  cabina: boolean
  onLibraryChange?: (lastImportMs: number | null) => void
}

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
const BTN = `min-h-11 touch-manipulation rounded-xl px-4 text-sm font-semibold disabled:opacity-50 ${FOCUS}`
const SELECT = `min-h-11 w-full rounded-xl bg-raised px-3 text-sm text-ink ${FOCUS}`

/** Resuelve una clave punteada (`crate.err.X`) en el diccionario; nunca muestra texto crudo del archivo. */
function lookup(dict: object, key: string): string {
  const v = key.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown> | undefined)?.[p], dict)
  return typeof v === 'string' ? v : ''
}

/** Mesa Crate · Ola 3: filtros completos de Estudio y vista final de Cabina (3 datos). */
export default function CrateView({ active, onSelect, mode, cabina, onLibraryChange }: Props) {
  const { t } = useT()
  const c = useCrate(onLibraryChange)
  const { state, pending } = c
  const libRef = useRef<HTMLInputElement>(null)
  const snapRef = useRef<HTMLInputElement>(null)

  // ---- Estado de sesión de filtros ----
  const [filters, setFilters] = useState<StudioFilterState>(DEFAULT_STUDIO_FILTERS)
  const [refBpm, setRefBpm] = useState<number | null>(null)
  const [cabCompatible, setCabCompatible] = useState(true)
  const [cabBpmPct, setCabBpmPct] = useState(false)
  const [scope, setScope] = useState<ScopeState>(DEFAULT_SCOPE)
  const [intent, setIntent] = useState<IntentId | null>(null)
  const [intentOpen, setIntentOpen] = useState(false)
  const [breakOpen, setBreakOpen] = useState(false)
  const deferredQuery = useDeferredValue(filters.query)
  const { harmonic, bpmMode, bpmMin, bpmMax, sortBy } = filters

  const tracks = state.tracks
  const index = useMemo(() => indexTracks(tracks), [tracks])
  const lists = useMemo(() => listPlaylists(tracks), [tracks])
  const rel = useMemo(() => relationMap(active), [active])

  // Playlist efectiva: si la elegida ya no existe en la librería, vuelve a `all` (sin filtros fantasma).
  const playlistVal = effectivePlaylistValue(scope.current, lists.playlists)
  const playlist = decodePlaylist(playlistVal)

  const bpmToggleOn = isBpmToggleActive(refBpm)
  const cabinaOn = cabBpmPct && bpmToggleOn

  const { sorted, sig } = useMemo(() => {
    if (cabina) {
      const base = cabinaFilter({ anchor: active, refBpm, compatible: cabCompatible, bpmPct: cabBpmPct, playlist })
      if (intent !== null) {
        const f = intentFilter(base, active, intent)
        return {
          sorted: rankByIntent(filterTracks(index, f), active, intent, refBpm),
          sig: `C|${active}|${refBpm}|${cabinaOn}|${playlistVal}|${intent}`,
        }
      }
      return {
        sorted: sortTracks(filterTracks(index, base), { by: 'harmonic', anchor: active, refBpm }),
        sig: `C|${active}|${refBpm}|${cabCompatible}|${cabinaOn}|${playlistVal}|-`,
      }
    }
    let bpm: BpmFilter = { mode: 'off' }
    if (bpmMode === 'pct') bpm = { mode: 'pct', refBpm }
    else if (bpmMode === 'range')
      bpm = { mode: 'range', min: parseRefBpmInput(bpmMin), max: parseRefBpmInput(bpmMax) }
    const base: CrateFilter = { anchor: active, harmonic, bpm, playlist, query: deferredQuery }
    const f = intent !== null ? intentFilter(base, active, intent) : base
    const found = filterTracks(index, f)
    return {
      sorted:
        intent !== null && sortBy === 'harmonic'
          ? rankByIntent(found, active, intent, refBpm)
          : sortTracks(found, { by: sortBy, anchor: active, refBpm }),
      sig: `S|${active}|${refBpm}|${harmonic}|${bpmMode}|${bpmMin}|${bpmMax}|${playlistVal}|${deferredQuery}|${sortBy}|${intent ?? '-'}`,
    }
    // `playlist` deriva de `playlistVal`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cabina, index, active, refBpm, cabCompatible, cabBpmPct, cabinaOn, playlistVal, intent, harmonic, bpmMode, bpmMin, bpmMax, sortBy, deferredQuery])

  // ---- Paginación (se reinicia al cambiar filtros efectivos, ancla, refBpm, modo o librería) ----
  const base = cabina ? CABINA_PAGE : STUDIO_PAGE
  const fullSig = `${sig}|${tracks.length}|${state.meta?.updatedAt ?? ''}`
  const [pg, setPg] = useState({ sig: fullSig, limit: base })
  const limit = pg.sig === fullSig ? pg.limit : base
  const page = paginate(sorted, limit)

  // Rupturas: solo con librería cargada (`hasLib`); `safeBreaks` corre dentro de `CrateBreakPanel` (solo abierto).
  const hasLib = tracks.length > 0
  const libStats = useMemo(() => computeLibraryStats(tracks), [tracks])
  const suggestion = hasLib
    ? shouldSuggestBreak({ matchCount: page.total, anchor: active, stats: libStats })
    : { suggest: false, reason: null }

  const { cancelPending } = c
  useEffect(() => {
    if (cabina) cancelPending()
  }, [cabina, cancelPending])

  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const { editTrack } = c
  // Un solo guardado a la vez: un onBlur que coincida con un cambio de <select> no escribe en paralelo.
  const onEdit = useCallback(
    async (tr: CrateTrack, p: TrackPatch): Promise<boolean> => {
      if (savingRef.current) return false
      savingRef.current = true
      setSaving(true)
      try {
        return await editTrack(tr, p)
      } finally {
        savingRef.current = false
        setSaving(false)
      }
    },
    [editTrack],
  )

  const busy = state.busy || state.status === 'loading'
  const label = (k: KeyId) => formatKey(KEYS_BY_ID[k], mode).primary

  const patch = useCallback((p: Partial<StudioFilterState>) => setFilters((s) => ({ ...s, ...p })), [])
  // `refText` solo se toca al teclear, al tocar fila, al limpiar o al restablecer.
  const onRefText = useCallback((text: string) => {
    setFilters((s) => ({ ...s, refText: text }))
    setRefBpm(parseRefBpmInput(text))
  }, [])
  const onClearRef = useCallback(() => {
    setFilters((s) => ({ ...s, refText: '' }))
    setRefBpm(null)
  }, [])
  const onReset = useCallback(() => {
    setFilters(DEFAULT_STUDIO_FILTERS)
    setRefBpm(null)
    setIntent(null)
    setBreakOpen(false)
    setScope(DEFAULT_SCOPE)
  }, [])
  const onPlaylist = useCallback((v: string) => {
    setScope((s) => ({ current: v, lastNamed: decodePlaylist(v).kind === 'name' ? v : s.lastNamed }))
  }, [])
  const onToggleScope = useCallback(() => setScope((s) => toggleScope(s, lists.playlists)), [lists.playlists])
  const onJump = useCallback(
    (k: KeyId) => {
      onSelect(k)
      setIntent(null)
      setBreakOpen(false)
      setIntentOpen(false)
    },
    [onSelect],
  )
  const onIntent = useCallback((next: IntentId | null) => {
    setIntent(next)
    if (next !== null) setIntentOpen(false)
  }, [])

  const onPick = useCallback(
    (tr: CrateTrack) => {
      const next = anchorFromTrack(tr, { anchor: active, refBpm })
      if (next.anchor !== null && next.anchor !== active) onSelect(next.anchor)
      if (next.refBpm !== refBpm) {
        setRefBpm(next.refBpm)
        setFilters((s) => ({ ...s, refText: next.refBpm === null ? '' : formatBpm(next.refBpm) }))
      }
    },
    [active, refBpm, onSelect],
  )

  const onFile = (kind: 'library' | 'snapshot') => (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (kind === 'library') c.importLibraryFile(f)
    else c.importSnapshotFile(f)
  }

  const notice = state.notice
  const noticeText = notice ? lookup(t, messageKey(notice.code)) : ''
  const showPending = pending !== null && !cabina

  const playlistOptions = (
    <>
      <option value="all">{t.crate.filters.playlistAll}</option>
      <option value="none">{fmt(t.crate.filters.playlistNone, { count: lists.none })}</option>
      {lists.playlists.map((p) => (
        <option key={p.name} value={`name:${p.name}`}>
          {fmt(t.crate.filters.playlistOption, { name: p.name, count: p.count })}
        </option>
      ))}
    </>
  )

  const segCls = (on: boolean) => `${BTN} ${on ? 'bg-accent text-accent-ink' : 'bg-raised text-ink'}`

  return (
    <section className="flex w-full max-w-3xl flex-col gap-3 text-ink" aria-label={t.crate.title}>
      {!cabina && (
        <>
          <h2 className="text-lg font-bold">{t.crate.title}</h2>
          <div role="group" aria-label={t.crate.toolbarAria} className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => libRef.current?.click()} className={`${BTN} bg-accent text-accent-ink`}>
              {t.crate.importLib}
            </button>
            <button type="button" disabled={busy} onClick={() => snapRef.current?.click()} className={`${BTN} bg-raised text-ink`}>
              {t.crate.importSnapshot}
            </button>
            <button type="button" disabled={busy || tracks.length === 0} onClick={c.exportSnapshot} className={`${BTN} bg-raised text-ink`}>
              {t.crate.export}
            </button>
            <button type="button" disabled={busy || tracks.length === 0} onClick={c.clearLibrary} className={`${BTN} bg-raised text-ink`}>
              {t.crate.clear}
            </button>
            <input ref={libRef} type="file" accept=".xml,.nml,.csv" className="hidden" tabIndex={-1} onChange={onFile('library')} />
            <input ref={snapRef} type="file" accept=".json,.camelot.json" className="hidden" tabIndex={-1} onChange={onFile('snapshot')} />
          </div>

          {showPending && (
            <div role="group" aria-labelledby="crate-confirm-title" className="rounded-xl bg-surface p-3 text-sm text-ink-body">
              <p id="crate-confirm-title" className="font-semibold text-ink">
                {pending.kind === 'clear' ? t.crate.confirmClearTitle : t.crate.confirmReplaceTitle}
              </p>
              <p className="mt-1">
                {fmt(pending.kind === 'clear' ? t.crate.confirmClearBody : t.crate.confirmReplaceBody, {
                  count: tracks.length,
                })}
              </p>
              <div className="mt-2 flex gap-2">
                <button type="button" disabled={busy} onClick={c.confirmPending} className={`${BTN} bg-accent text-accent-ink`}>
                  {t.crate.confirmYes}
                </button>
                <button type="button" onClick={c.cancelPending} className={`${BTN} bg-raised text-ink`}>
                  {t.crate.cancel}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {state.persistence === 'memory' && hasLib && (
        <p role="status" aria-live="polite" className="rounded-xl bg-surface p-3 text-sm text-ink-body">
          {t.crate.memoryBanner}
        </p>
      )}

      {notice && noticeText && (
        <div
          role={notice.level === 'error' ? 'alert' : 'status'}
          aria-live={notice.level === 'error' ? undefined : 'polite'}
          className="flex items-start gap-2 rounded-xl bg-surface p-3 text-sm text-ink-body"
        >
          <p className="min-w-0 flex-1">{noticeText}</p>
          <button type="button" onClick={c.dismissNotice} aria-label={t.crate.dismiss} className={`min-h-11 min-w-11 rounded-xl bg-raised px-3 font-semibold text-ink ${FOCUS}`}>
            ×
          </button>
        </div>
      )}

      {!cabina && state.warnings.length > 0 && (
        <div className="rounded-xl bg-surface p-3 text-sm text-ink-body">
          <p className="font-semibold text-ink">{t.crate.warnTitle}</p>
          <ul className="mt-1 list-disc pl-5">
            {state.warnings.map((w) => (
              <li key={w.code}>{fmt(t.crate.warnItem, { label: lookup(t, w.key), count: w.count })}</li>
            ))}
          </ul>
        </div>
      )}

      {state.status === 'loading' ? (
        <p role="status" aria-live="polite" className="text-sm text-ink-body">{t.crate.loading}</p>
      ) : !hasLib ? (
        <p className="text-sm text-ink-body">{cabina ? t.crate.emptyCabina : t.crate.emptyStudio}</p>
      ) : (
        <>
          {cabina ? (
            <div role="group" aria-label={t.crate.cabina.controlsAria} className="flex flex-col gap-2">
              <p className="text-base font-bold text-accent-text">
                {refBpm !== null
                  ? fmt(t.crate.cabina.anchorBpm, { key: label(active), bpm: formatBpm(refBpm) })
                  : fmt(t.crate.cabina.anchor, { key: label(active) })}
              </p>
              <div role="group" aria-label={t.crate.cabina.levelAria} className="grid grid-cols-2 gap-2">
                <button type="button" disabled={intent !== null} aria-pressed={intent === null && cabCompatible} onClick={() => setCabCompatible(true)} className={segCls(intent === null && cabCompatible)}>
                  {t.crate.cabina.compatible}
                </button>
                <button type="button" disabled={intent !== null} aria-pressed={intent === null && !cabCompatible} onClick={() => setCabCompatible(false)} className={segCls(intent === null && !cabCompatible)}>
                  {t.crate.cabina.exact}
                </button>
              </div>
              <button
                type="button"
                disabled={!bpmToggleOn}
                aria-pressed={cabinaOn}
                aria-describedby={bpmToggleOn ? undefined : 'crate-bpm-hint'}
                onClick={() => setCabBpmPct((v) => !v)}
                className={segCls(cabinaOn)}
              >
                {t.crate.cabina.bpmToggle}
              </button>
              {!bpmToggleOn && (
                <p id="crate-bpm-hint" className="text-xs text-ink-soft">
                  {t.crate.cabina.bpmHint}
                </p>
              )}
              {intent !== null && <p className="text-xs text-ink-soft">{t.crate.intent.cabinaLevelNote}</p>}
              <div className="flex items-center gap-2">
                <select
                  aria-label={t.crate.cabina.playlistAria}
                  value={playlistVal}
                  onChange={(e) => onPlaylist(e.target.value)}
                  className={SELECT}
                >
                  {playlistOptions}
                </select>
                <CrateScopeToggle t={t} scope={scope} playlists={lists.playlists} onToggle={onToggleScope} />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-expanded={intentOpen}
                  aria-controls="crate-intents"
                  onClick={() => setIntentOpen((v) => !v)}
                  className={`${BTN} min-w-0 flex-1 truncate ${intent !== null ? 'bg-accent text-accent-ink' : 'bg-raised text-ink'}`}
                >
                  {intent !== null
                    ? fmt(t.crate.intent.openActive, { label: t.crate.intent.items[intent].label })
                    : t.crate.intent.open}
                  <span aria-hidden="true">{intentOpen ? ' ▴' : ' ▾'}</span>
                </button>
                {intent !== null && (
                  <button type="button" onClick={() => onIntent(null)} className={`${BTN} bg-raised text-ink`}>
                    {t.crate.intent.clear}
                  </button>
                )}
              </div>
              {intentOpen && (
                <div id="crate-intents">
                  <CrateIntentPicker t={t} value={intent} onChange={onIntent} layout="grid" />
                </div>
              )}
              {hasLib && suggestion.suggest && suggestion.reason !== null && (
                <div role="status" aria-live="polite" className="flex flex-col gap-2 rounded-xl bg-surface p-3 text-sm text-ink-body">
                  <p>{t.crate.breaks.reason[suggestion.reason]}</p>
                  <button
                    type="button"
                    aria-expanded={breakOpen}
                    onClick={() => setBreakOpen((v) => !v)}
                    className={`${BTN} bg-raised text-ink`}
                  >
                    {breakOpen ? t.crate.breaks.hide : t.crate.breaks.show}
                  </button>
                </div>
              )}
              {hasLib && suggestion.suggest && breakOpen && (
                <CrateBreakPanel t={t} anchor={active} mode={mode} stats={libStats} max={1} onJump={onJump} />
              )}
            </div>
          ) : (
            <CrateFilters
              t={t}
              value={filters}
              onChange={patch}
              onRefText={onRefText}
              onClearRef={onClearRef}
              onReset={onReset}
              isDefault={isStudioFilterDefault({ ...filters, playlistVal }) && intent === null && refBpm === null}
              playlists={lists.playlists}
              noneCount={lists.none}
              playlistVal={playlistVal}
              onPlaylist={onPlaylist}
              scopeToggle={<CrateScopeToggle t={t} scope={scope} playlists={lists.playlists} onToggle={onToggleScope} />}
              intent={intent}
              onIntent={onIntent}
            />
          )}

          {!cabina && (
            <div className="flex flex-col gap-2">
              <div className={`flex flex-wrap items-center gap-2 rounded-xl p-3 text-sm text-ink-body ${suggestion.suggest ? 'bg-surface ring-1 ring-amber-400' : 'bg-surface'}`}>
                <button
                  type="button"
                  aria-expanded={breakOpen}
                  onClick={() => setBreakOpen((v) => !v)}
                  className={`${BTN} bg-raised text-ink`}
                >
                  {breakOpen ? t.crate.breaks.hide : t.crate.breaks.show}
                </button>
                {suggestion.suggest && suggestion.reason !== null && (
                  <p role="status" aria-live="polite" className="min-w-0 flex-1">
                    {t.crate.breaks.reason[suggestion.reason]}
                  </p>
                )}
              </div>
              {breakOpen && (
                <CrateBreakPanel t={t} anchor={active} mode={mode} stats={libStats} max={3} onJump={onJump} />
              )}
            </div>
          )}

          {!cabina && <CrateStats tracks={tracks} mode={mode} t={t} onSelect={onSelect} />}

          <p role="status" aria-live="polite" className="text-xs text-ink-soft">
            {fmt(t.crate.showing, { shown: page.shown, total: page.total })}
          </p>

          {page.total === 0 ? (
            <div className="flex flex-col gap-2 rounded-xl bg-surface p-3 text-sm text-ink-body">
              <p>{t.crate.cabina.noResults}</p>
              {cabina && (
                <div className="flex flex-col gap-2">
                  {!cabCompatible && (
                    <button type="button" onClick={() => setCabCompatible(true)} className={`${BTN} bg-raised text-ink`}>
                      {t.crate.cabina.widen}
                    </button>
                  )}
                  {cabinaOn && (
                    <button type="button" onClick={() => setCabBpmPct(false)} className={`${BTN} bg-raised text-ink`}>
                      {t.crate.cabina.dropPct}
                    </button>
                  )}
                  {playlistVal !== 'all' && (
                    <button type="button" onClick={() => onPlaylist('all')} className={`${BTN} bg-raised text-ink`}>
                      {t.crate.cabina.allPlaylists}
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <ul aria-label={t.crate.listAria} className="flex flex-col gap-1.5">
              {page.items.map((tr) => (
                <li key={tr.id}>
                  {cabina ? (
                    <CabinaRowItem track={tr} active={active} mode={mode} t={t} onPick={onPick} />
                  ) : (
                    <StudioRowItem track={tr} active={active} mode={mode} t={t} onPick={onPick} rel={rel} refBpm={refBpm} onEdit={onEdit} editDisabled={busy || saving} />
                  )}
                </li>
              ))}
            </ul>
          )}
          {page.hasMore && (
            <button
              type="button"
              onClick={() => setPg({ sig: fullSig, limit: nextLimit(limit, base) })}
              className={`${BTN} bg-raised text-ink`}
            >
              {fmt(t.crate.more, { n: Math.min(base, page.remaining) })}
            </button>
          )}
        </>
      )}
    </section>
  )
}
