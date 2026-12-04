import { useEffect, useState } from 'react'
import ActiveKeyCard from './components/card/ActiveKeyCard'
import ThemeToggle from './components/header/ThemeToggle'
import NotationSelector from './components/header/NotationSelector'
import Wheel from './components/wheel/Wheel'
import AuthGate from './features/auth/AuthGate'
import { storageService } from './services/storageService'
import type { KeyId, NotationMode, Theme } from './types'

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

function Main() {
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
      <div className="flex w-full flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center">
        <Wheel active={active} onSelect={setActive} mode={mode} />
        <ActiveKeyCard active={active} onSelect={setActive} mode={mode} />
      </div>
    </main>
  )
}

function App() {
  return (
    <AuthGate>
      <Main />
    </AuthGate>
  )
}

export default App
