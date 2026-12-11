import type { DeviceEnv } from './deviceSlotPolicy'

/** Señales del navegador para clasificar PC/Móvil. Todas opcionales y sin User-Agent completo en la BD. */
export function readDeviceEnv(): DeviceEnv {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined
  return {
    userAgent: nav?.userAgent,
    platform: nav?.platform,
    maxTouchPoints: nav?.maxTouchPoints,
    coarsePointer: typeof window !== 'undefined' ? window.matchMedia?.('(pointer: coarse)').matches : undefined,
  }
}
