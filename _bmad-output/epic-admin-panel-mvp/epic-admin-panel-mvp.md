---
type: epic
title: "El Admin gestiona cuentas desde la app y cada tipo de cuenta recibe sus reglas de acceso"
covers: []
okrs: []
invariants: [INV-1, INV-2, INV-3, INV-4, INV-5]
sources:
  - _bmad-output/epic-admin-panel-mvp/prd-epic-admin-panel-mvp/prd-epic-admin-panel-mvp.md
  - CLAUDE.md
  - supabase/migrations/001_esquema_y_rls.sql
companions:
  - _bmad-output/epic-admin-panel-mvp/prd-epic-admin-panel-mvp/prd-epic-admin-panel-mvp.md
after: []
refined: true
risk: high
status: done
---

# El Admin gestiona cuentas desde la app y cada tipo de cuenta recibe sus reglas de acceso

## Description

Hoy una cuenta nueva queda en `pending` y nada en la app la aprueba; `AuthGate` no deja entrar a un admin en `pending` y nada bloquea a una cuenta `paid` vencida. Este epic agrega la vista «Admin» dentro de `App.tsx`, las acciones de gestión y las reglas de acceso por tipo de cuenta, adelantando de la Ola 4 solo el Panel Admin mínimo. Detalle de viajes, casos límite y checklist de Supabase: ver el PRD en `companions:`.

## Outcome

El Admin (dueño de Camelot) aprueba, acredita, suspende y cambia de equipo a los DJ desde la app, sin SQL Editor, y un tester completa el guion de 10 pasos del PRD (sección Instrumentation).

## OKRs

Sin OKRs. El PRD define un único criterio de éxito: el guion manual de 10 pasos (ver `Done when`).

## Invariants

- **INV-1 — Sin datos privados en el código:** El código de `src/` no deberá contener correos ni teléfonos del Administrador.
- **INV-2 — Autoridad del servidor:** La base de datos deberá rechazar cualquier cambio de rol, estado, vencimiento o última acreditación hecho por una cuenta que no sea admin.
- **INV-3 — Integridad al cambiar de dispositivo:** El reseteo y la nueva vinculación de dispositivo no deberán cambiar días vigentes, estado, última acreditación ni rol.
- **INV-4 — Free no vence:** Una cuenta Free no deberá tener fecha de vencimiento.
- **INV-5 — Sin registro de pagos:** El sistema no deberá guardar historial, montos ni tablas de pagos.

## Requirements

### Acceso por tipo de cuenta

- **REQ-01 — Admin entra siempre:** Mientras `role` sea `admin`, la aplicación deberá permitir el acceso sin importar `access_status` ni fechas.
- **REQ-02 — Admin sin dispositivo:** Mientras `role` sea `admin`, la aplicación no deberá vincular, comparar ni exigir reseteo de dispositivo.
- **REQ-03 — Admin sin límite offline:** Mientras `role` sea `admin`, la aplicación no deberá aplicar el límite de 8 horas ni la verificación de reloj anti-retroceso.
- **REQ-36 — Admin entra sin conexión:** Cuando no hay conexión y la última sesión fue de un admin, la aplicación deberá permitir el acceso al visor musical.
- **REQ-04 — Admin sin avisos:** Mientras `role` sea `admin`, la aplicación no deberá mostrar `RenewalBanner` ni pantallas de bloqueo.
- **REQ-05 — Free entra:** Mientras el estado sea `free`, la aplicación deberá permitir el acceso sin evaluar fecha de vencimiento.
- **REQ-06 — Free sin contador:** Mientras el estado sea `free`, la aplicación no deberá mostrar `RenewalBanner` ni contador de días.
- **REQ-07 — Free con límites:** Mientras el estado sea `free`, la aplicación deberá aplicar 1 dispositivo y pase offline de 8 horas con reloj anti-retroceso.
- **REQ-08 — Pendiente bloqueada:** Mientras el estado sea `pending`, la aplicación deberá mostrar la pantalla de espera y ocultar el contenido.
- **REQ-09 — Pago vigente entra:** Mientras el estado sea `paid` y el vencimiento sea futuro, la aplicación deberá permitir el acceso con 1 dispositivo y pase offline de 8 horas.
- **REQ-10 — Aviso de renovación:** Mientras el estado sea `paid` y falten 5 días o menos, la aplicación deberá mostrar `RenewalBanner` con los días restantes.
- **REQ-11 — Bloqueo por vencimiento:** SI el estado es `paid` y el vencimiento es menor o igual a ahora, ENTONCES la aplicación deberá bloquear el acceso y mostrar «Suscripción vencida».
- **REQ-12 — WhatsApp en vencida:** La pantalla «Suscripción vencida» deberá mostrar un botón que abre WhatsApp con el número `admin_whatsapp` de `app_settings`.
- **REQ-13 — Suspendida bloqueada:** SI el estado es `suspended`, ENTONCES la aplicación deberá bloquear el acceso y mostrar una pantalla de suspensión con el botón de WhatsApp del Admin.
- **REQ-14 — Vencimiento en sesión:** SI el vencimiento se cumple con la sesión abierta, ENTONCES la aplicación deberá bloquear el acceso en menos de 60 segundos sin recargar.
- **REQ-15 — Vencimiento sin conexión:** SI no hay conexión y el reloj protegido de `offlineGuard` pasa el vencimiento de una cuenta `paid`, ENTONCES la aplicación deberá bloquear el acceso.
- **REQ-16 — Hora del servidor:** Cuando hay conexión, la aplicación deberá usar la hora del servidor para validar vencimientos y calcular acreditaciones.

### Panel Admin

- **REQ-17 — Pestaña solo admin:** Mientras `role` sea `admin`, la aplicación deberá mostrar la vista «Admin» dentro de `App.tsx` sin usar router.
- **REQ-18 — Pestaña oculta a otros:** Mientras `role` no sea `admin`, la aplicación no deberá mostrar la vista «Admin».
- **REQ-19 — Lista filtrable:** La vista «Admin» deberá mostrar una sola lista con filtros Todos, Pendientes, Pagos activos, Vencidos, Free y Suspendidos.
- **REQ-20 — Búsqueda:** La vista «Admin» deberá filtrar la lista por el texto escrito en el campo de búsqueda de correo.
- **REQ-21 — Datos de fila:** Cada fila deberá mostrar el correo, el tipo (Admin, Free, Pago, Vencido, Pendiente o Suspendido) y si hay dispositivo vinculado.
- **REQ-22 — Días restantes:** Cada fila de cuenta Pago o Vencido deberá mostrar «N días restantes», «Vence hoy» o «Vencido hace N días».
- **REQ-23 — Última acreditación:** Cada fila de cuenta Pago o Vencido deberá mostrar la fecha y hora de la última acreditación.
- **REQ-24 — Free y Admin sin vencimiento:** Las filas Free y Admin no deberán mostrar contador de días ni fecha de vencimiento.
- **REQ-25 — Admin solo lectura:** La fila del Admin maestro no deberá mostrar botones de acción.

### Acciones del Admin

- **REQ-26 — Asignar Free:** Cuando el Admin pulsa «Asignar Free», el panel deberá poner `access_status` en `free` y `membership_expires_at` en `null`.
- **REQ-27 — Acreditar sobre vigente:** Cuando el Admin pulsa «Acreditar +30 días» sobre una cuenta `paid` con vencimiento futuro, el panel deberá sumar 30 días exactos al vencimiento actual.
- **REQ-28 — Acreditar en otro caso:** Cuando el Admin pulsa «Acreditar +30 días» sobre una cuenta no vigente, el panel deberá poner `paid` y vencimiento en ahora más 30 días. «No vigente»: vencida, `pending`, `free`, `suspended` o vencimiento `null`.
- **REQ-29 — Registrar acreditación:** Cuando el Admin guarda una acreditación, el panel deberá guardar la fecha y hora de esa acreditación como última acreditación.
- **REQ-30 — Confirmar antes de guardar:** Cuando el Admin pulsa «Acreditar +30 días», el panel deberá mostrar el nuevo vencimiento y pedir confirmación antes de guardar.
- **REQ-31 — Suspender:** Cuando el Admin pulsa «Suspender», el panel deberá poner `access_status` en `suspended`.
- **REQ-32 — Resetear dispositivo:** Cuando el Admin pulsa «Resetear dispositivo», el panel deberá limpiar `device_id` y `device_label` y ningún otro campo.
- **REQ-33 — Integridad al resetear:** Cuando una cuenta vincula un equipo nuevo tras un reseteo, el sistema no deberá cambiar su vencimiento, estado, última acreditación ni rol.
- **REQ-34 — Lista actualizada:** Cuando una acción termina bien, el panel deberá refrescar la lista con los valores nuevos.
- **REQ-35 — Fallo de acción:** SI una acción falla por red o permiso, ENTONCES el panel deberá mostrar el error y dejar la fila sin cambios.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Acceso según tipo de cuenta + migración 002 | REQ-01 a REQ-16, REQ-36 | INV-1, INV-2, INV-5 | — |
| **S2** | Vista Admin y lista filtrable (solo lectura) | REQ-17 a REQ-25 | INV-1 | — |
| **S3** | Aprobar, acreditar y suspender | REQ-26 a REQ-31, REQ-34, REQ-35 | INV-1, INV-2, INV-4, INV-5 | — |
| **S4** | Resetear dispositivo sin perder datos | REQ-32, REQ-33 | INV-2, INV-3 | — |

## Done when

- Un tester ejecuta el guion de 10 pasos del PRD (sección Instrumentation) completo, en PC y en celular, sin usar el SQL Editor, salvo el paso 5 que lo permite solo para forzar el vencimiento.
- Ninguna cuenta no admin puede cambiar `role`, `access_status`, `membership_expires_at` ni `last_renewed_at` (INV-2), comprobado con una cuenta de pruebas.
- Una búsqueda de texto en `src/` no encuentra correos ni teléfonos del Admin (INV-1).
- Tras resetear el dispositivo y entrar desde otro equipo, días restantes, estado y última acreditación quedan iguales (INV-3).

## Boundaries

- Non-goal: editar `admin_whatsapp` desde la interfaz (se edita en Supabase).
- Non-goal: tabla, historial o módulo de pagos y montos; semáforo de vencimientos.
- Non-goal: resto de la Ola 4 (módulo de 8 progresiones, Perfil DJ, despliegue en Cloudflare), Google OAuth, framework de pruebas, router y cron jobs.
- Non-goal: modificar `docs/` o `CLAUDE.md`.
- Touch point: Supabase (`profiles`, RLS, trigger `protect_profile_columns`, `app_settings.admin_whatsapp`) — la migración `002` la escribe la story S1 y la ejecuta la persona dueña en Supabase.

## References

- prd — `_bmad-output/epic-admin-panel-mvp/prd-epic-admin-panel-mvp/prd-epic-admin-panel-mvp.md`, secciones Requirements, Instrumentation, Product specifics (checklist de Supabase)
- schema — `supabase/migrations/001_esquema_y_rls.sql`, trigger `protect_profile_columns` y políticas de `profiles`

## Notes

- Decision (2026-12-05): el corte en S1 a S4 y su orden vienen verbatim del `Chunky story slice map` del PRD, confirmado por el usuario al pedir la creación.
- Decision (2026-12-05): no se escribió `active_initiative` en `_bmad/custom/config.user.toml` porque la regla del usuario limita los cambios a `_bmad-output/`; los comandos de `tickets.py` reciben la carpeta del epic.
- Open question (para el usuario, antes de construir S1): REQ-16 pide la hora del servidor, pero hoy el cliente no tiene cómo leerla (`offlineGuard` usa `Date.now()`; `001` no define función de hora) y el PRD limita `002` a `last_renewed_at`. Opciones: (a) leer el encabezado `Date` de una respuesta de Supabase, sin cambio de esquema, pero el navegador puede no exponerlo por CORS y debe probarse primero; (b) agregar a `002` una función SQL mínima de hora del servidor. Recomendación: Winston decide en un chat nuevo; no cambia ningún REQ.
- Open question (para S2): `diasRestantes` en `renewal.ts` redondea hacia arriba, así que con menos de 24 h devuelve 1 y nunca llega a «Vence hoy»; el PRD (OQ-4) pide ambos textos. Hay que fijar el umbral de «Vence hoy» al construir S2.
- Assumption: la fila Admin aparece solo en el filtro «Todos» (no encaja en los otros cinco); confirmar al construir S2.
- Assumption: acreditar no escribe `payment_activated_at` (el PRD descarta reutilizarlo); queda como está.
