// Aviso iOS: sugerir "Añadir a pantalla de inicio" para eximir la PWA de la purga ITP de 7 días (ADR-002).
// Módulo puro: sin red, sin servicios; nunca lanza.

export const IOS_INSTALL_DISMISS_MS = 14 * 24 * 60 * 60 * 1000
export const IOS_INSTALL_DISMISSED_KEY = 'iosInstallDismissedAt'

export interface IosBrowserEnv {
  userAgent: string
  platform?: string
  maxTouchPoints?: number
  standaloneNav?: boolean
  displayModeStandalone?: boolean
}

/** true si es iPhone/iPad/iPod (incl. iPadOS en modo escritorio) en navegador, no instalada. */
export function detectIosBrowser(env: IosBrowserEnv): boolean {
  if (env.standaloneNav === true || env.displayModeStandalone === true) return false
  const ua = typeof env.userAgent === 'string' ? env.userAgent : ''
  if (/iPhone|iPad|iPod/i.test(ua)) return true
  const touch = (env.maxTouchPoints ?? 0) > 1
  return touch && (/Macintosh/i.test(ua) || env.platform === 'MacIntel')
}

export function shouldShowIosInstall(
  env: IosBrowserEnv,
  dismissedAtMs: number | null,
  nowMs: number,
  lastImportMs?: number | null,
): boolean {
  if (!detectIosBrowser(env)) return false
  if (dismissedAtMs === null || !Number.isFinite(dismissedAtMs) || dismissedAtMs <= 0) return true
  if (lastImportMs != null && Number.isFinite(lastImportMs) && lastImportMs > dismissedAtMs) return true
  return nowMs - dismissedAtMs >= IOS_INSTALL_DISMISS_MS
}

/** Lee el entorno del navegador; en Node (sin window/navigator) devuelve un entorno vacío no-iOS. */
export function readIosBrowserEnv(): IosBrowserEnv {
  const env: IosBrowserEnv = { userAgent: '' }
  try {
    if (typeof navigator !== 'undefined') {
      env.userAgent = navigator.userAgent ?? ''
      env.platform = navigator.platform
      env.maxTouchPoints = navigator.maxTouchPoints
      env.standaloneNav = (navigator as { standalone?: boolean }).standalone === true
    }
    if (typeof window !== 'undefined') {
      env.displayModeStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches === true
    }
  } catch {
    /* entorno restringido: se devuelve lo leído hasta aquí */
  }
  return env
}
