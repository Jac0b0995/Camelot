---
id: 2
type: story
title: "S2 — Vista Admin y lista filtrable"
parent: epic-admin-panel-mvp
covers: [REQ-17, REQ-18, REQ-19, REQ-20, REQ-21, REQ-22, REQ-23, REQ-24, REQ-25]
invariants: [INV-1]
context: [src/App.tsx, src/services/authService.ts, src/services/renewal.ts, src/types/index.ts, supabase/migrations/001_esquema_y_rls.sql]
after: [1]
refined: true
hitl: false
risk: medium
---

# S2 — Vista Admin y lista filtrable

## Description

El Admin ve la pestaña «Admin» en `App.tsx` y una lista de todas las cuentas con filtros, búsqueda por correo, días restantes y última acreditación. Es solo lectura: las acciones llegan en S3 y S4.

## Requirements

- **REQ-17 — Pestaña solo admin:** Mientras `role` sea `admin`, la aplicación deberá mostrar la vista «Admin» dentro de `App.tsx` sin usar router.
- **REQ-18 — Pestaña oculta a otros:** Mientras `role` no sea `admin`, la aplicación no deberá mostrar la vista «Admin».
- **REQ-19 — Lista filtrable:** La vista «Admin» deberá mostrar una sola lista con filtros Todos, Pendientes, Pagos activos, Vencidos, Free y Suspendidos.
- **REQ-20 — Búsqueda:** La vista «Admin» deberá filtrar la lista por el texto escrito en el campo de búsqueda de correo.
- **REQ-21 — Datos de fila:** Cada fila deberá mostrar el correo, el tipo (Admin, Free, Pago, Vencido, Pendiente o Suspendido) y si hay dispositivo vinculado.
- **REQ-22 — Días restantes:** Cada fila de cuenta Pago o Vencido deberá mostrar «N días restantes», «Vence hoy» o «Vencido hace N días».
- **REQ-23 — Última acreditación:** Cada fila de cuenta Pago o Vencido deberá mostrar la fecha y hora de la última acreditación.
- **REQ-24 — Free y Admin sin vencimiento:** Las filas Free y Admin no deberán mostrar contador de días ni fecha de vencimiento.
- **REQ-25 — Admin solo lectura:** La fila del Admin maestro no deberá mostrar botones de acción.

## Invariants & Boundaries

- Binding invariants: `INV-1` (sin datos privados en `src/`).
- Must not change: las reglas de acceso de S1; la pantalla principal (rueda y tarjeta de tonalidad) para quien no es admin.
- Out: botones de acción (S3 y S4); paginación o semáforo de vencimientos.

## Verification

Datos de prueba: Admin, Free, Pago vigente, Pago vencido, `pending`, `suspended`, uno con dispositivo vinculado y otro sin él.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-17 | Entrar como Admin | Aparece la pestaña «Admin»; cambiar de vista no recarga ni cambia la URL | PC y celular |
| REQ-18 | Entrar como Free y como Pago | No hay pestaña «Admin» | PC y celular |
| REQ-19 | Pulsar cada uno de los 6 filtros | Cada filtro muestra solo su grupo; «Todos» muestra todas | PC y celular |
| REQ-20 | Escribir parte de un correo | La lista se acota a los correos que lo contienen | PC y celular |
| REQ-21 | Mirar una fila de cada tipo | Muestra correo, tipo e indicador de dispositivo vinculado o sin vincular | PC y celular |
| REQ-22 | Pago con 18 días, Pago que vence hoy, Pago vencido hace 3 días | «18 días restantes», «Vence hoy», «Vencido hace 3 días» | PC y celular |
| REQ-23 | Fila Pago o Vencido | Muestra fecha y hora de la última acreditación | PC y celular |
| REQ-24 | Fila Free y fila Admin | Sin contador ni fecha de vencimiento | PC y celular |
| REQ-25 | Fila del Admin | Sin botones de acción | PC y celular |

Verify: como Admin, en PC y celular, recorrer los 6 filtros y la búsqueda sobre las cuentas de prueba y confirmar que ninguna fila tiene botones; como Free, confirmar que no existe la pestaña.

## References

- parent — `_bmad-output/epic-admin-panel-mvp/epic-admin-panel-mvp.md`, sección Requirements
- prd — `_bmad-output/epic-admin-panel-mvp/prd-epic-admin-panel-mvp/prd-epic-admin-panel-mvp.md`, secciones Panel Admin y OQ-4 (días restantes)
- schema — `supabase/migrations/001_esquema_y_rls.sql`, política «Admin tiene control total sobre profiles» (permite leer todas las filas)

## Notes

- Open question: `diasRestantes` (`src/services/renewal.ts`) redondea hacia arriba, así que con menos de 24 h da 1 y nunca llega a «Vence hoy». Fijar el umbral de «Vence hoy» al refinar o construir (OQ-4 del PRD la deja revisable en S2); «Vencido hace N días» necesita contar días completos hacia abajo.
- Assumption: la fila Admin aparece solo en «Todos».
- Assumption: la lista lee `profiles` con la sesión del Admin (RLS ya lo permite); `getProfile` en `authService.ts` no trae `device_label` ni `last_renewed_at`, así que hace falta una lectura nueva y ampliar el tipo `Profile` en `src/types/index.ts`.
- Depende de S1: la columna `last_renewed_at` y el rol Admin entrando siempre.
