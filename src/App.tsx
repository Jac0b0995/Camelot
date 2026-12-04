import { useState } from 'react'
import ActiveKeyCard from './components/card/ActiveKeyCard'
import NotationSelector from './components/header/NotationSelector'
import Wheel from './components/wheel/Wheel'
import { storageService } from './services/storageService'
import type { KeyId, NotationMode } from './types'

const MODES: NotationMode[] = ['dual', 'camelot', 'openkey', 'classic']

function loadMode(): NotationMode {
  const saved = storageService.get<NotationMode>('notation')
  return saved && MODES.includes(saved) ? saved : 'dual'
}

function App() {
  const [active, setActive] = useState<KeyId>('8B')
  const [mode, setMode] = useState<NotationMode>(loadMode)

  const changeMode = (m: NotationMode) => {
    setMode(m)
    storageService.set('notation', m)
  }

  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-slate-900 p-4">
      <NotationSelector mode={mode} onChange={changeMode} />
      <div className="flex w-full flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center">
        <Wheel active={active} onSelect={setActive} mode={mode} />
        <ActiveKeyCard active={active} onSelect={setActive} mode={mode} />
      </div>
    </main>
  )
}

export default App
