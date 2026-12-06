import { describe, expect, it } from 'vitest'
import { checkInv1, checkInv3, checkInv6, checkWrangler } from './check-invariants.mjs'

// Datos sinteticos construidos en tiempo de ejecucion (no son datos reales).
const telFalso = '+' + '57' + '3' + '1'.repeat(9)
const mailFalso = ['alguien', 'empresa-real.co'].join('@')
const jwt = (role) => {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return `${b({ alg: 'HS256' })}.${b({ role })}.firma`
}
const appOk = '<UpdateBanner />\n<AuthGate>'
const viteOk = "urlPattern: .supabase.co, handler: 'NetworkOnly'"
const base = { pwa: '', banner: '', app: appOk, vite: viteOk }

describe('INV-1', () => {
  it('permite marcador y correos de ejemplo', () => {
    expect(checkInv1([{ ruta: 'a.ts', texto: 'x +573000000000 y a@example.com' }])).toEqual([])
  })
  it('rechaza telefono real sin exponer el valor', () => {
    const r = checkInv1([{ ruta: 'a.ts', texto: telFalso }])
    expect(r).toEqual([{ regla: 'INV-1', archivo: 'a.ts' }])
    expect(JSON.stringify(r)).not.toContain(telFalso)
  })
  it('rechaza correo real', () => {
    expect(checkInv1([{ ruta: 'a.ts', texto: mailFalso }])).toHaveLength(1)
  })
})

describe('INV-3', () => {
  it('pasa con config correcta', () => expect(checkInv3(base)).toEqual([]))
  it('rechaza APIs prohibidas', () => {
    expect(checkInv3({ ...base, pwa: 'localStorage.x' })).toHaveLength(1)
    expect(checkInv3({ ...base, banner: 'caches.delete(1)' })).toHaveLength(1)
  })
  it('ignora menciones en comentarios', () => {
    expect(checkInv3({ ...base, pwa: '// no localStorage\n/* caches.delete */ x()' })).toEqual([])
  })
  it('rechaza orden invertido o banner ausente', () => {
    expect(checkInv3({ ...base, app: '<AuthGate><UpdateBanner />' })).toHaveLength(1)
    expect(checkInv3({ ...base, app: '<AuthGate>' })).toHaveLength(1)
  })
  it('rechaza falta de NetworkOnly', () => {
    expect(checkInv3({ ...base, vite: '.supabase.co' })).toHaveLength(1)
  })
})

describe('INV-6', () => {
  it('rechaza sb_secret_ y JWT service_role', () => {
    const tok = 'sb_secret_' + 'a'.repeat(24)
    expect(checkInv6([{ ruta: 'a', texto: tok }], [])).toEqual([{ regla: 'INV-6', archivo: 'a' }])
    expect(checkInv6([{ ruta: 'b', texto: jwt('service_role') }], [])).toHaveLength(1)
  })
  it('acepta JWT anon', () => {
    expect(checkInv6([{ ruta: 'b', texto: jwt('anon') }], [])).toEqual([])
  })
  it('rechaza .env* trackeado salvo .env.example', () => {
    expect(checkInv6([], ['.env.example'])).toEqual([])
    expect(checkInv6([], ['.env'])).toHaveLength(1)
    expect(checkInv6([], ['.env.local'])).toHaveLength(1)
  })
})

describe('WRANGLER', () => {
  it('detecta en disco o en git', () => {
    expect(checkWrangler([], () => false)).toEqual([])
    expect(checkWrangler(['wrangler.toml'], () => false)).toHaveLength(1)
    expect(checkWrangler([], (n) => n === 'wrangler.jsonc')).toHaveLength(1)
  })
})
