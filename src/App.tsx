import { lazy, Suspense, useEffect, useState } from 'react'
import ActiveKeyCard from './components/card/ActiveKeyCard'
import UpdateBanner from './components/UpdateBanner'
import ThemeToggle from './components/header/ThemeToggle'
import NotationSelector from './components/header/NotationSelector'
import Wheel from './components/wheel/Wheel'
import CabinaView from './features/cabina/CabinaView'
import ModeToggle from './features/mode/ModeToggle'
import { APP_MODE_KEY, parseAppMode, themeClasses, type AppMode } from './features/mode/appMode'
import { useWakeLock } from './features/mode/useWakeLock'
import IosInstallBanner from './features/pwa/IosInstallBanner'
import LangToggle from './components/header/LangToggle'
import LangProvider from './i18n/LangProvider'
import { useT } from './i18n/langContext'
import { fmt } from './i18n/i18n'
import AuthGate, { type GateContext } from './features/auth/AuthGate'
import {
  PROG_CTX_KEY,
  parseContext,
  type ProgCtx,
} from './features/progressions/progressionContext'
import ProgressionBanner from './components/ProgressionBanner'
import { PROGRESSIONS_BY_ID } from './data/progressions'
import { storageService } from './services/storageService'
import type { KeyId, NotationMode, Theme } from './types'

// Vistas secundarias: se cargan bajo demanda (Wheel y ActiveKeyCard siguen en el bundle inicial).
const AdminPanel = lazy(() => import('./features/admin/AdminPanel'))
const ProfileView = lazy(() => import('./features/profile/ProfileView'))
const ProgressionsView = lazy(() => import('./features/progressions/ProgressionsView'))
const TheoryView = lazy(() => import('./features/theory/TheoryView'))
const CrateView = lazy(() => import('./features/crate/CrateView'))

function VistaFallback() {
  const { t } = useT()
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] w-full max-w-3xl items-center justify-center text-sm text-ink-body"
    >
      {t.common.loading}
    </div>
  )
}

const MODES: NotationMode[] = ['dual', 'camelot', 'openkey', 'classic']

function loadMode(): NotationMode {
  const saved = storageService.get<NotationMode>('notation')
  return saved && MODES.includes(saved) ? saved : 'dual'
}

function loadTheme(): Theme {
  const saved = storageService.get<Theme>('theme')
  if (saved === 'dark' || saved === 'light') return saved
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

function Main({ isAdmin, nowMs, profile, guard, adminWhatsapp }: GateContext) {
  const { t } = useT()
  const [view, setView] = useState<'wheel' | 'progressions' | 'theory' | 'crate' | 'profile' | 'admin'>('wheel')
  const [progCtx, setProgCtx] = useState<ProgCtx | null>(() =>
    parseContext(storageService.get<unknown>(PROG_CTX_KEY)),
  )
  const showAdmin = isAdmin && view === 'admin'
  // Número guardado por el Admin en esta sesión; tiene prioridad sobre el de la puerta.
  const [waGuardado, setWaGuardado] = useState<string | null>(null)
  const whatsapp = waGuardado ?? adminWhatsapp
  const vistas = [
    'wheel',
    'progressions',
    'theory',
    'crate',
    ...(profile ? (['profile'] as const) : []),
    ...(isAdmin ? (['admin'] as const) : []),
  ] as const
  const [active, setActive] = useState<KeyId>('8B')
  const [mode, setMode] = useState<NotationMode>(loadMode)
  // undefined = la Mesa Crate aún no informó; null = sin librería guardada.
  const [lastImportMs, setLastImportMs] = useState<number | null | undefined>(undefined)

  const [theme, setTheme] = useState<Theme>(loadTheme)

  const [appMode, setAppMode] = useState<AppMode>(() =>
    parseAppMode(storageService.get<string>(APP_MODE_KEY)),
  )
  const cabina = appMode === 'cabina'
  const wake = useWakeLock(cabina)

  useEffect(() => {
    const root = document.documentElement
    const c = themeClasses(appMode, theme)
    root.classList.toggle('light', c.light)
    root.classList.toggle('dark', c.dark)
    root.classList.toggle('oled', c.oled)
  }, [appMode, theme])

  const changeAppMode = (m: AppMode) => {
    setAppMode(m)
    storageService.set(APP_MODE_KEY, m)
  }

  const toggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    storageService.set('theme', next)
  }

  const openStep = (progId: string, idx: number) => {
    const ctx = parseContext({ progId, idx })
    if (!ctx) return
    setActive(PROGRESSIONS_BY_ID[progId].steps[idx].key)
    setProgCtx(ctx)
    storageService.set(PROG_CTX_KEY, ctx)
    setView('wheel')
    window.scrollTo(0, 0)
  }

  const closeCtx = () => {
    setProgCtx(null)
    storageService.remove(PROG_CTX_KEY)
  }

  const changeMode = (m: NotationMode) => {
    setMode(m)
    storageService.set('notation', m)
  }

  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-app p-4">
      <ModeToggle appMode={appMode} onChange={changeAppMode} />
      <div className="flex w-full max-w-3xl items-stretch gap-2">
        <div className="flex-1">
          <NotationSelector mode={mode} onChange={changeMode} />
        </div>
        <LangToggle />
        {!cabina && <ThemeToggle theme={theme} onToggle={toggleTheme} />}
      </div>
      <IosInstallBanner cabina={cabina} lastImportMs={lastImportMs} />
      <nav className="flex w-full max-w-3xl gap-1.5 overflow-x-auto sm:gap-2" aria-label={t.nav.aria}>
        {vistas.map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            aria-pressed={view === v}
            aria-label={t.nav[v].long}
            className={`min-h-11 min-w-0 flex-1 rounded-xl px-1 text-xs font-semibold sm:px-3 sm:text-sm ${view === v ? 'bg-accent text-accent-ink' : 'bg-raised text-ink-body'}`}
          >
            {t.nav[v].short}
          </button>
        ))}
      </nav>
      <Suspense fallback={<VistaFallback />}>
        {showAdmin ? (
          <AdminPanel nowMs={nowMs} onWhatsappUpdated={setWaGuardado} />
        ) : view === 'profile' && profile ? (
          <ProfileView profile={profile} guard={guard} adminWhatsapp={whatsapp} nowMs={nowMs} />
        ) : view === 'progressions' ? (
          <ProgressionsView mode={mode} onOpenStep={openStep} />
        ) : view === 'theory' ? (
          <TheoryView keyId={active} mode={mode} onSelectKey={setActive} />
        ) : view === 'crate' ? (
          <CrateView active={active} onSelect={setActive} mode={mode} cabina={cabina} onLibraryChange={setLastImportMs} />
        ) : (
          <>
            {progCtx && (
              <ProgressionBanner ctx={progCtx} onBack={() => setView('progressions')} onClose={closeCtx} />
            )}
            {cabina ? (
              <CabinaView active={active} onSelect={setActive} mode={mode} wake={wake} />
            ) : (
              <div className="flex w-full flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center">
                <Wheel active={active} onSelect={setActive} mode={mode} />
                <ActiveKeyCard active={active} onSelect={setActive} mode={mode} />
              </div>
            )}
          </>
        )}
      </Suspense>
      <p className="mt-auto text-xs text-ink-mute">{fmt(t.common.version, { v: __APP_VERSION__ })}</p>
    </main>
  )
}

function App() {
  return (
    <LangProvider>
      <UpdateBanner />
      <AuthGate>{(ctx) => <Main {...ctx} />}</AuthGate>
    </LangProvider>
  )
}

export default App
