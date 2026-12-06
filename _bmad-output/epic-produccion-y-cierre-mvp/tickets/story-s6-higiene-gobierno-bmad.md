---
id: 6
type: story
title: "S6 — Higiene de gobierno BMAD"
parent: epic-produccion-y-cierre-mvp
covers: [REQ-25, REQ-26, REQ-27, REQ-28]
invariants: []
context: [README.md, _bmad-output/deferred-work.md, _bmad-output/epic-admin-panel-mvp/retrospective.md, _bmad-output/epic-admin-panel-mvp/tickets/tickets.toml, docs/plan_de_acci_n_t_cnico_para_claude_vs_code_github.md]
after: [1, 2, 3, 4, 5]
refined: true
hitl: false
risk: low
---

# S6 — Higiene de gobierno BMAD

**Riesgo:** Bajo · **Estrategia:** Plan B.

## Description

Se cierra el Epic 1 en el tablero y se alinean README, retrospectiva, deuda diferida y plan técnico con la realidad de producción.

## Requirements

- **REQ-25 — Epic 1 cerrado:** `tickets.toml` y cada `story-s*.md` del Epic 1 deberán reflejar `status: done`.
- **REQ-26 — Docs alineados:** `README.md` y la retrospectiva del Epic 1 deberán describir GitHub Actions y Node 20.
- **REQ-27 — Deuda al día:** `deferred-work.md` deberá reflejar RF-01 pausado, Staging y Sentry en Epic 3, y retirar lo ya resuelto (CI, `wrangler.jsonc`).
- **REQ-28 — Plan técnico:** Las casillas completadas hasta `v1.0.0` del plan técnico deberán estar marcadas.

## Invariants & Boundaries

- Must not change: `src/`, `package.json`, `.github/workflows/`.
- Autorizado por el PO (2026-12-06): modificar `README.md` y `docs/plan_de_acci_n_t_cnico_para_claude_vs_code_github.md`.
- Out: reescribir el Documento Maestro.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-25 | Given el Epic 1, When se ejecuta `tickets.py status`, Then | Las 4 historias en `done` | PowerShell |
| REQ-26 | Given README y retro, When se leen, Then | Dicen GitHub Actions y Node 20, sin Git de Cloudflare ni Node 22 | Revisión |
| REQ-27 | Given `deferred-work.md`, When se lee, Then | RF-01 pausado; Staging/Sentry en Epic 3; sin CI ni `wrangler.jsonc` pendientes | Revisión |
| REQ-28 | Given el plan técnico, When se revisa, Then | Casillas hasta v1.0.0 marcadas según el código real | Revisión |

Verify: PowerShell `python _bmad/method/scripts/tickets.py status _bmad-output/epic-admin-panel-mvp` y lectura de los 4 documentos.

## References

- parent — `_bmad-output/epic-produccion-y-cierre-mvp/epic-produccion-y-cierre-mvp.md`
- prd — `_bmad-output/epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp.md`, REQ-25 a REQ-28
- release — `docs/release-v1.0.0-cicd.md`

## Notes

- Open question (OQ-5): el status del Epic 1 vive en `*-plan.md`; definir si se usa `tickets.py mark` o se añade el campo a los `story-s*.md`.
- Marcar solo lo verificable en el código; la casilla de ejecutar SQL y promover al Admin se confirma con la persona dueña.
- Ejecutar al final, cuando S1 a S5 estén cerrados, para que la documentación refleje el estado real.
