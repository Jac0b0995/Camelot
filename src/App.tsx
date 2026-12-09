import { lazy, Suspense, useEffect, useState } from 'react'
import ActiveKeyCard from './components/card/ActiveKeyCard'
import UpdateBanner from './components/UpdateBanner'
import ThemeToggle from './components/header/ThemeToggle'
import NotationSelector from './components/header/NotationSelector'
import Wheel from './components/wheel/Wheel'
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

function VistaFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] w-full max-w-3xl items-center justify-center text-sm text-ink-body"
    >
      Cargando…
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
  const [view, setView] = useState<'wheel' | 'progressions' | 'theory' | 'profile' | 'admin'>('wheel')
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
    ...(profile ? (['profile'] as const) : []),
    ...(isAdmin ? (['admin'] as const) : []),
  ] as const
  const [active, setActive] = useState<KeyId>('8B')
  const [mode, setMode] = useState<NotationMode>(loadMode)

  const [theme, setTheme] = useState<Theme>(loadTheme)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('light', theme === 'light')
    root.classList.toggle('dark', theme === 'dark')
  }, [theme])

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

  const VIEW_LABEL = {
    wheel: ['Rueda', 'Rueda de tonalidades'],
    progressions: ['Progres.', 'Progresiones'],
    theory: ['Teoría', 'Teoría y estudio'],
    profile: ['Perfil', 'Perfil'],
    admin: ['Admin', 'Panel de administración'],
  } as const

  const changeMode = (m: NotationMode) => {
    setMode(m)
    storageService.set('notation', m)
  }

  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-app p-4">
      <div className="flex w-full max-w-3xl items-stretch gap-2">
        <div className="flex-1">
          <NotationSelector mode={mode} onChange={changeMode} />
        </div>
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
      </div>
      <nav className="flex w-full max-w-3xl gap-1.5 overflow-x-auto sm:gap-2" aria-label="Vistas">
        {vistas.map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            aria-pressed={view === v}
            aria-label={VIEW_LABEL[v][1]}
            className={`min-h-11 min-w-0 flex-1 rounded-xl px-1 text-xs font-semibold sm:px-3 sm:text-sm ${view === v ? 'bg-accent text-accent-ink' : 'bg-raised text-ink-body'}`}
          >
            {VIEW_LABEL[v][0]}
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
        ) : (
          <>
            {progCtx && (
              <ProgressionBanner ctx={progCtx} onBack={() => setView('progressions')} onClose={closeCtx} />
            )}
            <div className="flex w-full flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center">
              <Wheel active={active} onSelect={setActive} mode={mode} />
              <ActiveKeyCard active={active} onSelect={setActive} mode={mode} />
            </div>
          </>
        )}
      </Suspense>
      <p className="mt-auto text-xs text-ink-mute">Camelot v{__APP_VERSION__}</p>
    </main>
  )
}

function App() {
  return (
    <>
      <UpdateBanner />
      <AuthGate>{(ctx) => <Main {...ctx} />}</AuthGate>
    </>
  )
}

export default App
