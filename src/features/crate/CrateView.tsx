import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { formatKey } from '../../components/notation'
import { KEYS_BY_ID } from '../../data/keys24'
import { fmt } from '../../i18n/i18n'
import { useT } from '../../i18n/langContext'
import type { KeyId, NotationMode } from '../../types'
import { nextLimit, paginate } from './crateEngine'
import { messageKey } from './crateMessages'
import { CABINA_PAGE, EMPTY_MARK, STUDIO_PAGE, rowArtist, toCabinaRow, toStudioRow } from './crateViewModel'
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

/** Resuelve una clave punteada (`crate.err.X`) en el diccionario; nunca muestra texto crudo del archivo. */
function lookup(dict: object, key: string): string {
  const v = key.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown> | undefined)?.[p], dict)
  return typeof v === 'string' ? v : ''
}

/** Mesa Crate · Ola 2: vista base (Estudio completo mínimo; Cabina mínima de lectura). */
export default function CrateView({ active, onSelect, mode, cabina, onLibraryChange }: Props) {
  const { t } = useT()
  const c = useCrate(onLibraryChange)
  const { state, pending } = c
  const libRef = useRef<HTMLInputElement>(null)
  const snapRef = useRef<HTMLInputElement>(null)
  const base = cabina ? CABINA_PAGE : STUDIO_PAGE
  const sig = `${cabina}|${state.tracks.length}|${state.meta?.updatedAt ?? ''}`
  const [pg, setPg] = useState({ sig, limit: base })
  const limit = pg.sig === sig ? pg.limit : base

  const { cancelPending } = c
  useEffect(() => {
    if (cabina) cancelPending()
  }, [cabina, cancelPending])

  const busy = state.busy || state.status === 'loading'
  const page = paginate(state.tracks, limit)
  const label = (k: KeyId | null) => (k ? formatKey(KEYS_BY_ID[k], mode).primary : EMPTY_MARK)

  const onFile = (kind: 'library' | 'snapshot') => (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (kind === 'library') c.importLibraryFile(f)
    else c.importSnapshotFile(f)
  }

  const notice = state.notice
  const noticeText = notice ? lookup(t, messageKey(notice.code)) : ''
  const showPending = pending !== null && !cabina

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
            <button type="button" disabled={busy || state.tracks.length === 0} onClick={c.exportSnapshot} className={`${BTN} bg-raised text-ink`}>
              {t.crate.export}
            </button>
            <button type="button" disabled={busy || state.tracks.length === 0} onClick={c.clearLibrary} className={`${BTN} bg-raised text-ink`}>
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
                  count: state.tracks.length,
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

      {state.persistence === 'memory' && state.tracks.length > 0 && (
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
      ) : state.tracks.length === 0 ? (
        <p className="text-sm text-ink-body">{cabina ? t.crate.emptyCabina : t.crate.emptyStudio}</p>
      ) : (
        <>
          <p role="status" aria-live="polite" className="text-xs text-ink-soft">
            {fmt(t.crate.showing, { shown: page.shown, total: page.total })}
          </p>
          <ul aria-label={t.crate.listAria} className="flex flex-col gap-1.5">
            {page.items.map((tr) => {
              const key = tr.camelotId
              const cr = toCabinaRow(tr)
              const sr = toStudioRow(tr)
              const aria = fmt(t.crate.trackAria, {
                title: tr.title,
                artist: rowArtist(tr),
                key: key ? label(key) : t.crate.noKey,
                bpm: cr.bpm,
              })
              const body = cabina ? (
                <>
                  <span className="w-12 shrink-0 text-xl font-extrabold text-accent-text">{label(key)}</span>
                  <span className="w-12 shrink-0 text-base text-ink-body">{cr.bpm}</span>
                  <span className="min-w-0 flex-1 truncate text-base font-semibold">{cr.title}</span>
                </>
              ) : (
                <>
                  <span className="w-14 shrink-0 text-lg font-extrabold text-accent-text">{label(key)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{sr.title}</span>
                    <span className="block truncate text-xs text-ink-soft">{sr.artist}</span>
                  </span>
                  <span className="shrink-0 text-sm text-ink-body">{sr.bpm}</span>
                </>
              )
              const cls = `flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-1 text-left ${key === active ? 'bg-accent text-accent-ink' : 'bg-raised text-ink'}`
              return (
                <li key={tr.id}>
                  {key ? (
                    <button type="button" aria-label={aria} aria-pressed={key === active} onClick={() => onSelect(key)} className={`${cls} touch-manipulation ${FOCUS}`}>
                      {body}
                    </button>
                  ) : (
                    <div aria-label={aria} role="group" className={cls}>
                      {body}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          {page.hasMore && (
            <button
              type="button"
              onClick={() => setPg({ sig, limit: nextLimit(limit, base) })}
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
