---
type: epic
title: "Camelot v1.0.0 se sostiene en producción y el MVP queda cerrado"
covers: []
okrs: []
invariants: [INV-1, INV-2, INV-3, INV-4, INV-5, INV-6, INV-7]
sources:
  - _bmad-output/epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp.md
  - CLAUDE.md
  - docs/release-v1.0.0-cicd.md
  - _bmad-output/deferred-work.md
companions:
  - _bmad-output/epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp.md
after: []
refined: true
risk: high
status: done
---

# Camelot v1.0.0 se sostiene en producción y el MVP queda cerrado

## Description

La v1.0.0 está en producción (`https://camelot-pwa.andres9montero9.workers.dev`) sin tests, sin CI previo al despliegue, sin actualización fiable del Service Worker en iOS, sin keepalive de Supabase y sin dos módulos del MVP (Progresiones y Perfil DJ). Este epic protege lo que ya funciona y completa la Ola 4. Detalle de viajes, reglas y guion de aceptación: ver el PRD en `companions:`.

## Outcome

Ningún cambio llega a `main` y a producción sin pasar `tsc`, `eslint`, `build` y tests; los DJ en iOS reciben versiones nuevas; Supabase no se pausa por inactividad; el DJ explora las 8 progresiones y ve su perfil; el Admin edita su WhatsApp desde la app; y la documentación de gobierno refleja la realidad.

## OKRs

Sin OKRs. Criterio único: el guion manual del PRD (sección Instrumentation) y los checks de CI en verde.

## Invariants

- **INV-1 — Sin datos privados en el código:** `src/` no deberá contener correos ni teléfonos del Administrador.
- **INV-2 — Autoridad del servidor:** La base de datos deberá rechazar cambios de rol, estado, vencimiento, última acreditación y `app_settings` hechos por una cuenta no admin.
- **INV-3 — Integridad de sesión y pase offline:** Actualizar la app no deberá cerrar la sesión de Supabase ni borrar el pase offline.
- **INV-4 — Free no vence** (heredada).
- **INV-5 — Sin registro de pagos** (heredada).
- **INV-6 — Sin secretos expuestos:** Ni el cliente, ni el repositorio, ni los logs de CI deberán contener `sb_secret_...`, tokens ni datos de usuarios.
- **INV-7 — Gate de despliegue:** `deploy.yml` no deberá publicar un build que no pasó CI.

## Requirements

Los REQ se definen en el PRD y se reparten así (numeración reiniciada en REQ-01 por epic).

## Story Coverage Matrix

| Story | Rebanada | Requirements | Binding Invariants | Riesgo / Plan |
| --- | --- | --- | --- | --- |
| **S1** | Tests, script RLS, CI gate, `npm ci`, Node 20 | REQ-01 a REQ-06 | INV-2, INV-6, INV-7 | Alto / A |
| **S2** | Actualización del SW en iOS + aviso | REQ-07 a REQ-10 | INV-3 | Medio / B |
| **S3** | Keepalive semanal de Supabase | REQ-11 a REQ-13 | INV-6 | Bajo / B |
| **S4** | Módulo de 8 Progresiones | REQ-14 a REQ-18 | INV-1 | Medio / B |
| **S5** | Perfil DJ y WhatsApp editable | REQ-19 a REQ-24 | INV-1, INV-2 | Medio / B |
| **S6** | Higiene de gobierno BMAD | REQ-25 a REQ-28 | — | Bajo / B |

Orden: S1 primero (red de seguridad); S2 a S5 después; S6 al final.

## Done when

- Un PR con error de tipos, lint o test roto falla en Actions y `deploy.yml` no publica (S1).
- `npm test` y el script SQL de RLS pasan; la escalada de privilegios es rechazada (S1).
- Una versión nueva llega a una PWA instalada en iOS con aviso y sin perder sesión (S2).
- El keepalive corre semanalmente y falla en rojo si Supabase no responde (S3).
- Las 8 progresiones se ven y funcionan a 360 px en Dark y Light (S4).
- Perfil DJ y edición de WhatsApp funcionan, y `src/` no contiene números hardcodeados (S5).
- `tickets.py status` del Epic 1 en `done` y documentos alineados (S6).

## Boundaries

- Non-goal: Google OAuth (`RF-01`), diferido por decisión del Product Owner.
- Non-goal: entorno Staging y monitoreo (`Sentry` / `client_errors`): Epic 3.
- Non-goal: `wrangler.toml`/`wrangler.jsonc` en raíz y reconectar Git en Cloudflare.
- Non-goal: pasarela de pagos, semáforo de vencimientos, router, Capacitor.
- Constraint: no se usa `sb_secret_...` en ningún lugar; PowerShell 5 sin `&&`.
- Touch point: Supabase `hgxrgjizrldrtfestrel` (esquemas `001` y `002`); la persona dueña ejecuta cualquier migración nueva.

## References

- prd — `_bmad-output/epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp.md`
- release — `docs/release-v1.0.0-cicd.md`
- deferred — `_bmad-output/deferred-work.md`
- epic anterior — `_bmad-output/epic-admin-panel-mvp/`

## Notes

- Decision (2026-12-06): el PO autorizó instalar `vitest` como `devDependency` en S1 y que S6 modifique `docs/` y `README.md`.
- Decision (2026-12-06): REQ reinician en REQ-01 (convención del Epic 1).
- Decision: los non-goals del Epic 1 (framework de pruebas, cron, editar `admin_whatsapp`, Progresiones, Perfil DJ) entran aquí por decisión del PO.
- Open question (Winston): cómo hace `deploy.yml` esperar a CI (`workflow_run` o job `needs` en un solo workflow) y qué endpoint ligero usa el keepalive.
- Open question (Winston): `app_settings` ya tiene política UPDATE solo-admin en `001`; confirmar si S5 necesita migración `003`.
