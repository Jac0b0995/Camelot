---
title: 'S2 — Vista Admin y lista filtrable'
type: feature
ticket: 'story-s2-vista-admin-y-lista-filtrable'
created: '2026-12-05'
status: in-review
baseline_revision: '20b3f8bd7f1682da22c6308dc94c202ba419cf28'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [src/App.tsx, src/services/authService.ts, src/services/renewal.ts, src/types/index.ts, supabase/migrations/001_esquema_y_rls.sql]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-17..REQ-25, INV-1

**Problem:** El Admin no tiene forma de ver las cuentas ni su estado de membresía.

**Approach:** Pestaña «Admin» en `App.tsx` (solo `role==='admin'`), lectura de `profiles` con la sesión del Admin, lista única con 6 filtros, búsqueda por correo y días restantes vía `estadoVencimiento` con hora del servidor. Solo lectura.

## Boundaries & Constraints

**Always:** INV-1 (sin datos reales en `src/`). Umbral «Vence hoy» = `estadoVencimiento` tipo `hoy` (0<r<24 h, ya fijado en S1). `paid` sin fecha válida = Vencido. Fila Admin solo en «Todos».

**Never:** acciones S3 (Asignar Free, Acreditar, Suspender) y S4 (Resetear dispositivo); tocar `supabase/migrations/`, `CLAUDE.md`, `docs/`, `_bmad/`; router; cambiar reglas de acceso de S1; commit.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-17 | Admin | role admin | Pestaña «Admin»; sin recarga ni cambio de URL | — |
| REQ-18 | No admin | role user | Sin pestaña ni vista Admin | — |
| REQ-19 | Filtros | 6 botones | Cada uno muestra solo su grupo | lista vacía → mensaje |
| REQ-20 | Búsqueda | texto parcial | Acota por correo (sin distinguir mayúsculas) | — |
| REQ-21 | Fila | cualquier tipo | Correo, tipo, dispositivo vinculado/sin vincular | — |
| REQ-22 | Pago/Vencido | 18 d / <24 h / vencido 3 d | «18 días restantes» / «Vence hoy» / «Vencido hace 3 días» | — |
| REQ-23 | Pago/Vencido | `last_renewed_at` | Fecha y hora; null → «Sin acreditación registrada» | — |
| REQ-24 | Free/Admin | — | Sin contador ni vencimiento | — |
| REQ-25 | Admin | — | Fila con etiqueta, sin botones | — |

</frozen-after-approval>

## Code Map

- `src/App.tsx` -- `Main` + `AuthGate`; sin router. `AuthGate` pasa `isAdmin`/`nowMs` a hijos (render-prop).
- `src/services/authService.ts` -- añadir `listProfiles()` (SELECT, RLS admin ya lo permite).
- `src/services/renewal.ts` -- `estadoVencimiento` (reusar, no cambiar).
- `src/types/index.ts` -- `Profile` + `device_label?`.
- `src/features/admin/adminList.ts` (nuevo, puro) y `AdminPanel.tsx` (nuevo, UI).

## Tasks & Acceptance

- [ ] `types/index.ts`, `authService.ts` -- `device_label`, `listProfiles`
- [ ] `features/admin/adminList.ts` -- categoría, filtro, orden, texto de días
- [ ] `features/admin/AdminPanel.tsx` -- UI responsive
- [ ] `AuthGate.tsx`, `App.tsx` -- pestaña solo admin
- AC: REQ-17..25 según matriz; `tsc`, `build`, `eslint src` sin errores.

## Implementation Notes

Sin subagente (no autorizado): implementación directa. Orden de lista (la historia no lo define): Pendientes, Vencidos, Pagos (menos días primero), Free, Suspendidos, Admin; empates por correo.

## Verification

- `npx tsc --noEmit`
- `npm run build`
- `npx eslint src`
