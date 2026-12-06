// Validador unico de variables de Supabase (INV-6): nunca imprime valores.
// Uso: node scripts/check-env.mjs [--require]
//   --require : falla si falta alguna variable (CI/deploy).
//   sin flag  : si ambas estan vacias avisa y sale 0; formato invalido o una sola -> exit 1.
import { existsSync, readFileSync } from 'node:fs'

const require_ = process.argv.includes('--require')
const inCI = process.env.GITHUB_ACTIONS === 'true'

const fail = (msg) => {
  console.log(`${inCI ? '::error::' : 'ERROR: '}${msg}`)
  process.exit(1)
}

// En local, completa desde .env.local / .env si la variable no viene del entorno.
function fromFiles(name) {
  for (const f of ['.env.local', '.env']) {
    if (!existsSync(f)) continue
    for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=(.*)$/)
      if (m && m[1] === name && m[2] !== '') return m[2]
    }
  }
  return ''
}

const read = (name) => process.env[name] ?? (inCI ? '' : fromFiles(name))
const url = read('VITE_SUPABASE_URL')
const key = read('VITE_SUPABASE_ANON_KEY')

if (inCI) {
  if (url) console.log(`::add-mask::${url}`)
  if (key) console.log(`::add-mask::${key}`)
}

if (!url && !key) {
  if (require_) fail('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY')
  console.log('Aviso: variables de Supabase vacias (modo local sin configurar). Ver .env.example')
  process.exit(0)
}
if (!url) fail('Falta VITE_SUPABASE_URL')
if (!key) fail('Falta VITE_SUPABASE_ANON_KEY')

if (/\s/.test(url)) fail('VITE_SUPABASE_URL contiene espacios o saltos de linea')
if (/\s/.test(key)) fail('VITE_SUPABASE_ANON_KEY contiene espacios o saltos de linea')
if (/["']/.test(url) || /["']/.test(key)) fail('Las variables no deben llevar comillas')
if (!/^https:\/\/[^/]+\.supabase\.co$/.test(url)) {
  fail('VITE_SUPABASE_URL debe ser https://<proyecto>.supabase.co sin barra final')
}
if (key.startsWith('sb_secret_')) {
  fail('VITE_SUPABASE_ANON_KEY es una clave secreta (sb_secret_): usa la publishable')
}
try {
  const role = JSON.parse(Buffer.from(key.split('.')[1] || '', 'base64url').toString()).role
  if (role === 'service_role') fail('VITE_SUPABASE_ANON_KEY es service_role: usa la anon/publishable')
} catch {
  /* no es JWT (sb_publishable_...): correcto */
}

console.log('Variables de Supabase OK')
