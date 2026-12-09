import { useEffect, useState } from 'react'
import { wakeLockAction, type WakeLockStatus } from './appMode'

/** Mejora progresiva (ADR-004): nunca lanza; sin soporte devuelve 'unsupported'. */
export function useWakeLock(enabled: boolean): WakeLockStatus {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const [status, setStatus] = useState<WakeLockStatus>(supported ? 'inactive' : 'unsupported')

  useEffect(() => {
    if (!supported) return
    let sentinel: WakeLockSentinel | null = null
    let cancelled = false

    const sync = async () => {
      const action = wakeLockAction(enabled, document.visibilityState === 'visible' ? 'visible' : 'hidden', sentinel !== null)
      if (action !== 'request') return
      try {
        const s = await navigator.wakeLock.request('screen')
        if (cancelled) {
          void s.release().catch(() => {})
          return
        }
        sentinel = s
        setStatus('active')
        s.addEventListener('release', () => {
          if (sentinel === s) {
            sentinel = null
            setStatus('inactive')
          }
        })
      } catch {
        if (!cancelled) setStatus('error')
      }
    }

    void sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', sync)
      const s = sentinel
      sentinel = null
      if (s) void s.release().catch(() => {})
    }
  }, [enabled, supported])

  return enabled ? status : supported ? 'inactive' : 'unsupported'
}
