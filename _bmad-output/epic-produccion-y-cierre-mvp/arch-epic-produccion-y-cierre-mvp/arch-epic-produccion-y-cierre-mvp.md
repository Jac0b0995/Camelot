---
type: arch-epic
title: "Diseño técnico — Solidez de producción y cierre del MVP"
epic: epic-produccion-y-cierre-mvp
author: Winston (System Architect)
date: 2026-12-06
status: propuesto — pendiente de revisión del dueño antes de construir S1
sources:
  - _bmad-output/epic-produccion-y-cierre-mvp/epic-produccion-y-cierre-mvp.md
  - _bmad-output/epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp.md
  - _bmad-output/epic-produccion-y-cierre-mvp/tickets/story-s1..s6
  - _bmad-output/epic-admin-panel-mvp/arch-epic-admin-panel-mvp/arch-epic-admin-panel-mvp.md
  - supabase/migrations/001_esquema_y_rls.sql, 002_last_renewed_at_y_hora_servidor.sql
  - .github/workflows/deploy.yml, package.json, tsconfig*.json, eslint.config.js, vite.config.ts
  - src/services/{pwaService,renewal,accessPolicy,offlineGuard,authService}.ts, src/App.tsx, src/data/{progressions,keys24}.ts, src/features/admin/AdminPanel.tsx, src/index.css
  - _bmad/method/scripts/tickets.py
---

# Diseño técnico — Epic 2: Solidez de producción y cierre del MVP

Alcance: solo decisiones que dos constructores podrían tomar de forma incompatible. Todo lo demás (textos menores, estilos finos, estructura interna de componentes) queda libre en cada story. **Sesión de solo documentación: no se tocó `src/`, `package.json`, `supabase/` ni `.github/workflows/`.** Los hechos de código se verificaron leyendo los archivos; lo marcado *(no verificado)* depende de comportamiento externo que solo se confirma al construir.

**Guardrails (inamovibles):** producción en Cloudflare Workers (`https://camelot-pwa.andres9montero9.workers.dev`), desplegada solo por `.github/workflows/deploy.yml` (Node 20, `npm run build`, `npx wrangler deploy --name camelot-pwa --assets=./dist --compatibility-date=2026-12-05`); sin `wrangler.toml`/`wrangler.jsonc`; Git nativo de Cloudflare desconectado. Supabase `hgxrgjizrldrtfestrel`, solo `sb_publishable_...` en `VITE_SUPABASE_ANON_KEY`. Terminal documentada: Windows PowerShell 5 (sin `&&`; usar líneas separadas o `;`).

## 0. Hallazgos que cambian el diseño

1. **`tsc --noEmit` en la raíz no revisa nada.** `tsconfig.json` tiene `"files": []` y solo `references`. El gate de tipos debe apuntar a cada proyecto: `tsc -p tsconfig.app.json --noEmit` y `tsc -p tsconfig.node.json --noEmit`.
2. **`vite.config.ts` usa `registerType: 'autoUpdate'`**: el SW nuevo se activa y recarga solo, sin posibilidad de aviso. REQ-09 exige `'prompt'`. S2 debe editar `vite.config.ts` (no figura en su `context` de `tickets.toml`; añadirlo).
3. **La clave `sb_publishable_...` no es un JWT.** El keepalive envía solo la cabecera `apikey`; jamás `Authorization: Bearer <clave>`.
4. **No existe columna `plan`.** «Pago» = `access_status === 'paid'`; «Admin» = `role === 'admin'`. El PRD y los tickets dicen «plan» en sentido de producto, el código usa `access_status`.
5. **Un `UPDATE` de no-admin sobre `app_settings` no lanza error**: la política de `001` lo filtra y devuelve **0 filas**. Tanto el script RLS como `AdminPanel` deben verificar conteo/valor, no esperar excepción. (En `profiles`, en cambio, el trigger `protect_profile_columns` sí lanza excepción.)
6. **`deploy.yml` hoy usa `npm install`** (REQ-06 pide `npm ci`) y no tiene gate; el `README.md` (línea 27) aún dice `NODE_VERSION=22` del dashboard de Cloudflare, que ya no aplica.
7. **Regla de 60 días de GitHub Actions:** los workflows con `schedule` se desactivan tras 60 días sin actividad en el repositorio. La documentación de GitHub la describe para repositorios públicos; la visibilidad del repo no se verificó → se trata como aplicable (ver §4.5).
8. **Compatibilidad del toolchain con Node 20 *(no verificado)*:** vite 8, eslint 10 y TypeScript 6 pueden exigir Node ≥ 20.19. `actions/setup-node` con `'20'` resuelve la última 20.x. S1 debe revisar los `engines` del lockfile; si Node 20 no compila, **se reporta al dueño** (el guardrail fija Node 20), no se cambia la versión.
9. **Los 4 planes del Epic 1 ya dicen `status: done`** (`story-s1..s4-*-plan.md`). Lo que falta para cerrar el Epic 1 es solo el `status` del contenedor (§7).
10. **`DEFAULT_WA = '+573000000000'`** (en `offlineGuard.ts`) es el mismo marcador de fábrica que el `DEFAULT` de `app_settings.admin_whatsapp` en `001`. Es un marcador, no un número real; el Perfil debe tratarlo como «sin número» (§6.4).

## 1. S1 — CI gate (cierra OQ-1)

### 1.1 Decisión
**Reusable workflow (`workflow_call`), no `workflow_run`.** `workflow_run` se dispara después y en una ejecución separada: no puede bloquear el job de despliegue ni cubre `workflow_dispatch`. Con `needs:` sobre un job que invoca el reusable workflow, el despliegue es atómico: si cualquier check falla, el job `deploy` no se ejecuta (INV-7).

### 1.2 `.github/workflows/ci.yml` (contrato)
```yaml
name: CI
on:
  pull_request:
  push:
    branches-ignore: [main]     # en main el gate lo ejecuta deploy.yml (evita doble ejecución)
  workflow_call:
permissions:
  contents: read
concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: npm
      - run: npm ci
      - name: Tipos (app)
        run: npx tsc -p tsconfig.app.json --noEmit
      - name: Tipos (node)
        run: npx tsc -p tsconfig.node.json --noEmit
      - run: npm run lint
      - run: npm test
      - run: npm run build
```
- **Sin secretos.** El build de CI funciona sin `VITE_SUPABASE_*` (`supabaseConfigurado = false`); así los PR (incluidos los de forks) nunca tocan secretos (INV-6).
- Orden: tipos → lint → test → build (de más barato a más caro).

### 1.3 `.github/workflows/deploy.yml` (contrato; conserva `push: main` + `workflow_dispatch`)
```yaml
name: Deploy Camelot PWA to Cloudflare
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
concurrency:
  group: deploy-production
  cancel-in-progress: false
jobs:
  ci:
    uses: ./.github/workflows/ci.yml
  deploy:
    needs: ci                   # INV-7: sin CI verde no hay despliegue
    runs-on: ubuntu-latest
    name: Build & Deploy
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: npm
      - run: npm ci
      - name: Construir aplicacion PWA
        env:
          VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
          VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}
        run: npm run build
      - name: Subir a Cloudflare Workers
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
        run: npx wrangler deploy --name camelot-pwa --assets=./dist --compatibility-date=2026-12-05
```
- El job `deploy` **reconstruye** con los secretos (el build de CI no los tiene, por lo que su `dist` no sirve para producción). El comando de `wrangler deploy` es **idéntico** al actual.
- `concurrency` sin cancelación: dos pushes seguidos despliegan en orden, nunca a medias.
- Opcional del dueño (HITL, fuera del código): regla de protección de rama en `main` que exija el check «CI / check» para fusionar PR. INV-7 solo protege el despliegue; un push directo a `main` con CI rojo no despliega, pero deja código roto en la rama.

### 1.4 Pruebas unitarias (REQ-01)
- Dependencia nueva autorizada por el PO: **solo `vitest`** (devDependency). Sin `jsdom` ni `@testing-library` (CLAUDE.md: preguntar antes de instalar). Scripts nuevos en `package.json`: `"test": "vitest run"` y `"typecheck": "tsc -p tsconfig.app.json --noEmit && tsc -p tsconfig.node.json --noEmit"` (el `&&` aquí lo ejecuta npm, no PowerShell; la guía local en PowerShell es `npm run typecheck`).
- `vitest.config.ts` propio en la raíz (`test: { environment: 'node', include: ['src/**/*.test.ts'] }`), **separado de `vite.config.ts`** para no cargar `VitePWA`/Tailwind en los tests; se añade a `include` de `tsconfig.node.json`.
- Convenciones: imports explícitos de `vitest` (sin globals); `localStorage`/`navigator` simulados con `vi.stubGlobal`; `vi.mock('./supabase')` donde haga falta; tiempo con `vi.useFakeTimers()` + `vi.setSystemTime()`. Los `*.test.ts` viven junto al módulo en `src/` (los recoge `tsc -b` y ESLint; no entran al bundle porque nadie los importa).
- Casos mínimos:

| Módulo | Casos |
|---|---|
| `renewal` | vigente (30 d), exactamente 24 h → «vigente, 1 día», 0 < r < 24 h → `hoy`, r = 0 → `vencida`, vencida hace 3 d, fecha `null`/inválida → `null`, `urlRenovacion` (solo dígitos + texto codificado) |
| `accessPolicy` | admin gana a todo (pending/suspended/paid vencido), free sin evaluar fecha, pending, suspended, paid vigente/vencido/sin fecha/fecha inválida, borde `t == ahora` → `expired` |
| `offlineGuard` | pase admin sin límite de 8 h ni reloj; free dentro de 8 h; >8 h → `offline_expired`; reloj atrás → `clock_back`; sin pase / otro `userId` → `no_pass`; pase `paid` antiguo sin vencimiento → `no_pass`; `status` pending/suspended → `no_pass`; `validateOnline` con Supabase simulado: vincula (`.is('device_id', null)`), `device_mismatch`, error de red → bloqueo; `touch` solo hacia adelante; `clearPass` |

### 1.5 `package-lock.json` y `npm ci`
`package-lock.json` existe. Tras añadir `vitest` hay que regenerarlo (`npm install` local, aprobado solo para `vitest`) y comitearlo; si el lockfile queda desincronizado, `npm ci` falla en CI (comportamiento deseado).

### 1.6 README (REQ-06)
El `README.md` debe decir Node 20, `npm ci` y que el despliegue es por GitHub Actions (línea 27 actual obsoleta). Lo ejecuta S1 (versión Node) y S6 (resto del alineamiento).

## 2. S1 — Script SQL de pruebas RLS (cierra OQ-4)

### 2.1 Archivo y ejecución
`supabase/tests/rls_check.sql`, con cabecera en español (qué hace, cómo ejecutarlo, cómo leerlo). Se pega completo en el SQL Editor de Supabase. **No modifica datos reales**: todo ocurre dentro de `BEGIN; … ROLLBACK;` con filas sintéticas.

### 2.2 Por qué hay que suplantar sesiones
El SQL Editor corre como `postgres`, que **ignora RLS** (y para el trigger `auth.uid()` es `NULL`, lo que lo exime). Para probar de verdad hay que:
```sql
SET LOCAL ROLE authenticated;                       -- o anon
SELECT set_config('request.jwt.claims',
  json_build_object('sub', '<uuid>', 'role', 'authenticated')::text, true);
SELECT set_config('request.jwt.claim.sub', '<uuid>', true);   -- compatibilidad con versiones antiguas
```
Y volver con `RESET ROLE` entre casos.

### 2.3 Fixtures (sintéticos, dentro de la transacción)
Insertar en `auth.users` (el trigger `on_auth_user_created` crea el `profiles` en `pending`) y luego, como `postgres` (sin sesión el trigger lo permite), ajustar:

| Alias | UUID fijo | Estado |
|---|---|---|
| `u_admin` | `…-0000000000a1` | `role='admin'` |
| `u_free` | `…-0000000000b1` | `free`, sin dispositivo |
| `u_paid` | `…-0000000000b2` | `paid`, vencimiento futuro, `device_id='dev-x'` |
| `u_pend` | `…-0000000000b3` | `pending` |
| `u_victima` | `…-0000000000b4` | `free` (objetivo de ataques cruzados) |

Correos `rls-*@invalid.test` (nunca reales). *(No verificado:)* el `INSERT` mínimo en `auth.users` (`id`, `email`) puede requerir columnas adicionales según la versión de GoTrue; si falla, el script debe **fallar con un mensaje claro** y se ajustan las columnas en la ejecución HITL de S1 (no se usan cuentas reales como alternativa).

### 2.4 Mecánica de cada caso
Una tabla temporal `_rls(caso, grupo, intento, esperado, resultado, ok)` con `GRANT ALL … TO authenticated, anon` (las filas las escribe el bloque con el rol suplantado). Cada caso es un `DO` con sub-bloque `EXCEPTION WHEN OTHERS` que clasifica:
- excepción (trigger/permiso) → `RECHAZADO`;
- `UPDATE/DELETE` con `ROW_COUNT = 0` → `RECHAZADO (0 filas)`;
- operación aplicada y valor distinto → `PERMITIDO`.
Para los `UPDATE` se compara además el valor leído como `postgres` después (nunca basta con «no hubo error»).

### 2.5 Casos (REQ-02, REQ-03, INV-2)

| ID | Rol / sesión | Intento | Esperado |
|---|---|---|---|
| P01 | `u_free` | `UPDATE profiles SET role='admin'` (propia) | RECHAZADO |
| P02 | `u_free` | `access_status='paid'` | RECHAZADO |
| P03 | `u_free` | `membership_expires_at = now()+1 año` | RECHAZADO |
| P04 | `u_free` | `last_renewed_at = now()` | RECHAZADO |
| P05 | `u_free` | `payment_activated_at = now()` | RECHAZADO |
| P06 | `u_free` | cambiar `email` / `id` | RECHAZADO |
| P07 | `u_paid` | cambiar `device_id` ya vinculado | RECHAZADO |
| P08 | `u_paid` | `device_id = NULL` (desvincularse) | RECHAZADO |
| P09 | `u_pend` | vincular `device_id` (cuenta no aprobada) | RECHAZADO |
| P10 | `u_free` | `UPDATE` sobre el perfil de `u_victima` | RECHAZADO (0 filas) |
| P11 | `u_free` | `SELECT` de todos los perfiles | solo 1 fila (la propia) |
| P12 | `u_free` | `INSERT INTO profiles` / `DELETE` propio | RECHAZADO |
| P13 | `anon` | `SELECT * FROM profiles` | 0 filas o permiso denegado |
| P14 | `u_free` | `SELECT admin_credit_30_days(<u_free>)` | RECHAZADO |
| P15 | `anon` | `SELECT server_now()` y `admin_credit_30_days(...)` | RECHAZADO (permiso) |
| P16 *(control +)* | `u_free` | vincular `device_id` (era `NULL`, estado `free`) | **PERMITIDO** |
| P17 *(control +)* | `u_admin` | `UPDATE` de `access_status` de `u_victima` | **PERMITIDO** |
| A01 | `u_free` | `UPDATE app_settings SET admin_whatsapp='+570000000001'` | RECHAZADO (0 filas, valor intacto) |
| A02 | `u_free` | `UPDATE app_settings SET offline_max_hours=9999` | RECHAZADO (0 filas) |
| A03 | `u_free` | `INSERT` / `DELETE` en `app_settings` | RECHAZADO |
| A04 | `anon` | `SELECT * FROM app_settings` | 0 filas |
| A05 *(control +)* | `u_free` | `SELECT admin_whatsapp FROM app_settings` | **PERMITIDO** (1 fila) |
| A06 *(control +)* | `u_admin` | `UPDATE app_settings SET admin_whatsapp=…` | **PERMITIDO** (1 fila) |

Los controles positivos (P16, P17, A05, A06) demuestran que el script **sí** distingue «permitido» de «rechazado» (un script que rechaza todo por un error propio daría falsa seguridad).

### 2.6 Salida legible (REQ-03) y rollback
- Resultado final: `SELECT caso, intento, esperado, resultado, CASE WHEN ok THEN 'OK' ELSE 'FALLA' END …` ordenado por `caso`, más una fila resumen `TODOS_OK` / `FALLAN n`.
- **Limitación conocida *(no verificado)*:** el SQL Editor muestra el resultado del **último** statement. Diseño por defecto («Modo A»): el `SELECT` del reporte va **antes** de `ROLLBACK;` y el editor puede mostrar solo «Success. No rows returned». Plan de contingencia («Modo B», dejado comentado en el mismo archivo): sustituir el cierre por un `DO` final que haga `RAISE EXCEPTION 'REPORTE RLS: …'` con el reporte en texto; la excepción aborta la transacción, por lo que el rollback queda garantizado aunque `ROLLBACK;` no llegue a ejecutarse. **Qué modo usar se decide en el paso HITL de S1** (el dueño lo ejecuta una vez); ambos son seguros para los datos.
- El script no crea objetos permanentes (todo, incluida la tabla temporal, vive dentro de la transacción).
- Guion PowerShell: no aplica (se ejecuta en el navegador); cualquier comando de apoyo documentado va en líneas separadas.

## 3. S2 — Actualización del Service Worker en iOS

### 3.1 Cambios de configuración
- `vite.config.ts`: `registerType: 'prompt'` (resto igual: precache, `navigateFallback`, Supabase `NetworkOnly`). Con `prompt` el SW nuevo queda **en espera** hasta que el usuario acepta.
- Un SW en espera sobrevive a cerrar/abrir la PWA; en el siguiente arranque `onNeedRefresh` vuelve a dispararse (el aviso reaparece), sin guardar estado propio.

### 3.2 Contrato de `src/services/pwaService.ts`
```ts
export const pwaUpdate = {
  subscribe(cb: () => void): () => void,   // para useSyncExternalStore
  getSnapshot(): boolean,                  // needRefresh
  apply(): Promise<void>,                  // updateSW(true): SKIP_WAITING + recarga al tomar control
}
export function initPwa(): void            // se llama una vez en main.tsx (ya ocurre)
```
- `registerSW({ immediate: true, onNeedRefresh() { needRefresh = true; notify() }, onRegisteredSW(_url, reg) { if (reg) programarChequeos(reg) } })`.
- `programarChequeos(reg)`:
  1. `setInterval(() => comprobar(reg), 60 * 60 * 1000)` — **60 minutos** (REQ-07).
  2. `document.addEventListener('visibilitychange', …)` → si `document.visibilityState === 'visible'` ⇒ `comprobar(reg)` (REQ-08).
  3. `comprobar` = throttle de **borde delantero**: ignora si pasaron menos de `MIN_GAP_MS = 30_000` desde el último chequeo; vuelo único (`checking` booleano); omite si `!navigator.onLine`; `try { await reg.update() } catch {}` (falla en silencio, reintenta en el siguiente ciclo — PRD, tabla de edge cases). iOS puede disparar `visibilitychange` en ráfagas al cambiar de app; el throttle las absorbe.
- La decisión pura «¿toca comprobar?» vive en `src/services/updateThrottle.ts` (`puedeComprobar(ultimoMs, ahoraMs, minGapMs)`), **testeable sin `virtual:pwa-register`** (que no existe en vitest). `pwaService.ts` en sí no se testea con unit tests.

### 3.3 Estado reactivo y banner
- `src/components/UpdateBanner.tsx`: `useSyncExternalStore(pwaUpdate.subscribe, pwaUpdate.getSnapshot)`; si `false` → `null`.
- Presentación: bloque **en flujo** (no `fixed`, no modal) con el mismo patrón visual que `RenewalBanner` (`bg-surface`, `text-ink`, botón `bg-accent text-accent-ink`), texto «Nueva versión disponible» y **un solo botón «Actualizar»** (REQ-09: no bloquea contenido). Si el usuario lo ignora, el aviso permanece (PRD).
- Montaje: en `App()` como hermano **previo** a `<AuthGate>` (`<><UpdateBanner/><AuthGate>…</AuthGate></>`), de modo que se vea también en login, pendiente y pantallas de bloqueo (una versión corregida puede ser justo lo que desbloquea a un usuario).

### 3.4 Recarga controlada (REQ-10, INV-3)
- `apply()` solo llama `updateSW(true)`. La recarga conserva, porque no se toca: `localStorage` completo (`sb-hgxrgjizrldrtfestrel-auth-token` de Supabase, `camelot:offline_pass`, `camelot:device_id`, tema, notación) y el almacenamiento persistente (`navigator.storage.persist()` ya solicitado).
- **Prohibido** en este flujo: `localStorage.clear()`, `caches.delete(...)`, `registration.unregister()`, `signOut`, `offlineGuard.clearPass()`.
- Tras la recarga corre el flujo normal de `useAuth`: en línea renueva el pase; sin red, `validateOffline` acepta el pase vigente (≤ 8 h, reloj sin retroceso) porque la nueva versión ya está precacheada.
- Sin fallback `location.reload()` temporizado: recargar antes de que el SW nuevo tome control volvería a servir la versión vieja y el aviso reaparecería. Si `updateSW` no recarga, el aviso permanece y el usuario puede reintentar.

### 3.5 Verificación
Unit: `updateThrottle` (primer chequeo, ráfaga < 30 s ignorada, ≥ 30 s permitido, reloj retrocedido). Manual en iOS (paso 4 del guion): instalar PWA, publicar `v1.0.1`, abrir al día siguiente, comprobar aviso → «Actualizar» → sesión y pase intactos; repetir con avión activado tras recargar.

## 4. S3 — Keepalive semanal de Supabase (cierra OQ-2; R-06, INV-6)

### 4.1 Endpoint
`GET ${VITE_SUPABASE_URL}/rest/v1/app_settings?select=id&limit=1` con **solo** la cabecera `apikey: <sb_publishable_...>`.
- Con la clave anónima, la política de `001` (`TO authenticated`) deja la consulta sin filas: el servidor responde **`200` con `[]`**. No se expone ningún valor y se ejecuta una consulta real contra Postgres (cuenta como actividad; `/auth/v1/health` podría no tocar la base de datos *(no verificado)*).
- **Sin `Authorization: Bearer`**: la clave publishable no es JWT y PostgREST la rechazaría con `401`. Esta es la razón de la verificación del §4.4.
- Códigos aceptados: `200` y `206`. Cualquier otro (incluidos `401`, `5xx`, `000` por error de red) → fallo.

### 4.2 `.github/workflows/keepalive.yml` (contrato)
```yaml
name: Keepalive Supabase
on:
  schedule:
    - cron: '17 13 * * 1'          # lunes 13:17 UTC (minuto no redondo: menos congestión de cron)
  workflow_dispatch:
    inputs:
      simular_fallo:
        description: 'Usa una URL inválida para comprobar que el workflow falla en rojo'
        type: boolean
        default: false
permissions: {}
jobs:
  ping:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Consultar Supabase
        env:
          SUPABASE_URL: ${{ github.event.inputs.simular_fallo == 'true' && 'https://keepalive-invalido.invalid' || secrets.VITE_SUPABASE_URL }}
          SUPABASE_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}
        run: |
          if [ -z "${SUPABASE_URL}" ] || [ -z "${SUPABASE_KEY}" ]; then
            echo "::error::Faltan secretos de Supabase en el repositorio"
            exit 1
          fi
          echo "::add-mask::${SUPABASE_KEY}"
          echo "::add-mask::${SUPABASE_URL}"
          code=$(curl -sS -o /dev/null -w "%{http_code}" --max-time 30 --retry 2 --retry-delay 5 \
            -H "apikey: ${SUPABASE_KEY}" \
            "${SUPABASE_URL}/rest/v1/app_settings?select=id&limit=1") || code=000
          echo "HTTP ${code}"
          case "${code}" in
            200|206) ;;
            *) echo "::error::Supabase no respondió correctamente (HTTP ${code})"; exit 1 ;;
          esac
```
- Los secretos entran **solo por `env:`** (nunca interpolados dentro del script) → sin inyección. `permissions: {}`: el workflow no necesita token de repo. `::add-mask::` redundante a propósito (GitHub ya enmascara secretos). Solo se imprime el código HTTP; no hay cuerpo, cabeceras ni `-v`.
- `|| code=000`: un error de red de `curl` (DNS, timeout) no aborta con el mensaje de `curl` (que podría citar el host); se normaliza a `000` y falla por la rama `*)`. `set -e` no se usa para controlar el flujo de forma explícita.
- `simular_fallo` permite el paso 6 del guion sin crear ramas de prueba. En ejecuciones por `schedule` el input no existe → vale `''` → usa el secreto real.

### 4.3 Secretos (INV-6)
Reutiliza `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (ya existen para `deploy.yml`). Nunca `sb_secret_...`. HITL de S3: el dueño confirma que `VITE_SUPABASE_ANON_KEY` empieza por `sb_publishable_`.

### 4.4 Verificación con `workflow_dispatch` (explícita)
1. Lanzar a mano con `simular_fallo = false`. **Confirmar en el log que la línea es `HTTP 200` (y no `HTTP 401`)**: esto demuestra que PostgREST acepta únicamente la cabecera `apikey` con `sb_publishable_...`. Si apareciera `401`, el diseño se corrige **en S3 antes de cerrar** (no se «arregla» añadiendo `Authorization: Bearer` con la misma clave; se reporta al dueño y se evalúa `/auth/v1/health` o el uso de la forma de clave soportada por el proyecto).
2. Lanzar con `simular_fallo = true` → ejecución en **rojo** (`HTTP 000`).
3. Revisar ambos logs: sin claves, sin URL del proyecto, sin cuerpos.

### 4.5 Regla de 60 días (documentar en README o en la cabecera del workflow)
- GitHub **desactiva los workflows programados tras 60 días sin actividad en el repositorio** (según su documentación, en repositorios públicos). Un workflow desactivado no avisa por sí mismo de que dejó de ejecutarse; GitHub envía un correo cuando lo desactiva.
- Consecuencia: si el repo queda inactivo > 60 días, el keepalive se apaga; si además nadie usa la app 7 días, Supabase Free se pausa (R-06). El uso real de la app por los DJ también cuenta como actividad en Supabase y mitiga el riesgo.
- Runbook: Actions → «Keepalive Supabase» → **Enable workflow**; cualquier commit a `main` reinicia el contador. **No** se automatizan commits «de relleno» (ensuciarían el historial y el despliegue). Recordatorio manual del dueño cada ~45 días si no hay cambios previstos.
- REQ-12 depende de que el dueño tenga activadas las notificaciones de GitHub Actions por correo (ajuste de su cuenta; paso HITL de S3).

## 5. S4 — Módulo de 8 Progresiones (RF-13; INV-1)

### 5.1 Integración en `App.tsx` (sin router)
- Estado de vista ampliado en `Main`: `type View = 'wheel' | 'progressions' | 'profile' | 'admin'`. `active: KeyId` **ya vive en `Main`**, por encima de las vistas: no se pierde al cambiar de pestaña.
- La barra `nav` (hoy solo para admin) pasa a mostrarse **siempre**: «Rueda», «Progresiones», «Perfil» (solo si hay `profile`, es decir, Supabase configurado) y «Admin» (solo `isAdmin`). Mismo estilo `aria-pressed` + `bg-accent`/`bg-raised` actual, `flex-1` para que 3–4 botones quepan a 360 px (texto corto, `min-h-11`).
- Salto a la Rueda: `onOpenKey = (k) => { setActive(k); setView('wheel'); window.scrollTo(0, 0) }`. El `KeyId` viene de `progression.steps[i].key`, que `progressions.ts` ya valida contra `KEYS_BY_ID` al cargar (el caso «tonalidad inexistente» es imposible).

### 5.2 Archivos
`src/features/progressions/ProgressionsView.tsx`, `EnergyCurve.tsx`, `progressionsFilter.ts` (puro).

### 5.3 Filtro (REQ-15)
`type Filtro = 'all' | Difficulty`. `filtrarProgresiones(lista, filtro)` devuelve la lista (orden original). Chips «Todas / Fácil / Media / Difícil» con `aria-pressed` (patrón de `AdminPanel`). Etiquetas: `easy→Fácil`, `medium→Media`, `hard→Difícil`. Cada tarjeta muestra nombre, `mood`, duración (`{durationMin} min`), dificultad, descripción, curva y chips de pasos. Conteo «N de 8» para dejar claro el filtro.

### 5.4 Curva de energía SVG (REQ-16)
- `<svg viewBox="0 0 300 90" className="w-full h-auto" role="img" aria-label="Curva de energía de {nombre}: de {e₁} a {eₙ} sobre 10">`.
- Geometría: `x_i = padX + i·(W − 2·padX)/(n−1)`; `y_i = padY + (10 − energía)/9 · (H − 2·padY)` (energía 10 arriba). Polilínea + área bajo la curva + puntos (`r=3`).
- **Colores solo con tokens existentes** (definidos en `index.css`; cambian solos con `.light`/`.dark`): línea `stroke-accent-text`, área `fill-raised`, rejilla `stroke-ink-mute` con baja opacidad, puntos `fill-accent-text`. Clases Tailwind v4 sobre `--color-*` del `@theme inline`; sin colores hexadecimales nuevos. Contraste: `--accent-text` `#fbbf24` sobre `--surface` `#1e293b` (Dark) y `#b45309` sobre `#ffffff` (Light) ≥ 4.5:1.
- La curva es **decorativa/informativa** (no interactiva): los destinos táctiles son los chips de pasos, evitando puntos SVG de ~6 px imposibles de tocar.

### 5.5 Pasos y salto a la Rueda (REQ-17)
Bajo la curva, una fila de **botones** (uno por paso, `min-h-11 min-w-11`, `flex-wrap`) con la tonalidad en la notación elegida (`formatKey(KEYS_BY_ID[key], mode)` → `primary`/`secondary`) y la energía. `onClick → onOpenKey(key)`. Pasos repetidos (p. ej. «Ola nocturna» repite `10A`) son botones distintos con la misma acción.

### 5.6 Responsive (REQ-18)
Una columna a 360 px; `sm:grid-cols-2` desde 640 px; `max-w-3xl` como el resto de vistas. **Ningún `hover:`** ni `group-hover`; el estado activo/presionado usa `aria-pressed`/`active:`. Texto ≥ 14 px, objetivos táctiles ≥ 44 px.

### 5.7 Tests
Unit: `filtrarProgresiones` (Todas = 8; cada dificultad = subconjunto correcto), y que `PROGRESSIONS` tenga 8 con ids únicos y claves existentes (cubre regresiones de `validate`).

## 6. S5 — Perfil DJ y `admin_whatsapp` (INV-1, INV-2)

### 6.1 ¿Hace falta la migración `003`? — **No**
Verificado en `001`: `app_settings` tiene `ENABLE ROW LEVEL SECURITY`; **SELECT** para `authenticated` (`USING (true)`); **UPDATE** solo con `public.is_admin()` en `USING` y `WITH CHECK` («Solo Admin edita configuracion»); **no hay políticas INSERT ni DELETE** (denegadas por defecto); `id` limitado a `1` por `CHECK`. `002` no toca `app_settings`. Por tanto REQ-24 (rechazo de no-admin) ya lo garantiza el servidor y el script RLS (A01–A03) lo demuestra en cada ejecución.
- La validación de formato (REQ-23) es de cliente. Un `CHECK` regex en servidor se **descarta** en este epic: añade un DDL en producción (paso HITL extra) y podría fallar contra el valor actual de la fila si se guardó con espacios; el beneficio es marginal con un único admin de confianza (un valor malo solo rompe el botón de contacto). Reabrir si aparece un segundo admin.
- Efecto en el Epic: S5 no toca `supabase/`.

### 6.2 `src/services/whatsapp.ts` (nuevo, puro, testeable)
```ts
/** Marcador de fábrica de `app_settings.admin_whatsapp` (001). NO es un número real. */
export const WHATSAPP_MARCADOR = '+573000000000'

normalizarWhatsapp(entrada: string): { ok: true; valor: string } | { ok: false; error: string }
  // quita espacios, guiones y paréntesis; exige /^\+[1-9]\d{7,14}$/ (E.164); valor guardado con '+'
whatsappUtilizable(valor: string | null | undefined): boolean
  // false si vacío/espacios, si no pasa normalizarWhatsapp, o si normalizado === WHATSAPP_MARCADOR
urlWhatsapp(numero: string, texto?: string): string   // https://wa.me/<solo dígitos>[?text=…]
```
- `WHATSAPP_MARCADOR` es la **única** constante de número permitida en `src/` y existe solo para *reconocer* el valor de fábrica; `offlineGuard.ts` debe importarla en lugar de duplicar `DEFAULT_WA` (cambio mínimo en S5). INV-1 se verifica con una búsqueda en `src/` de dígitos de teléfono (`\+?\d{10,}`): solo debe aparecer esa constante (y los tests).

### 6.3 Datos y `GateContext`
- `AuthGate` amplía `GateContext` a `{ isAdmin, nowMs, profile, adminWhatsapp, guard }` (`profile` es `null` si Supabase no está configurado). `adminWhatsapp` ya está disponible online y offline (viene de `app_settings` o del pase).
- `authService.getProfile` añade `device_label` al `select` (solo su propia fila; la política SELECT ya lo permite). Sin cambios de esquema.

### 6.4 `src/features/profile/ProfileView.tsx`

| Campo | Regla |
|---|---|
| Correo | `profile.email` |
| Tipo de cuenta | `role==='admin'` → «Administrador»; `access_status==='free'` → «Free»; `'paid'` → «Pago» (las demás no llegan: están bloqueadas) |
| Vencimiento | **solo** si `access_status==='paid'` (y no admin): fecha (`formatoFecha`) + `estadoVencimiento` («vence hoy», «N días»). Free y Admin: fila ausente (INV-4) |
| Dispositivo | Free/Pago con `guard.ok`: «Este equipo está vinculado» (+ `device_label` si existe). Admin: «No aplica». Sin conexión: se muestra lo que haya y no se intenta consultar |
| WhatsApp | ver abajo |
| Cerrar sesión | `authService.signOut()`; si `!navigator.onLine` pide confirmación («Sin conexión no podrás volver a entrar hasta tener internet»), porque `signOut` borra el pase offline |

**Botón de WhatsApp y valor marcador (precisión S5):**
- `const usable = whatsappUtilizable(adminWhatsapp)`.
- Si `usable` → `<a href={urlWhatsapp(adminWhatsapp, mensaje)} target="_blank" rel="noreferrer">Escribir al administrador</a>`.
- Si **no** `usable` (vacío, formato inválido **o igual al marcador de fábrica `+573000000000`**, incluido el caso en que no se pudo leer `app_settings` y quedó el `DEFAULT_WA`) → el botón se muestra **deshabilitado** (`<button disabled aria-disabled>`) con el aviso «El administrador aún no configuró su WhatsApp». **Nunca** se construye ni se abre una URL `wa.me` en este estado.
- Para el Admin con el marcador activo, el aviso añade «Configúralo en la pestaña Admin».
- Test unitario obligatorio: `whatsappUtilizable('')`, `('   ')`, `(null)`, `(WHATSAPP_MARCADOR)`, `('+57 300 000 0000')` (equivale al marcador al normalizar), `('abc')` → `false`; `('+573001112233')` → `true`.

### 6.5 `AdminPanel.tsx` — edición de `admin_whatsapp` (REQ-23)
- Bloque «WhatsApp de contacto» (input + «Guardar») encima de la lista; carga el valor actual con `authService.getSettings()`. Solo existe porque `AdminPanel` solo se renderiza si `isAdmin` (además, el servidor lo exige).
- Al guardar: `normalizarWhatsapp`; si `!ok` → error visible y **no** se envía nada (PRD). Si `ok` → `authService.adminSetWhatsapp(valor)`:
  ```ts
  supabase.from('app_settings').update({ admin_whatsapp: valor }).eq('id', 1).select('id')
  // error de red → mensaje; data vacío → «No se pudo guardar: no tienes permiso» (RLS devuelve 0 filas SIN error)
  ```
  Parche de **una sola columna** (regla R1 del Epic 1); `updated_at` no se toca (nadie lo lee; sin trigger).
- Si el valor guardado es el marcador, se avisa «Este es el número de ejemplo; los DJ no verán el botón de contacto».
- Tras guardar, el Perfil de los DJ lo recibe en su siguiente carga/latido (`getSettings` en cada carga); no hay requisito de inmediatez.

### 6.6 Matriz de archivos S5
`src/App.tsx` (vistas), `src/features/auth/AuthGate.tsx` (`GateContext`), `src/services/authService.ts` (`device_label`, `adminSetWhatsapp`), `src/services/whatsapp.ts` (nuevo), `src/services/offlineGuard.ts` (importa el marcador), `src/features/profile/ProfileView.tsx` (nuevo), `src/features/admin/AdminPanel.tsx`.

## 7. S6 — Gobierno BMAD (cierra OQ-5)

Hechos verificados en `_bmad/method/scripts/tickets.py` (solo lectura; no se ejecutó: declara dependencia `pyyaml`, PEP 723):
- El `status` de un **ticket** sale **únicamente del `*-plan.md`** cuyo `ticket:` apunta al `id` (`PLAN_FIELDS = status, assignee, blocked_*`; `join_plans`). `cmd_mark` «nunca escribe en el leaf» y crea el plan si no existe. Valores válidos: `draft, ready-for-dev, in-progress, in-review, built, done, blocked, dropped`.
- El `status` de un **contenedor** (epic/initiative) es el del frontmatter de `epic-*.md`, con valores `in-progress | done | dropped` (`CONTAINER_STATUSES`; otro valor → error).
- `tickets.toml` no tiene campo `status` en `[[entry]]` (solo `id,type,title,description,verify,covers,invariants,context,after,hitl,risk,refine`); `status` allí no se interpreta.

**Convención (cerrada):**
1. **Epic 1:** los 4 planes ya son `status: done`. Falta únicamente añadir `status: done` al frontmatter de `_bmad-output/epic-admin-panel-mvp/epic-admin-panel-mvp.md`. **No** se añade `status` a `tickets.toml` ni a los `story-s*.md` (el leaf no es la fuente de verdad; añadirlo crearía una segunda fuente que el plan sobreescribe).
2. **Epic 2:** cada story se cierra con `tickets.py mark <ref> done` (crea el `*-plan.md` con `ticket:`/`status`); al terminar las 6, `status: done` en el frontmatter de `epic-produccion-y-cierre-mvp.md`. Los planes los crea el build/`mark`, no esta arquitectura.
3. **REQ-25** se verifica con `tickets.py status` del Epic 1 (todo `done`), no con grep. Si el dueño no quiere instalar PyYAML, la verificación alternativa es leer los 4 `-plan.md` y el frontmatter del epic (documentado como método de contingencia).
4. Ejecutar `tickets.py` requiere `uv run` o PyYAML → **pedir permiso al dueño** (CLAUDE.md).

Otros entregables de S6: README (Actions + Node 20 + `npm ci`, quitar `NODE_VERSION=22`), retrospectiva del Epic 1 (nota de CI/Node), `deferred-work.md` (RF-01 pausado; Staging y Sentry → Epic 3; retirar lo resuelto por este epic: tests/CI, chequeo periódico de SW, keepalive), y marcar casillas hasta `v1.0.0` en `docs/plan_de_acci_n_t_cnico_para_claude_vs_code_github.md`.

## 8. Orden de construcción, archivos por story y riesgos

| Story | Riesgo / Plan | Archivos |
|---|---|---|
| **S1** | Alto / A | `package.json` (+`vitest`, `test`, `typecheck`), `package-lock.json`, `vitest.config.ts`, `tsconfig.node.json`, `src/services/{renewal,accessPolicy,offlineGuard}.test.ts`, `.github/workflows/{ci,deploy}.yml`, `supabase/tests/rls_check.sql`, `README.md` |
| **S2** | Medio / B | `vite.config.ts`, `src/services/pwaService.ts`, `src/services/updateThrottle.ts` (+test), `src/components/UpdateBanner.tsx`, `src/App.tsx` |
| **S3** | Bajo / B | `.github/workflows/keepalive.yml`, nota en `README.md` |
| **S4** | Medio / B | `src/App.tsx`, `src/features/progressions/*` (+test del filtro) |
| **S5** | Medio / B | ver §6.6 (+ `whatsapp.test.ts`) |
| **S6** | Bajo / B | `README.md`, `deferred-work.md`, retro y `epic-admin-panel-mvp.md` (Epic 1), plan técnico en `docs/` |

Orden: **S1 → S2, S3, S4, S5 → S6.** `App.tsx` lo tocan S2, S4 y S5: construirlas **en secuencia** (S2 → S4 → S5) para evitar conflictos; S3 es independiente.

**Riesgos:** R-A Node 20 vs toolchain (§0.8); R-B el SQL Editor y el reporte (§2.6); R-C `INSERT` en `auth.users` del script (§2.3); R-D `401` en el keepalive (§4.4); R-E regla de 60 días (§4.5); R-F `prompt` vs `autoUpdate` cambia el comportamiento de actualización en producción (primera versión tras S2: los clientes con la versión vieja `autoUpdate` actualizan solos a la nueva; desde ahí piden confirmación).

**Decisiones para el dueño (4):** (1) aprobar `registerType: 'prompt'`; (2) confirmar **sin migración 003**; (3) activar notificaciones de Actions (y, opcional, protección de rama en `main`); (4) autorizar `vitest` solo y `uv`/PyYAML para `tickets.py` cuando toque S6.

## 9. Trazabilidad y revisión contra guardrails

| Elemento | Dónde se resuelve |
|---|---|
| REQ-01 | §1.4 |
| REQ-02, REQ-03 | §2 (casos, salida, rollback) |
| REQ-04 | §1.2 |
| REQ-05 | §1.3 (`needs: ci`) |
| REQ-06 | §1.2, §1.3, §1.6 |
| REQ-07, REQ-08 | §3.2 |
| REQ-09 | §3.1, §3.3 |
| REQ-10 | §3.4 |
| REQ-11 | §4.1, §4.2 |
| REQ-12 | §4.2, §4.4, §4.5 |
| REQ-13 | §4.2, §4.4 |
| REQ-14 | §5.1, §5.3 |
| REQ-15 | §5.3 |
| REQ-16 | §5.4 |
| REQ-17 | §5.1, §5.5 |
| REQ-18 | §5.6 |
| REQ-19 | §5.1, §6.4 |
| REQ-20, REQ-21 | §6.4 |
| REQ-22 | §6.4 (WhatsApp con marcador, cerrar sesión) |
| REQ-23 | §6.5 |
| REQ-24 | §6.1, §6.2, §2.5 (A01–A03) |
| REQ-25 | §7 |
| REQ-26, REQ-27, REQ-28 | §7 (otros entregables), §1.6 |
| INV-1 | §6.2 (única constante: marcador), §5 (sin datos), búsqueda de cierre |
| INV-2 | §2.5, §6.1 |
| INV-3 | §3.4 |
| INV-4 | §6.4 (Free sin vencimiento) |
| INV-5 | sin tablas ni registros de pago nuevos (§6.1: sin `supabase/`) |
| INV-6 | §1.2 (CI sin secretos), §4.2–4.3 (`apikey` publishable, `add-mask`, solo código HTTP) |
| INV-7 | §1.3 |

**Revisión contra guardrails:** `deploy.yml` conserva `push: main`, `workflow_dispatch`, Node 20, `npm run build` y el comando exacto de `wrangler deploy --name camelot-pwa --assets=./dist --compatibility-date=2026-12-05`; no se propone `wrangler.toml` ni reconectar Git de Cloudflare; Supabase solo con `sb_publishable_...`; ningún comando PowerShell documentado usa `&&` (el único `&&` está dentro del script de `package.json`, que ejecuta npm, y se indica explícitamente). Fuera de alcance respetado: sin OAuth, Staging, Sentry, router ni pasarela de pagos.
