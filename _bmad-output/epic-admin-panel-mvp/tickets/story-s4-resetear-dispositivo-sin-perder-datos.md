---
id: 4
type: story
title: "S4 — Resetear dispositivo sin perder datos"
parent: epic-admin-panel-mvp
covers: [REQ-32, REQ-33]
invariants: [INV-2, INV-3]
context: [src/App.tsx, src/services/offlineGuard.ts, src/services/authService.ts, supabase/migrations/001_esquema_y_rls.sql]
after: [3]
refined: true
hitl: false
risk: medium
---

# S4 — Resetear dispositivo sin perder datos

## Description

El Admin pulsa «Resetear dispositivo» en la fila de un DJ; el DJ entra desde el equipo nuevo y queda vinculado, sin que cambien sus días, estado, última acreditación ni rol.

## Requirements

- **REQ-32 — Resetear dispositivo:** Cuando el Admin pulsa «Resetear dispositivo», el panel deberá limpiar `device_id` y `device_label` y ningún otro campo.
- **REQ-33 — Integridad al resetear:** Cuando una cuenta vincula un equipo nuevo tras un reseteo, el sistema no deberá cambiar su vencimiento, estado, última acreditación ni rol.

Aplican también REQ-34 y REQ-35 (lista actualizada y error visible), cubiertos en S3 y reutilizados aquí. Resetear una cuenta sin dispositivo no es error y no tiene efecto visible (PRD, sección Rules).

## Invariants & Boundaries

- Binding invariants: `INV-2` (autoridad del servidor), `INV-3` (integridad al cambiar de dispositivo).
- Must not change: la regla de `001` por la que una cuenta no admin solo vincula equipo si `device_id` es `null` y su estado es `free` o `paid`.
- Must not change: la fila del Admin sigue sin botones (REQ-25).
- Out: columna `device_bound_at` (descartada en el PRD, OQ-2).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-32 | «Resetear dispositivo» a una cuenta Pago con equipo vinculado | `device_id` y `device_label` quedan vacíos; el resto de la fila igual | PC y celular; revisar fila y Supabase |
| REQ-32 | Resetear una cuenta sin dispositivo | Sin cambios y sin error | PC y celular |
| REQ-33, INV-3 | El DJ entra desde un equipo nuevo tras el reseteo | Entra; el equipo queda vinculado; días restantes, estado, última acreditación y rol iguales a antes | Segundo equipo; comparar fila antes y después |
| REQ-33 | El DJ intenta entrar desde el equipo viejo tras vincular el nuevo | Bloqueo por dispositivo distinto | PC y celular |
| INV-2 | Cuenta no admin intenta poner `device_id` en `null` desde la consola | El servidor rechaza el cambio | Consola del navegador, PC |

Verify: como Admin, resetear el dispositivo de la cuenta de pruebas, entrar con ella desde otro equipo y comparar su fila antes y después (días restantes, estado y última acreditación idénticos) — paso 9 del guion del PRD.

## References

- parent — `_bmad-output/epic-admin-panel-mvp/epic-admin-panel-mvp.md`, sección Requirements
- prd — `_bmad-output/epic-admin-panel-mvp/prd-epic-admin-panel-mvp/prd-epic-admin-panel-mvp.md`, UJ-4 y OQ-2
- schema — `supabase/migrations/001_esquema_y_rls.sql`, función `protect_profile_columns`

## Notes

- Assumption: el trigger de `001` ya permite la nueva vinculación (el DJ no admin cambia `device_id` solo cuando es `null` y su estado es `free`/`paid`) y, con `002`, mantiene protegida `last_renewed_at`; basta probarlo, no se espera cambio de esquema en S4.
- Assumption: un DJ con la sesión abierta sigue dentro hasta su próxima validación (PRD, sección Rules).
- Depende de S3 solo por el orden de la lista y de la confirmación de errores; podría construirse tras S2 si hiciera falta.
