// Ejecuta todos los chequeos en orden y se detiene en el primer fallo.
import { spawnSync } from 'node:child_process'

const pasos = ['typecheck', 'lint', 'test', 'build', 'check:invariants']
const resultados = []
let fallo = false

for (const paso of pasos) {
  console.log(`\n=== npm run ${paso} ===`)
  const r = spawnSync('npm', ['run', paso], { stdio: 'inherit', shell: true })
  const ok = r.status === 0
  resultados.push({ paso, ok })
  if (!ok) {
    fallo = true
    break
  }
}

console.log('\n=== Resumen ===')
for (const { paso, ok } of resultados) console.log(`${ok ? 'OK   ' : 'FALLO'} ${paso}`)
for (const paso of pasos.slice(resultados.length)) console.log(`OMITIDO ${paso}`)
process.exit(fallo ? 1 : 0)
