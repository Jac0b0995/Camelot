---
id: 1
type: story
title: "S1 — Acceso según tipo de cuenta"
parent: epic-admin-panel-mvp
covers: [REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08, REQ-09, REQ-10, REQ-11, REQ-12, REQ-13, REQ-14, REQ-15, REQ-16, REQ-36]
invariants: [INV-1, INV-2, INV-5]
context: [src/features/auth/AuthGate.tsx, src/features/auth/useAuth.ts, src/features/auth/BlockedScreen.tsx, src/features/auth/PendingScreen.tsx, src/services/authService.ts, src/services/offlineGuard.ts, src/services/renewal.ts, src/components/RenewalBanner.tsx, src/types/index.ts, supabase/migrations/001_esquema_y_rls.sql]
after: []
refined: true
hitl: true
risk: high
---

# S1 — Acceso según tipo de cuenta

## Description

Admin, Free, Pago vigente, vencida, suspendida y pendiente entran o se bloquean según sus reglas, incluida la migración `002` mínima. `hitl`: la persona dueña ejecuta `002` en Supabase y sigue el checklist del PRD (pasos 1 a 7).

## Requirements

Texto de cada REQ en el epic (`epic-admin-panel-mvp.md`, Requirements); aquí solo el cambio concreto que lo hace verificable.

**Migración 002 (INV-2)**

- **S1-M1 — Columna nueva:** La migración `002` deberá agregar `last_renewed_at TIMESTAMPTZ NULL` a `public.profiles` y ninguna otra columna ni tabla.
- **S1-M2 — Columna protegida:** `protect_profile_columns` deberá rechazar el cambio de `last_renewed_at` hecho por una cuenta que no sea admin.
- **S1-M3 — Sin otros cambios:** La migración `002` no deberá alterar las reglas actuales de `device_id` ni `device_label` de la migración `001`.

**Acceso por tipo de cuenta**

- **REQ-01 — Admin entra siempre:** Mientras `role` sea `admin`, `AuthGate` deberá permitir el acceso sin importar `access_status` ni fechas.
- **REQ-02 — Admin sin dispositivo:** Mientras `role` sea `admin`, `offlineGuard` no deberá vincular, comparar ni exigir reseteo de `device_id`.
- **REQ-03 — Admin sin límite offline:** Mientras `role` sea `admin`, `offlineGuard` no deberá aplicar el límite de 8 horas ni la verificación de reloj anti-retroceso.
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

## Invariants & Boundaries

- Binding invariants: `INV-1` (sin datos privados en `src/`), `INV-2` (autoridad del servidor), `INV-5` (sin registro de pagos).
- Must not change: la tabla «Diferencias por tipo de cuenta» del PRD; el pase de 8 h y el reloj anti-retroceso de Free y Pago; el aviso de `RenewalBanner` para `paid` con ≤5 días.
- Must not change: el flujo de login, registro y recuperación de contraseña (`AuthScreen`, `ResetPasswordScreen`).
- Out: la vista «Admin» y cualquier botón de gestión (S2 a S4).

## Verification

Cuentas de prueba: una Admin, una Free, una Pago, una `pending`, una `suspended`. Repetir lo marcado «PC y celular» en ambos.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| S1-M1, S1-M3 | Ejecutar `002` en Supabase | `profiles` muestra `last_renewed_at`; ninguna otra columna ni tabla nueva | Revisar en el panel de Supabase |
| S1-M2, INV-2 | Cuenta Free intenta `update profiles set last_renewed_at = now()` desde la consola del navegador | Error «No tienes permiso…»; valor sin cambio | Consola del navegador, PC |
| REQ-01, REQ-04 | Admin con `access_status` `pending`, `suspended` y `paid` vencido | Entra siempre, sin banner ni pantalla de bloqueo | Cambiar estado en SQL Editor; PC y celular |
| REQ-02 | Admin entra desde un segundo equipo | Entra; `device_id` y `device_label` del Admin siguen `null` | Segundo equipo + revisar fila |
| REQ-03, REQ-36 | Admin sin conexión con el reloj adelantado 9 h y luego retrocedido | Sigue dentro del visor en ambos casos | Modo avión + cambiar hora; PC y celular |
| REQ-05, REQ-06 | Free con `membership_expires_at` pasado | Entra; sin banner ni contador | PC y celular |
| REQ-07 | Free en segundo equipo; Free sin conexión 9 h; Free con reloj retrocedido | Bloqueo por dispositivo; bloqueo offline; bloqueo por reloj | PC y celular |
| REQ-08 | Cuenta `pending` | Pantalla de espera; sin contenido | PC y celular |
| REQ-09, REQ-10 | Paid con 30 días y con 3 días | Entra; el banner solo aparece con ≤5 días y muestra los días | PC y celular |
| REQ-11, REQ-12 | Paid con vencimiento hoy a una hora pasada | «Suscripción vencida»; el botón abre `wa.me` con el número de `app_settings` | PC y celular |
| REQ-13 | Cuenta `suspended` | Pantalla de suspensión con botón de WhatsApp | PC y celular |
| REQ-14 | Paid con vencimiento en 2 min y sesión abierta | En menos de 60 s tras el vencimiento aparece el bloqueo sin recargar | Esperar con la app abierta |
| REQ-15 | Paid sin conexión con el reloj pasando el vencimiento | Bloqueo | Modo avión + adelantar hora |
| REQ-16, INV-1 | Reloj del equipo adelantado 2 días con conexión; búsqueda de texto en `src/` | El vencimiento se decide por la hora del servidor; no hay correos ni teléfonos del Admin | PC; búsqueda en el editor |

Verify: con las cinco cuentas de prueba, en PC y celular, cada una entra o ve su pantalla según la tabla «Diferencias por tipo de cuenta» del PRD, y el Admin entra sin conexión con el reloj adelantado 9 h.

## References

- parent — `_bmad-output/epic-admin-panel-mvp/epic-admin-panel-mvp.md`, sección Requirements
- prd — `_bmad-output/epic-admin-panel-mvp/prd-epic-admin-panel-mvp/prd-epic-admin-panel-mvp.md`, secciones Diferencias por tipo de cuenta, Product specifics (migración 002 y checklist de Supabase)
- schema — `supabase/migrations/001_esquema_y_rls.sql`, función `protect_profile_columns`

## Notes

- Open question: fuente de la hora del servidor (REQ-16). Hoy no existe y `002` solo agrega `last_renewed_at`; decidir antes de construir (ver Notes del epic). No cambia ningún REQ.
- Assumption: el pase offline guardado por `offlineGuard` deberá recordar el rol y el vencimiento de la cuenta para cubrir REQ-15 y REQ-36 (hoy `validateOffline` solo acepta `free` o `paid`, y `PERFIL_OFFLINE` en `useAuth.ts` fija `role: 'user'`).
- Assumption: la pantalla de suspensión reutiliza el estilo de `PendingScreen`/`BlockedScreen`; hoy `suspended` cae en `PendingScreen` sin botón de WhatsApp.
- Assumption: hoy `useAuth.ts` revisa el perfil solo al iniciar y al pulsar «Reintentar»; REQ-14 exige una revisión periódica con conexión.
- Risk (alto): cambia el control de acceso de toda la app; un error puede dejar fuera a todos los DJ. Check adicional: probar primero con las cuentas de prueba y dejar al Admin entrar siempre antes de probar el resto.
