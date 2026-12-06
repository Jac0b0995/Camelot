---
id: 1
type: story
title: "S1 — Red de seguridad: tests y CI gate"
parent: epic-produccion-y-cierre-mvp
covers: [REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06]
invariants: [INV-2, INV-6, INV-7]
context: [package.json, README.md, .github/workflows/deploy.yml, src/services/renewal.ts, src/services/accessPolicy.ts, src/services/offlineGuard.ts, supabase/migrations/001_esquema_y_rls.sql, supabase/migrations/002_last_renewed_at_y_hora_servidor.sql]
after: []
refined: true
hitl: true
risk: high
---

# S1 — Red de seguridad: tests y CI gate

**Riesgo:** Alto · **Estrategia:** Plan A (PRD → arquitectura → plan → build → review).

## Description

Se agregan tests unitarios, pruebas SQL de RLS y un CI que bloquea el despliegue de builds rotos, para que ningún cambio llegue a producción sin verificación.

## Requirements

- **REQ-01 — Suite unitaria:** La suite `vitest` deberá cubrir `renewal`, `accessPolicy` y `offlineGuard` y ejecutarse con `npm test`.
- **REQ-02 — Script RLS:** El repositorio deberá incluir un script SQL reproducible que pruebe intentos de escalada de privilegios y protección de campos sensibles en `profiles` y `app_settings`.
- **REQ-03 — Resultado RLS legible:** El script deberá informar por caso si el servidor rechazó o permitió el intento.
- **REQ-04 — CI en cada cambio:** Cuando hay `push` o `pull_request`, `ci.yml` deberá ejecutar `tsc`, `eslint`, `build` y `test`, y fallar si alguno falla.
- **REQ-05 — Gate de despliegue:** SI CI falla, ENTONCES `deploy.yml` no deberá publicar en Cloudflare.
- **REQ-06 — Instalación reproducible:** Los workflows deberán usar `npm ci` en Node 20, y el `README.md` deberá indicar la misma versión.

## Invariants & Boundaries

- Binding invariants: `INV-2`, `INV-6`, `INV-7`.
- Must not change: despliegue a `camelot-pwa` con `wrangler deploy --assets=./dist --compatibility-date=2026-12-05`; sin `wrangler.toml`; Git de Cloudflare desconectado.
- Must not change: lógica de producción de `renewal`, `accessPolicy`, `offlineGuard` (solo se prueban).
- Out: tests e2e, Staging, Sentry (Epic 3).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 | Given el repo con dependencias instaladas, When se ejecuta `npm test`, Then | Pasan los tests de `renewal`, `accessPolicy` y `offlineGuard` (vigente, vencida, vence hoy, admin exento, reloj retrocedido, pase de 8 h) | PowerShell, local |
| REQ-02, REQ-03, INV-2 | Given una cuenta no admin, When el script intenta cambiar `role`, `access_status`, `membership_expires_at`, `last_renewed_at` y `app_settings`, Then | Cada intento figura como rechazado | SQL Editor de Supabase |
| REQ-04 | Given un PR con un error de tipos, When corre `ci.yml`, Then | El check falla en rojo | GitHub Actions |
| REQ-04 | Given un PR correcto, When corre `ci.yml`, Then | tsc, eslint, build y test en verde | GitHub Actions |
| REQ-05, INV-7 | Given CI en rojo, When se hace push a `main`, Then | No se publica en Cloudflare | Actions y Cloudflare Deployments |
| REQ-06 | Given `ci.yml` y `deploy.yml`, When se revisan, Then | Usan `npm ci` y Node 20; el README dice Node 20 | Revisión de archivos |
| INV-6 | Given los logs de CI, When se revisan, Then | Sin claves ni `sb_secret_` | Revisión de logs |

Verify: PowerShell: `npm ci`; `npm test`; `npm run build`. Luego abrir un PR de prueba con un test roto y confirmar que no despliega.

## References

- parent — `_bmad-output/epic-produccion-y-cierre-mvp/epic-produccion-y-cierre-mvp.md`
- prd — `_bmad-output/epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp.md`, REQ-01 a REQ-06, UJ-1
- deferred — `_bmad-output/deferred-work.md`, prioridad Alta

## Notes

- Decision (2026-12-06): el Product Owner autorizó explícitamente instalar `vitest` como `devDependency` en esta historia. No se instalan otras librerías sin preguntar.
- Open question (Winston): `workflow_run` vs un solo workflow con `needs` para el gate (OQ-1 del PRD); el script RLS se ejecuta a mano en Supabase (OQ-4).
- HITL: la persona dueña ejecuta el script SQL en Supabase y verifica los secretos del repo.
- Esta historia toca `.github/workflows/` y `package.json`; permitido solo cuando se construya S1, no en la sesión de definición.
