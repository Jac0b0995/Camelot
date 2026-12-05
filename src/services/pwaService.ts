import { registerSW } from 'virtual:pwa-register'

/** Registra el service worker (solo en build) y pide almacenamiento persistente. */
export function initPwa(): void {
  try {
    registerSW({ immediate: true })
    // Evita que Safari/iOS borre localStorage (device_id, pase offline) por inactividad
    navigator.storage?.persist?.().catch(() => {})
  } catch {
    /* contexto sin service worker (p. ej. http en la red local): la app sigue sin PWA */
  }
}
