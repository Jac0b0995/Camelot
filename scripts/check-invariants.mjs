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
      // F4-01: reglas puras de 1 PC + 1 Movil (fail-open). El servicio vive en src/services.
      'src/features/devices/deviceSlotPolicy.ts',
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

export const RUTA_SQL_SLOTS = 'supabase/migrations/003_device_slots.sql'
export const RUTA_SQL_AUDIT = 'supabase/migrations/004_client_errors_admin_actions.sql'
export const RUTA_WORKFLOW_STAGING = '.github/workflows/deploy-staging.yml'

// Los comentarios SQL pueden nombrar cosas prohibidas; solo se revisa codigo.
function sqlSinComentarios(texto) {
  return texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--.*$/gm, '')
}

// F4-01: guardas estaticas de la migracion de device_slots (RLS estricta, 1 PC + 1 Movil sin carreras).
// Nunca imprime el texto: solo regla, archivo y un codigo fijo del chequeo que falla.
export function checkDeviceSlotsSql(texto, ruta = RUTA_SQL_SLOTS) {
  const sql = sqlSinComentarios(texto)
  const debe = [
    ['rls', /ALTER\s+TABLE\s+public\.device_slots\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/i],
    ['unique-tipo', /UNIQUE\s*\(\s*user_id\s*,\s*device_type\s*\)/i],
    ['unique-device', /UNIQUE\s*\(\s*user_id\s*,\s*device_id\s*\)/i],
    ['cascade', /REFERENCES\s+public\.profiles\s*\(\s*id\s*\)\s+ON\s+DELETE\s+CASCADE/i],
    ['check-tipo', /CHECK\s*\(\s*device_type\s+IN\s*\(\s*'desktop'\s*,\s*'mobile'\s*\)\s*\)/i],
    ['revoke-tabla', /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.device_slots\s+FROM\s+PUBLIC\s*,\s*anon\s*,\s*authenticated/i],
    ['select-propio', /FOR\s+SELECT[\s\S]*?USING\s*\(\s*auth\.uid\(\)\s*=\s*user_id\s*\)/i],
    ['rpc-definer', /FUNCTION\s+public\.claim_device_slot[\s\S]*?SECURITY\s+DEFINER\s+SET\s+search_path\s*=\s*public/i],
    ['rpc-lock', /pg_advisory_xact_lock\s*\(/i],
    ['rpc-revoke', /REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.claim_device_slot\([^)]*\)\s+FROM\s+PUBLIC\s*,\s*anon/i],
  ]
  const noDebe = [
    ['politica-abierta', /(USING|WITH\s+CHECK)\s*\(\s*true\s*\)/i],
    ['grant-anon', /\bTO\s+[^;\n]*\b(anon|public)\b/i],
    ['service-role', /service_role|sb_secret_/i],
    ['politica-escritura', /CREATE\s+POLICY[^;]*?ON\s+public\.device_slots\s+FOR\s+(INSERT|UPDATE|ALL)\b/i],
  ]
  const fallos = []
  for (const [codigo, re] of debe) if (!re.test(sql)) fallos.push({ regla: 'DEVICE-SLOTS-SQL', archivo: ruta, detalle: codigo })
  for (const [codigo, re] of noDebe) if (re.test(sql)) fallos.push({ regla: 'DEVICE-SLOTS-SQL', archivo: ruta, detalle: codigo })
  return fallos
}

// Cuerpo de una funcion (desde su CREATE hasta el siguiente CREATE FUNCTION o fin de archivo).
function cuerpoFuncion(sql, nombre) {
  const ini = sql.search(new RegExp(`CREATE\\s+OR\\s+REPLACE\\s+FUNCTION\\s+public\\.${nombre}\\s*\\(`, 'i'))
  if (ini < 0) return ''
  const resto = sql.slice(ini + 20)
  const fin = resto.search(/CREATE\s+OR\s+REPLACE\s+FUNCTION/i)
  return fin < 0 ? resto : resto.slice(0, fin)
}

// F4-02: guardas estaticas de la migracion de client_errors / admin_actions (RLS, auditoria inmutable, sin PII).
// Nunca imprime el texto: solo regla, archivo y un codigo fijo del chequeo que falla.
export function checkAuditSql(texto, ruta = RUTA_SQL_AUDIT) {
  const sql = sqlSinComentarios(texto)
  const admin = ['admin_credit_30_days', 'admin_set_access', 'admin_reset_devices', 'admin_set_whatsapp']
  const debe = [
    ['rls-client-errors', /ALTER\s+TABLE\s+public\.client_errors\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/i],
    ['rls-admin-actions', /ALTER\s+TABLE\s+public\.admin_actions\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/i],
    ['revoke-client-errors', /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.client_errors\s+FROM\s+PUBLIC\s*,\s*anon\s*,\s*authenticated/i],
    ['revoke-admin-actions', /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.admin_actions\s+FROM\s+PUBLIC\s*,\s*anon\s*,\s*authenticated/i],
    ['grant-admin-actions-solo-select', /GRANT\s+SELECT\s+ON\s+TABLE\s+public\.admin_actions\s+TO\s+authenticated\s*;/i],
    ['select-solo-admin', /ON\s+public\.admin_actions\s+FOR\s+SELECT[\s\S]*?USING\s*\(\s*public\.is_admin\(\)\s*\)/i],
    ['log-definer', /FUNCTION\s+public\.log_client_error[\s\S]*?SECURITY\s+DEFINER\s+SET\s+search_path\s*=\s*public/i],
    ['log-uid-servidor', /auth\.uid\(\)/i],
    ['log-limite-usuario', />=\s*10\b/],
    ['log-limite-anon', />=\s*60\b/],
    ['log-revoke', /REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.log_client_error\([^)]*\)\s+FROM\s+PUBLIC\s*;/i],
  ]
  const noDebe = [
    ['politica-abierta', /(USING|WITH\s+CHECK)\s*\(\s*true\s*\)/i],
    ['service-role', /service_role|sb_secret_/i],
    ['politica-escritura', /CREATE\s+POLICY[^;]*?ON\s+public\.(admin_actions|client_errors)\s+FOR\s+(INSERT|UPDATE|ALL)\b/i],
    ['politica-delete-auditoria', /CREATE\s+POLICY[^;]*?ON\s+public\.admin_actions\s+FOR\s+DELETE\b/i],
    ['grant-escritura-auditoria', /GRANT\s+[^;]*\b(INSERT|UPDATE|DELETE|ALL)\b[^;]*\s+ON\s+(TABLE\s+)?public\.admin_actions/i],
    ['grant-tabla-anon', /GRANT\s+[^;]*\s+ON\s+(TABLE\s+)?public\.(admin_actions|client_errors)\s+TO\s+[^;]*\b(anon|public)\b/i],
    ['log-user-id-argumento', /p_user_id/i],
    ['log-excepcion', /RAISE\s+EXCEPTION/i, 'log_client_error'],
    ['pii-en-reporte', /\b(email|user_agent\b|ip_address|inet_client_addr)/i, 'log_client_error'],
  ]
  const fallos = []
  const falla = (detalle) => fallos.push({ regla: 'AUDIT-SQL', archivo: ruta, detalle })
  for (const [codigo, re] of debe) if (!re.test(sql)) falla(codigo)
  for (const [codigo, re, fn] of noDebe) if (re.test(fn ? cuerpoFuncion(sql, fn) : sql)) falla(codigo)
  for (const fn of admin) {
    const cuerpo = cuerpoFuncion(sql, fn)
    if (!/SECURITY\s+DEFINER\s+SET\s+search_path\s*=\s*public/i.test(cuerpo)) falla(`${fn}-definer`)
    if (!/NOT\s+public\.is_admin\(\)/i.test(cuerpo)) falla(`${fn}-is-admin`)
    if (!/INSERT\s+INTO\s+public\.admin_actions/i.test(cuerpo)) falla(`${fn}-audita`)
    if (!new RegExp(`REVOKE\\s+ALL\\s+ON\\s+FUNCTION\\s+public\\.${fn}\\([^)]*\\)\\s+FROM\\s+PUBLIC\\s*,\\s*anon`, 'i').test(sql)) falla(`${fn}-revoke`)
    if (new RegExp(`GRANT\\s+EXECUTE\\s+ON\\s+FUNCTION\\s+public\\.${fn}\\([^)]*\\)\\s+TO\\s+[^;]*\\b(anon|public)\\b`, 'i').test(sql)) falla(`${fn}-grant-anon`)
  }
  // Incidente 42804 (Produccion): una variable TEXT no se asigna a la columna ENUM sin cast explicito.
  if (!/access_status\s*=\s*p_status::public\.access_status_type/i.test(cuerpoFuncion(sql, 'admin_set_access'))) falla('admin_set_access-cast-enum')
  // Sin PII en la auditoria del WhatsApp: solo {"configured": bool}.
  const wa = cuerpoFuncion(sql, 'admin_set_whatsapp')
  const sinPermitido = wa.replace(/jsonb_build_object\s*\(\s*'configured'\s*,\s*v_value\s*<>\s*''\s*\)/gi, '')
  if (sinPermitido === wa || /jsonb_build_object/i.test(sinPermitido)) falla('whatsapp-sin-pii')
  return fallos
}

// F4-01: el workflow de Staging nunca debe poder desplegar sobre produccion.
export function checkStagingWorkflow(texto, ruta = RUTA_WORKFLOW_STAGING) {
  const yml = texto.replace(/(^|\s)#.*$/gm, '$1')
  const debe = [
    ['nombre-staging', /--name\s+camelot-pwa-staging(?![\w-])/],
    ['environment-staging', /^\s*environment:\s*staging\s*$/m],
    ['smoke-site-url', /\bSTAGING_SITE_URL\b/],
    ['smoke-falla-si-vacio', /-z\s+"\$\{STAGING_SITE_URL\}"[\s\S]{0,300}?exit\s+1/],
    ['necesita-ci', /needs:\s*ci\b/],
  ]
  const noDebe = [
    ['nombre-produccion', /--name\s+camelot-pwa(?![\w-])/],
    ['environment-produccion', /environment:\s*['"]?production\b/i],
    ['wrangler-config', /wrangler\.(toml|jsonc?)/],
    ['grupo-produccion', /group:\s*deploy-production/],
  ]
  const fallos = []
  for (const [codigo, re] of debe) if (!re.test(yml)) fallos.push({ regla: 'STAGING', archivo: ruta, detalle: codigo })
  for (const [codigo, re] of noDebe) if (re.test(yml)) fallos.push({ regla: 'STAGING', archivo: ruta, detalle: codigo })
  return fallos
}

export const RUTA_HEADERS = 'public/_headers'

// C-01: cabeceras HTTP de seguridad bajo /* (sin CSP: diferida). Solo emite codigos fijos.
export function checkHeaders(texto, ruta = RUTA_HEADERS) {
  const txt = texto.replace(/^\s*#.*$/gm, '')
  const fallos = []
  const falla = (detalle) => fallos.push({ regla: 'HEADERS', archivo: ruta, detalle })
  if (!/^\/\*\s*$/m.test(txt)) falla('bloque-global')
  const debe = [
    ['nosniff', /^\s+X-Content-Type-Options:\s*nosniff\s*$/im],
    ['referrer-policy', /^\s+Referrer-Policy:\s*strict-origin-when-cross-origin\s*$/im],
    ['frame-deny', /^\s+X-Frame-Options:\s*DENY\s*$/im],
  ]
  for (const [codigo, re] of debe) if (!re.test(txt)) falla(codigo)
  const pp = txt.match(/^\s+Permissions-Policy:(.*)$/im)
  if (!pp) falla('permissions-policy')
  else for (const api of ['camera', 'microphone', 'geolocation', 'payment', 'usb']) {
    if (!new RegExp(`(^|[\\s,])${api}=\\(\\)`).test(pp[1])) falla(`permissions-${api}`)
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
    ...checkDeviceSlotsSql(leer(RUTA_SQL_SLOTS)),
    ...checkAuditSql(leer(RUTA_SQL_AUDIT)),
    ...checkStagingWorkflow(leer(RUTA_WORKFLOW_STAGING)),
    ...checkHeaders(leer(RUTA_HEADERS)),
  ]

  if (fallos.length) {
    for (const { regla, archivo, detalle } of fallos) console.error(`${regla} ${archivo}${detalle ? ` [${detalle}]` : ''}`)
    process.exit(1)
  }
  console.log('Invariantes OK (INV-1, INV-3, INV-6, WRANGLER, DEVICE-SLOTS-SQL, AUDIT-SQL, STAGING, HEADERS)')
}

if (Boolean(process.argv[1]) && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main()
}
