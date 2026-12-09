---
id: 3
type: story
title: "S3 — Keepalive semanal de Supabase"
parent: epic-produccion-y-cierre-mvp
covers: [REQ-11, REQ-12, REQ-13]
invariants: [INV-6]
context: [.github/workflows/deploy.yml, docs/documento_maestro_caso_de_negocio_y_arquitectura.md]
after: [1]
refined: true
hitl: true
risk: low
---

# S3 — Keepalive semanal de Supabase

**Riesgo:** Bajo · **Estrategia:** Plan B.

## Description

Un workflow programado consulta cada semana un endpoint público ligero de Supabase para evitar la pausa del plan Free (riesgo R-06) y avisa si falla.

## Requirements

- **REQ-11 — Programación semanal:** Un workflow deberá ejecutarse cada semana y manualmente (`workflow_dispatch`) consultando un endpoint público ligero con `VITE_SUPABASE_ANON_KEY` (`sb_publishable_...`).
- **REQ-12 — Falla visible:** SI Supabase no responde o devuelve error, ENTONCES el workflow deberá terminar con código distinto de 0.
- **REQ-13 — Logs limpios:** El workflow no deberá imprimir claves, tokens ni datos de usuarios.

## Invariants & Boundaries

- Binding invariant: `INV-6` (nunca `sb_secret_...`).
- Must not change: `deploy.yml`.
- Out: alertas por correo/Slack propias, Sentry (Epic 3).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-11 | Given el workflow en `main`, When se lanza con `workflow_dispatch`, Then | Termina en verde | GitHub Actions |
| REQ-11 | Given el archivo del workflow, When se revisa, Then | Tiene `schedule` semanal | Revisión de archivo |
| REQ-12 | Given una URL inválida (prueba en rama), When corre, Then | Termina en rojo | GitHub Actions |
| REQ-13, INV-6 | Given cualquier ejecución, When se leen los logs, Then | Sin claves, tokens ni cuerpos de respuesta | Revisión de logs |

Verify: lanzar el workflow a mano, confirmar verde y que el log solo muestra el código HTTP.

## References

- parent — `_bmad-output/epic-produccion-y-cierre-mvp/epic-produccion-y-cierre-mvp.md`
- prd — `_bmad-output/epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp.md`, REQ-11 a REQ-13, UJ-3
- maestro — `docs/documento_maestro_caso_de_negocio_y_arquitectura.md`, riesgo R-06

## Notes

- Open question (Winston): endpoint concreto y manejo de respuesta (OQ-2); evitar imprimir el cuerpo.
- HITL: el secreto `VITE_SUPABASE_ANON_KEY` ya existe en el repo; la persona dueña confirma que es la publishable.
- Un cron de GitHub se desactiva tras 60 días sin actividad del repo: considerar en el diseño.
