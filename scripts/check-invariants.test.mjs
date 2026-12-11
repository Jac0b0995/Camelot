import { describe, expect, it } from 'vitest'
import {
  checkInv1,
  checkInv3,
  checkInv6,
  checkTheoryOfflineBoundary,
  checkWrangler,
  esModuloTeoria,
  listarArchivos,
} from './check-invariants.mjs'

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

describe('INV-3 frontera offline de teoria', () => {
  const chk = (texto) => checkTheoryOfflineBoundary([{ ruta: 'src/data/moves.ts', texto }])
  it('pasa con modulo puro y con menciones en comentarios', () => {
    expect(chk("import { wrap } from './theory/keyMath'\nexport const a = 1")).toEqual([])
    expect(chk('// usa fetch( y services/ aqui\n/* @supabase/ */ export const a = 1')).toEqual([])
  })
  it('rechaza services, supabase y fetch sin exponer el texto', () => {
    expect(chk("import { x } from '../services/api'")).toEqual([{ regla: 'INV-3', archivo: 'src/data/moves.ts' }])
    expect(chk("import '../services/efecto'")).toHaveLength(1)
    expect(chk("const m = await import('../services/x')")).toHaveLength(1)
    expect(chk("import { c } from '@supabase/supabase-js'")).toHaveLength(1)
    expect(chk('const r = await fetch(url)')).toHaveLength(1)
    expect(JSON.stringify(chk('fetch(secretoXYZ)'))).not.toContain('secretoXYZ')
  })
  it('esModuloTeoria cubre los modulos puros y normaliza separadores', () => {
    expect(esModuloTeoria('src\\data\\theory\\pitch.ts')).toBe(true)
    expect(esModuloTeoria('src/data/cabina.ts')).toBe(true)
    expect(esModuloTeoria('src/features/cabina/cabinaViewModel.ts')).toBe(true)
    expect(esModuloTeoria('src/features/library/libraryParser.ts')).toBe(true)
    expect(esModuloTeoria('src\\features\\library\\sanitize.ts')).toBe(true)
    expect(esModuloTeoria('src/features/pwa/iosInstall.ts')).toBe(true)
    expect(esModuloTeoria('src\\features\\pwa\\iosInstall.ts')).toBe(true)
    expect(esModuloTeoria('src/features/pwa/iosInstall.test.ts')).toBe(false)
    expect(esModuloTeoria('src/features/pwa/IosInstallBanner.tsx')).toBe(false)
    expect(esModuloTeoria('src/features/library/sanitize.test.ts')).toBe(false)
    expect(esModuloTeoria('src/data/moves.test.ts')).toBe(false)
    expect(esModuloTeoria('src/services/pwaService.ts')).toBe(false)
  })
  it('esModuloTeoria protege los modulos puros de crate (rutas POSIX y Windows)', () => {
    for (const f of ['crateEngine', 'crateViewModel', 'crateMessages', 'crateReducer', 'crateActions', 'crateFilterState', 'crateStatsView', 'crateIntents', 'crateBreaks']) {
      expect(esModuloTeoria(`src/features/crate/${f}.ts`)).toBe(true)
      expect(esModuloTeoria(`src\\features\\crate\\${f}.ts`)).toBe(true)
      expect(esModuloTeoria(`src/features/crate/${f}.test.ts`)).toBe(false)
      expect(esModuloTeoria(`src\\features\\crate\\${f}.test.ts`)).toBe(false)
    }
  })
  it('crate: useCrate.ts y *.tsx quedan libres para importar services/libraryFile', () => {
    for (const f of ['useCrate.ts', 'CrateView.tsx', 'CrateRow.tsx', 'CrateToolbar.tsx', 'CrateFilters.tsx']) {
      expect(esModuloTeoria(`src/features/crate/${f}`)).toBe(false)
      expect(esModuloTeoria(`src\\features\\crate\\${f}`)).toBe(false)
    }
  })
  it('crate: un modulo puro que importa services/, supabase o fetch falla INV-3 sin exponer texto', () => {
    const ruta = 'src/features/crate/crateEngine.ts'
    for (const texto of [
      "import { x } from '../../services/libraryFile'",
      "import { c } from '@supabase/supabase-js'",
      'await fetch(url)',
    ]) {
      expect(checkTheoryOfflineBoundary([{ ruta, texto }])).toEqual([{ regla: 'INV-3', archivo: ruta }])
    }
    expect(checkTheoryOfflineBoundary([{ ruta, texto: "import { a } from '../library/libraryParser'" }])).toEqual([])
  })
  it('INV-1 cubre archivos nuevos de data y features', () => {
    const r = checkInv1([
      { ruta: 'src/data/theory/x.ts', texto: telFalso },
      { ruta: 'src/features/cabina/cabinaViewModel.ts', texto: mailFalso },
    ])
    expect(r).toHaveLength(2)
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

describe('listarArchivos (trackeados + nuevos)', () => {
  it('quita duplicados, vacios y CRLF', () => {
    expect(listarArchivos('a.ts\r\nb.ts\r\na.ts\r\n\r\n', () => true)).toEqual(['a.ts', 'b.ts'])
  })
  it('descarta archivos borrados en disco y conserva rutas con tildes', () => {
    const r = listarArchivos('src/viejo.ts\nsrc/teoría/ñandú.ts', (f) => f !== 'src/viejo.ts')
    expect(r).toEqual(['src/teoría/ñandú.ts'])
  })
  it('un archivo nuevo en src/ con dato privado falla INV-1', () => {
    const [ruta] = listarArchivos('src/features/nuevo.ts', () => true)
    expect(checkInv1([{ ruta, texto: telFalso }])).toEqual([{ regla: 'INV-1', archivo: ruta }])
  })
})

describe('WRANGLER', () => {
  it('detecta en disco o en git', () => {
    expect(checkWrangler([], () => false)).toEqual([])
    expect(checkWrangler(['wrangler.toml'], () => false)).toHaveLength(1)
    expect(checkWrangler([], (n) => n === 'wrangler.jsonc')).toHaveLength(1)
  })
})
