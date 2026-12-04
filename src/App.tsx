import { useState } from 'react'
import ActiveKeyCard from './components/card/ActiveKeyCard'
import Wheel from './components/wheel/Wheel'
import type { KeyId } from './types'

function App() {
  const [active, setActive] = useState<KeyId>('8B')

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-900 p-4 lg:flex-row lg:items-start">
      <Wheel active={active} onSelect={setActive} />
      <ActiveKeyCard active={active} onSelect={setActive} />
    </main>
  )
}

export default App
