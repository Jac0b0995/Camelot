import { useEffect, useState } from 'react'
import { useT } from '../../i18n/langContext'
import { storageService } from '../../services/storageService'
import { getDefaultLibraryRepo } from '../library/libraryRepo'
import {
  IOS_INSTALL_DISMISSED_KEY,
  detectIosBrowser,
  readIosBrowserEnv,
  shouldShowIosInstall,
} from './iosInstall'

interface Props {
  cabina: boolean
  /** Opcional: fecha de la última ingesta; si falta se consulta la meta de la librería. */
  lastImportMs?: number | null
}

/** Aviso no intrusivo (iOS en navegador): instalar en pantalla de inicio evita la purga de 7 días. Nunca en Modo Cabina. */
export default function IosInstallBanner({ cabina, lastImportMs }: Props) {
  const [env] = useState(readIosBrowserEnv)
  const [nowMs] = useState(() => Date.now())
  const isIos = !cabina && detectIosBrowser(env)
  const [dismissedAt, setDismissedAt] = useState<number | null>(() =>
    isIos ? storageService.get<number>(IOS_INSTALL_DISMISSED_KEY) : null,
  )
  const [metaMs, setMetaMs] = useState<number | null>(null)
  const { t } = useT()

  useEffect(() => {
    if (!isIos || lastImportMs !== undefined) return
    let cancelled = false
    void getDefaultLibraryRepo()
      .getMeta()
      .then((r) => {
        if (!cancelled && r.ok) setMetaMs(r.value?.updatedAt ?? null)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isIos, lastImportMs])

  if (!isIos) return null
  if (!shouldShowIosInstall(env, dismissedAt, nowMs, lastImportMs ?? metaMs)) return null

  const dismiss = () => {
    const now = Date.now()
    storageService.set(IOS_INSTALL_DISMISSED_KEY, now)
    setDismissedAt(now)
  }

  return (
    <aside
      role="region"
      aria-label={t.iosInstall.regionAria}
      className="flex w-full max-w-3xl flex-wrap items-center gap-3 rounded-xl bg-surface px-4 py-3 text-sm text-ink-body"
    >
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{t.iosInstall.title}</p>
        <p>{t.iosInstall.body}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t.iosInstall.dismissAria}
        className="min-h-11 min-w-11 rounded-xl bg-raised px-4 font-semibold text-ink"
      >
        {t.iosInstall.dismiss}
      </button>
    </aside>
  )
}
