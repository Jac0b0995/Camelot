import { describe, expect, it } from 'vitest'
import {
  IOS_INSTALL_DISMISS_MS,
  detectIosBrowser,
  readIosBrowserEnv,
  shouldShowIosInstall,
  type IosBrowserEnv,
} from './iosInstall'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 12_4 like Mac OS X) AppleWebKit/605.1.15 Version/12.1 Mobile/15E148 Safari/604.1'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.4 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36'
const WINPHONE = 'Mozilla/5.0 (Windows Phone 10.0; Android 6.0.1; Microsoft; Lumia 950) AppleWebKit/537.36 Chrome/52.0 Mobile Safari/537.36 Edge/15.15254'

const iphone: IosBrowserEnv = { userAgent: IPHONE }
const DAY = 24 * 60 * 60 * 1000
const NOW = 1_800_000_000_000

describe('detectIosBrowser', () => {
  it('iPhone Safari', () => expect(detectIosBrowser(iphone)).toBe(true))
  it('iPad UA clásico', () => expect(detectIosBrowser({ userAgent: IPAD })).toBe(true))
  it('iPadOS modo escritorio (Macintosh + touch)', () => {
    expect(detectIosBrowser({ userAgent: MAC, platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true)
  })
  it('macOS escritorio sin touch', () => {
    expect(detectIosBrowser({ userAgent: MAC, platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false)
  })
  it('Android, Windows y Windows Phone no son iOS', () => {
    expect(detectIosBrowser({ userAgent: ANDROID })).toBe(false)
    expect(detectIosBrowser({ userAgent: WINDOWS })).toBe(false)
    expect(detectIosBrowser({ userAgent: WINPHONE })).toBe(false)
  })
  it('standalone (navigator o display-mode) no es navegador', () => {
    expect(detectIosBrowser({ ...iphone, standaloneNav: true })).toBe(false)
    expect(detectIosBrowser({ ...iphone, displayModeStandalone: true })).toBe(false)
  })
})

describe('shouldShowIosInstall', () => {
  it('primera visita', () => expect(shouldShowIosInstall(iphone, null, NOW)).toBe(true))
  it('descartado hace 1 día: oculto', () => expect(shouldShowIosInstall(iphone, NOW - DAY, NOW)).toBe(false))
  it('descartado hace 13 días 23 h: oculto', () => {
    expect(shouldShowIosInstall(iphone, NOW - (14 * DAY - 60 * 60 * 1000), NOW)).toBe(false)
  })
  it('descartado hace exactamente 14 días: visible', () => {
    expect(shouldShowIosInstall(iphone, NOW - IOS_INSTALL_DISMISS_MS, NOW)).toBe(true)
  })
  it('nueva ingesta posterior al descarte: visible', () => {
    expect(shouldShowIosInstall(iphone, NOW - 2 * DAY, NOW, NOW - DAY)).toBe(true)
  })
  it('ingesta anterior o igual al descarte: oculto', () => {
    expect(shouldShowIosInstall(iphone, NOW - 2 * DAY, NOW, NOW - 3 * DAY)).toBe(false)
    expect(shouldShowIosInstall(iphone, NOW - 2 * DAY, NOW, NOW - 2 * DAY)).toBe(false)
    expect(shouldShowIosInstall(iphone, NOW - 2 * DAY, NOW, null)).toBe(false)
  })
  it('descarte corrupto: visible', () => {
    for (const bad of [Number.NaN, 0, -1]) expect(shouldShowIosInstall(iphone, bad, NOW)).toBe(true)
  })
  it('standalone: siempre oculto aunque haya nueva ingesta', () => {
    const env = { ...iphone, standaloneNav: true }
    expect(shouldShowIosInstall(env, null, NOW)).toBe(false)
    expect(shouldShowIosInstall(env, NOW - 2 * DAY, NOW, NOW)).toBe(false)
  })
})

describe('readIosBrowserEnv', () => {
  it('en Node no lanza y devuelve entorno no-iOS', () => {
    const env = readIosBrowserEnv()
    expect(typeof env.userAgent).toBe('string')
    expect(detectIosBrowser(env)).toBe(false)
  })
})
