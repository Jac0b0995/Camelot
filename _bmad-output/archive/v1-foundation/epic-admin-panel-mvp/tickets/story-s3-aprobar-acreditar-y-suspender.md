---
id: 3
type: story
title: "S3 — Aprobar, acreditar y suspender"
parent: epic-admin-panel-mvp
covers: [REQ-26, REQ-27, REQ-28, REQ-29, REQ-30, REQ-31, REQ-34, REQ-35]
invariants: [INV-1, INV-2, INV-4, INV-5]
context: [src/App.tsx, src/services/authService.ts, src/services/renewal.ts, src/types/index.ts, supabase/migrations/001_esquema_y_rls.sql]
after: [2]
refined: true
hitl: false
risk: high
---

# S3 — Aprobar, acreditar y suspender

## Description

Desde la fila de cada cuenta (menos la del Admin), el Admin asigna Free, acredita +30 días con confirmación previa y suspende. La lista se actualiza al terminar y muestra el error si algo falla.

## Requirements

- **REQ-26 — Asignar Free:** Cuando el Admin pulsa «Asignar Free», el panel deberá poner `access_status` en `free` y `membership_expires_at` en `null`.
- **REQ-27 — Acreditar sobre vigente:** Cuando el Admin pulsa «Acreditar +30 días» sobre una cuenta `paid` con vencimiento futuro, el panel deberá sumar 30 días exactos al vencimiento actual.
- **REQ-28 — Acreditar en otro caso:** Cuando el Admin pulsa «Acreditar +30 días» sobre una cuenta no vigente, el panel deberá poner `paid` y vencimiento en ahora más 30 días. «No vigente»: vencida, `pending`, `free`, `suspended` o vencimiento `null`.
- **REQ-29 — Registrar acreditación:** Cuando el Admin guarda una acreditación, el panel deberá guardar la fecha y hora de esa acreditación como última acreditación.
- **REQ-30 — Confirmar antes de guardar:** Cuando el Admin pulsa «Acreditar +30 días», el panel deberá mostrar el nuevo vencimiento y pedir confirmación antes de guardar.
- **REQ-31 — Suspender:** Cuando el Admin pulsa «Suspender», el panel deberá poner `access_status` en `suspended`.
- **REQ-34 — Lista actualizada:** Cuando una acción termina bien, el panel deberá refrescar la lista con los valores nuevos.
- **REQ-35 — Fallo de acción:** SI una acción falla por red o permiso, ENTONCES el panel deberá mostrar el error y dejar la fila sin cambios.

Reglas de contorno (del PRD, sección Rules): asignar Free a una cuenta `paid` deja `last_renewed_at` guardado, aunque no se muestre (OQ-3); suspender no borra vencimiento ni última acreditación.

## Invariants & Boundaries

- Binding invariants: `INV-1` (sin datos privados en `src/`), `INV-2` (autoridad del servidor), `INV-4` (Free sin vencimiento), `INV-5` (sin registro de pagos).
- Must not change: `device_id` y `device_label` (los toca solo S4); `role`; `payment_activated_at`.
- Out: tabla, historial o montos de pagos; acciones sobre la fila del Admin.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-26, INV-4 | «Asignar Free» a una `pending` y a una `paid` | `free` y vencimiento vacío en ambas; la cuenta entra sin contador | PC y celular; revisar fila |
| REQ-28, REQ-29 | «Acreditar +30 días» a una `pending`, una vencida y una `suspended` | `paid`, vencimiento = ahora + 30 días; la última acreditación muestra la hora actual | PC y celular |
| REQ-27 | «Acreditar +30 días» a una `paid` con 18 días | «48 días restantes»; el vencimiento = el anterior + 30 días exactos | PC y celular |
| REQ-30 | Pulsar «Acreditar +30 días» y luego cancelar | La confirmación muestra el nuevo vencimiento; al cancelar no cambia nada | PC y celular |
| REQ-31 | «Suspender» a una `paid` | `suspended`; el DJ ve la pantalla de suspensión (S1) | PC y celular |
| REQ-34 | Terminar cualquier acción | La fila muestra los valores nuevos sin recargar la página | PC y celular |
| REQ-35 | Quitar la red y pulsar una acción | Error visible; la fila queda igual | Modo avión; PC y celular |
| INV-2 | Cuenta Free intenta cambiar su propio `access_status` o `membership_expires_at` desde la consola | El servidor rechaza el cambio | Consola del navegador, PC |
| INV-1, INV-5 | Búsqueda de texto en `src/` y revisión de `supabase/migrations/` | Sin correos ni teléfonos del Admin; sin tablas de pagos | PC |

Verify: como Admin, en PC y celular, aprobar una cuenta `pending` con «Asignar Free», acreditar +30 a otra, acreditar de nuevo sobre días vigentes y suspender una, confirmando fechas exactas y la última acreditación en cada paso (pasos 2, 3, 4, 6, 7 y 8 del guion del PRD).

## References

- parent — `_bmad-output/epic-admin-panel-mvp/epic-admin-panel-mvp.md`, sección Requirements
- prd — `_bmad-output/epic-admin-panel-mvp/prd-epic-admin-panel-mvp/prd-epic-admin-panel-mvp.md`, secciones Acciones del Admin, Rules (diagrama de estados) y OQ-3
- schema — `supabase/migrations/001_esquema_y_rls.sql`, política «Admin tiene control total sobre profiles»

## Notes

- Open question: el cálculo de «ahora + 30 días» exige la hora del servidor (REQ-16); depende de lo que se decida en S1 sobre su fuente.
- Assumption: «30 días exactos» = 30 × 24 h, sin ajustes por cambio de horario.
- Depende de S2 (la fila y la lista) y de S1 (columna `last_renewed_at` y reglas de acceso).
- Risk (alto): escribe estado y fechas de cuentas de pago. Check adicional: verificar en Supabase que `last_renewed_at` y `membership_expires_at` guardados coinciden con lo mostrado en la confirmación.
