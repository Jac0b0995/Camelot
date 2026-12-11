// Guardrail de invariantes del proyecto (Node puro, sin dependencias).
// Nunca imprime valores encontrados: solo el codigo de regla y el archivo.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const esTest = (f) => /\.test\./.test(f)

export const WHATSAPP_MARCADOR = '+573000000000'
const DOMINIOS_EJEMPLO = ['example.com', 'example.org', 'example.net']

const RE_TEL = /\+\d{10,15}/g
const RE_EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g
const RE_SB_SECRET = /sb_secret_[A-Za-z0-9_-]{20,}/
const RE_JWT = /eyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g

export function checkInv1(archivos) {
  const fallos = []
  for (const { ruta, texto } of archivos) {
    const telMalo = (texto.match(RE_TEL) ?? []).some((t) => t !== WHATSAPP_MARCADOR)
    const mailMalo = (texto.match(RE_EMAIL) ?? []).some(
      (m) => !DOMINIOS_EJEMPLO.includes(m.split('@')[1].toLowerCase()),
    )
    if (telMalo || mailMalo) fallos.push({ regla: 'INV-1', archivo: ruta })
  }
  return fallos
}

// Los comentarios pueden mencionar las APIs prohibidas; solo se revisa codigo.
function sinComentarios(texto) {
  return texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

export function checkInv3({ pwa, banner, app, vite }) {
  const fallos = []
  const prohibido = /localStorage|caches\.delete|unregister|\.clear\(/
  if (prohibido.test(sinComentarios(pwa))) fallos.push({ regla: 'INV-3', archivo: 'src/services/pwaService.ts' })
  if (prohibido.test(sinComentarios(banner))) fallos.push({ regla: 'INV-3', archivo: 'src/components/UpdateBanner.tsx' })
  const idxBanner = app.indexOf('<UpdateBanner')
  const idxAuthGate = app.indexOf('<AuthGate')
  if (!(idxBanner !== -1 && idxAuthGate !== -1 && idxBanner < idxAuthGate)) {
    fallos.push({ regla: 'INV-3', archivo: 'src/App.tsx' })
  }
  if (!(vite.includes('NetworkOnly') && vite.includes('.supabase.co'))) {
    fallos.push({ regla: 'INV-3', archivo: 'vite.config.ts' })
  }
  return fallos
}

// Modulos puros de teoria y cabina: deben funcionar 100% offline (INV-3).
export function esModuloTeoria(ruta) {
  const r = ruta.replace(/\\/g, '/')
  if (esTest(r)) return false
  return (
    r.startsWith('src/data/theory/') ||
    r.startsWith('src/features/library/') ||
    ['src/data/moves.ts', 'src/data/harmony.ts', 'src/data/cabina.ts'].includes(r) ||
    [
      'src/features/theory/harmonyEngine.ts',
      'src/features/theory/theoryViewModel.ts',
      'src/features/cabina/cabinaViewModel.ts',
      'src/features/pwa/iosInstall.ts',
      // Mesa Crate (F3-03): solo los 5 modulos puros; useCrate.ts y *.tsx quedan libres
      // para importar src/services/libraryFile.ts.
      'src/features/crate/crateEngine.ts',
      'src/features/crate/crateViewModel.ts',
      'src/features/crate/crateMessages.ts',
      'src/features/crate/crateReducer.ts',
      'src/features/crate/crateActions.ts',
      'src/features/crate/crateFilterState.ts',
      'src/features/crate/crateStatsView.ts',
      // F3-04: Intenciones y Rupturas Seguras (puros)
      'src/features/crate/crateIntents.ts',
      'src/features/crate/crateBreaks.ts',
    ].includes(r)
  )
}

export function checkTheoryOfflineBoundary(archivos) {
  const fallos = []
  const prohibido = [
    /(?:from\s+|import\s*\(?)\s*['"][^'"]*\bservices\//,
    /@supabase\//,
    /\bfetch\s*\(/,
  ]
  for (const { ruta, texto } of archivos) {
    const codigo = sinComentarios(texto)
    if (prohibido.some((re) => re.test(codigo))) fallos.push({ regla: 'INV-3', archivo: ruta })
  }
  return fallos
}

function tieneJwtServiceRole(texto) {
  for (const m of texto.matchAll(RE_JWT)) {
    try {
      const payload = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8'))
      if (payload?.role === 'service_role') return true
    } catch {
      // no es JWT valido: se ignora
    }
  }
  return false
}

export function checkInv6(archivos, tracked) {
  const fallos = []
  for (const { ruta, texto } of archivos) {
    if (RE_SB_SECRET.test(texto) || tieneJwtServiceRole(texto)) {
      fallos.push({ regla: 'INV-6', archivo: ruta })
    }
  }
  for (const f of tracked) {
    const base = f.split('/').pop()
    if (/^\.env($|\.)/.test(base) && base !== '.env.example') {
      fallos.push({ regla: 'INV-6', archivo: f })
    }
  }
  return fallos
}

export function checkWrangler(tracked, existe) {
  const nombres = ['wrangler.toml', 'wrangler.json', 'wrangler.jsonc']
  const fallos = []
  for (const n of nombres) {
    if (existe(n) || tracked.includes(n)) fallos.push({ regla: 'WRANGLER', archivo: n })
  }
  return fallos
}

function listarDir(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e)
    if (statSync(p).isDirectory()) listarDir(p, acc)
    else acc.push(p.replaceAll('\\', '/'))
  }
  return acc
}

function leer(ruta) {
  try {
    return readFileSync(ruta, 'utf8')
  } catch {
    return ''
  }
}

// Une trackeados + nuevos no ignorados; sin duplicados y sin los borrados en disco.
export function listarArchivos(salidaGit, existe) {
  return [...new Set(salidaGit.split(/\r?\n/).filter(Boolean))].filter((f) => existe(f))
}

export function main() {
  // core.quotepath=false: evita que Git escape tildes/ñ y existsSync descarte la ruta.
  const tracked = listarArchivos(
    execFileSync(
      'git',
      ['-c', 'core.quotepath=false', 'ls-files', '--cached', '--others', '--exclude-standard'],
      { encoding: 'utf8' },
    ),
    existsSync,
  )

  const src = tracked
    .filter((f) => f.startsWith('src/') && !esTest(f))
    .map((ruta) => ({ ruta, texto: leer(ruta) }))

  const excluidoInv6 = (f) =>
    /^(docs|_bmad[^/]*|\.claude)\//.test(f) || esTest(f) || f.startsWith('scripts/check-invariants')
  const esBinario = (f) => /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|pdf|zip)$/i.test(f)
  const rutasInv6 = [
    ...tracked.filter((f) => !excluidoInv6(f) && !esBinario(f) && existsSync(f)),
    ...(existsSync('dist') ? listarDir('dist').filter((f) => !esBinario(f)) : []),
  ]
  const archivos6 = rutasInv6.map((ruta) => ({ ruta, texto: leer(ruta) }))

  const fallos = [
    ...checkInv1(src),
    ...checkInv3({
      pwa: leer('src/services/pwaService.ts'),
      banner: leer('src/components/UpdateBanner.tsx'),
      app: leer('src/App.tsx'),
      vite: leer('vite.config.ts'),
    }),
    ...checkTheoryOfflineBoundary(src.filter((a) => esModuloTeoria(a.ruta))),
    ...checkInv6(archivos6, tracked),
    ...checkWrangler(tracked, existsSync),
  ]

  if (fallos.length) {
    for (const { regla, archivo } of fallos) console.error(`${regla} ${archivo}`)
    process.exit(1)
  }
  console.log('Invariantes OK (INV-1, INV-3, INV-6, WRANGLER)')
}

if (Boolean(process.argv[1]) && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main()
}
