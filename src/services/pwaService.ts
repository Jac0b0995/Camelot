import { registerSW } from 'virtual:pwa-register'
import { crearForzadorUpdate, programarChequeos } from './updateThrottle'

let registro: ServiceWorkerRegistration | null = null
let chequeoPendiente = false
let needRefresh = false
let applying = false
let chequeosActivos = false
let updateSW: ((reload?: boolean) => Promise<void>) | null = null
const listeners = new Set<() => void>()

function notify(): void {
  listeners.forEach((cb) => cb())
}

/** Store reactivo para useSyncExternalStore: ¿hay una versión nueva esperando? */
export const pwaUpdate = {
  subscribe(cb: () => void): () => void {
    listeners.add(cb)
    return () => {
      listeners.delete(cb)
    }
  },
  getSnapshot(): boolean {
    return needRefresh
  },
  /** Activa el SW en espera y recarga. No toca localStorage ni caches (INV-3). */
  async apply(): Promise<void> {
    if (applying || !updateSW) return
    applying = true
    try {
      await updateSW(true)
    } finally {
      applying = false
    }
  },
}

const forzador = crearForzadorUpdate({
  update: () => (registro ? registro.update() : Promise.resolve()),
  getWaiting: () => registro?.waiting,
  onWaiting: () => {
    if (needRefresh) return
    needRefresh = true
    notify()
  },
})

/**
 * Chequeo inmediato de versión nueva (p. ej. ante error de config/auth). Si el SW aún no
 * se registró, queda pendiente y corre al registrarse. No toca storage, caches ni sesión (INV-3).
 */
export function forzarChequeo(): void {
  if (!registro) {
    chequeoPendiente = true
    return
  }
  void forzador()
}

/** Registra el service worker (solo en build) y pide almacenamiento persistente. */
export function initPwa(): void {
  try {
    updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        needRefresh = true
        notify()
      },
      onRegisteredSW(_url, reg) {
        if (!reg) return
        registro = reg
        if (chequeoPendiente) {
          chequeoPendiente = false
          void forzador?.()
        }
        if (chequeosActivos) return
        chequeosActivos = true
        programarChequeos(() => reg.update())
      },
    })
    // Evita que Safari/iOS borre localStorage (device_id, pase offline) por inactividad
    navigator.storage?.persist?.().catch(() => {})
  } catch {
    /* contexto sin service worker (p. ej. http en la red local): la app sigue sin PWA */
  }
}
