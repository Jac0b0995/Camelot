---
title: "Epic PRD: Panel de Administración MVP"
template: prd-epic
label: "Epic PRD"
version: 1.2.0
description: "Panel Admin mínimo y reglas de acceso por tipo de cuenta para destrabar las pruebas de Control de Acceso de Camelot."
agents: [bmad-agent-pm]
status: final
created: "2026-12-05"
updated: "2026-12-05"
sources:
  - CLAUDE.md
  - docs/documento_maestro_caso_de_negocio_y_arquitectura.md
  - docs/plan_de_acci_n_t_cnico_para_claude_vs_code_github.md
  - supabase/migrations/001_esquema_y_rls.sql
  - src/features/auth/AuthGate.tsx
  - src/features/auth/useAuth.ts
  - src/services/authService.ts
  - src/services/offlineGuard.ts
  - src/components/RenewalBanner.tsx
---

# Epic PRD: Panel de Administración MVP

## Table of Contents

- [Context](#context)
- [Invariants](#invariants)
- [Journeys and flows](#journeys-and-flows)
- [Requirements](#requirements)
- [Rules, edge cases and failure modes](#rules-edge-cases-and-failure-modes)
- [Instrumentation](#instrumentation)
- [Seams](#seams)
- [Product specifics](#product-specifics)
- [Changes to the parent](#changes-to-the-parent)
- [Chunky story slice map](#chunky-story-slice-map)
- [Open questions](#open-questions)

## Context

**Problema.** Hoy una cuenta nueva queda en `pending` y nada en la app puede aprobarla. El Admin solo puede cambiar estado, vencimiento o dispositivo a mano en el SQL Editor de Supabase. Por eso no se puede probar el Control de Acceso (aprobación, vencimiento, suspensión, reseteo de dispositivo). Además, `AuthGate` no deja entrar a un admin en estado `pending` y nada bloquea a una cuenta `paid` vencida.

**Quién lo tiene.** El Administrador (dueño de Camelot) y el DJ que espera acceso.

**Objetivo.** El Admin gestiona cuentas desde la app, sin tocar el SQL Editor, y cada tipo de cuenta recibe exactamente sus reglas de acceso.

**Sin PRD padre.** Los documentos de `docs/` (RF-03, RF-05, RF-09, RF-15, RN-03, RN-06) son la referencia. Este epic adelanta del Ola 4 solo el Panel Admin mínimo. No se modifican los documentos de `docs/`.

**Criterio de éxito (resultado clave único).** Un tester ejecuta el guion de la sección [Instrumentation](#instrumentation) completo, sin SQL Editor, y los 10 pasos pasan.

**Nombres compartidos.**

| Nombre | Significado |
|---|---|
| Admin maestro | Cuenta con `role === 'admin'` |
| Cuenta Free | `access_status === 'free'`; nunca vence |
| Cuenta Pago | `access_status === 'paid'`; tiene vencimiento |
| Vencida | Cuenta `paid` con `membership_expires_at <= ahora` |
| Acreditación | Acción «Acreditar +30 días» |
| Última acreditación | Fecha y hora de la última acreditación |

**Fuera de alcance.**

- Editar `admin_whatsapp` desde la interfaz (se hace en Supabase).
- Tabla, historial o módulo de pagos y montos.
- Semáforo de vencimientos.
- Resto de la Ola 4: Módulo de 8 progresiones, Perfil DJ, despliegue en Cloudflare.
- Google OAuth.
- Framework de pruebas automatizadas.
- Router.
- Cron jobs.

## Invariants

- **INV-1 — Sin datos privados en el código:** El código de `src/` no deberá contener correos ni teléfonos del Administrador.
- **INV-2 — Autoridad del servidor:** La base de datos deberá rechazar cualquier cambio de rol, estado, vencimiento o última acreditación hecho por una cuenta que no sea admin.
- **INV-3 — Integridad al cambiar de dispositivo:** El reseteo y la nueva vinculación de dispositivo no deberán cambiar días vigentes, estado, última acreditación ni rol.
- **INV-4 — Free no vence:** Una cuenta Free no deberá tener fecha de vencimiento.
- **INV-5 — Sin registro de pagos:** El sistema no deberá guardar historial, montos ni tablas de pagos.

## Journeys and flows

### UJ-1 — El Admin aprueba a una DJ nueva y le acredita su primer mes

Protagonista: Laura (DJ nueva) y el Admin.

1. Laura se registra y ve «Pendiente de activación» (REQ-08).
2. El Admin abre la pestaña «Admin», filtra «Pendientes» y busca el correo de Laura (REQ-17, REQ-19, REQ-20).
3. Pulsa «Acreditar +30 días». La confirmación muestra «Vence el 04/01/2027 10:30». El Admin confirma (REQ-28, REQ-30).
4. La fila de Laura pasa a «Pago», con «30 días restantes» y la fecha de la última acreditación (REQ-22, REQ-23).
5. Laura pulsa «Revisar estado» y entra a la app; su dispositivo queda vinculado (REQ-09).

Resolución: Laura entra sin que nadie use el SQL Editor.

### UJ-2 — El Admin renueva antes de que venza

1. A Carlos le quedan 18 días. El Admin pulsa «Acreditar +30 días».
2. La confirmación muestra el vencimiento actual más 30 días exactos, no hoy más 30 (REQ-27, REQ-30).
3. Tras guardar, la fila dice «48 días restantes» y actualiza la última acreditación (REQ-22, REQ-29).

### UJ-3 — Una cuenta vence y vuelve a entrar

1. A Marta se le cumple el vencimiento. En menos de un minuto ve «Suscripción vencida» (REQ-11, REQ-14).
2. Pulsa el botón y se abre WhatsApp con el número del Admin (REQ-12).
3. El Admin acredita +30 días. El nuevo vencimiento cuenta desde ese momento (REQ-28).
4. Marta pulsa «Reintentar» y entra (REQ-09).

### UJ-4 — El Admin autoriza el cambio de equipo de un DJ

1. Un DJ cambió de laptop y ve el bloqueo por dispositivo distinto.
2. El Admin pulsa «Resetear dispositivo» en su fila (REQ-32).
3. El DJ inicia sesión en la laptop nueva; ese equipo queda vinculado (REQ-32, REQ-33).
4. Sus días restantes, estado y última acreditación no cambian (REQ-33).

### UJ-5 — El Admin suspende y reactiva

1. El Admin pulsa «Suspender» en una cuenta. El DJ ve la pantalla de suspensión con el botón de WhatsApp (REQ-13).
2. Para reactivar, el Admin usa «Acreditar +30 días» o «Asignar Free» (REQ-26, REQ-28).

### Diferencias por tipo de cuenta

| Regla | Admin maestro | Free | Pago (`paid`) | Pendiente | Suspendida |
|---|---|---|---|---|---|
| Entra a la app | Siempre | Sí | Sí, hasta vencer | No | No |
| Límite de 1 dispositivo | No | Sí | Sí | n/a | n/a |
| Pase offline 8 h y reloj anti-retroceso | No | Sí | Sí | n/a | n/a |
| Vencimiento y contador | No | No | Sí | n/a | n/a |
| `RenewalBanner` | No | No | Sí, con ≤5 días | n/a | n/a |
| Ve la pestaña «Admin» | Sí | No | No | No | No |
| Botones de acción sobre su fila | Ninguno (solo lectura) | Todos los que aplican | Todos | Todos | Todos |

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

## Rules, edge cases and failure modes

| Caso | Qué hace el producto |
|---|---|
| Admin con `access_status = 'pending'` | Entra igual (REQ-01). Su estado no se usa para nada |
| Admin sin conexión | Entra sin pase ni límite (REQ-03). Hoy el pase offline exige `free` o `paid`; hay que cubrirlo |
| Acreditar a cuenta `paid` con 18 días | Nuevo vencimiento = vencimiento actual + 30 días (REQ-27) |
| Acreditar a cuenta vencida | Cuenta desde ahora; no hay días atrasados que descontar (REQ-28) |
| Acreditar a cuenta `suspended` | Pasa a `paid` desde ahora; los días que tenía antes de suspender se descartan (REQ-28) |
| Asignar Free a una cuenta `paid` | Vencimiento queda `null`; la última acreditación no se muestra (REQ-24) |
| Resetear dispositivo con DJ en sesión | Sigue dentro hasta la próxima validación; en otro equipo se vincula el nuevo (REQ-33) |
| Resetear cuenta sin dispositivo | Sin efecto visible; no es error |
| Pase offline de `paid` que pasa del vencimiento | Se bloquea en el vencimiento (REQ-15) |
| Reloj del equipo retrocedido | Bloqueo por reloj anti-retroceso, solo Free y Pago (REQ-07) |
| Usuario no admin intenta cambiar su estado o vencimiento | El servidor lo rechaza (INV-2) |
| Cuenta nueva con dispositivo en `pending` o `suspended` | No se vincula dispositivo; el servidor ya lo rechaza |
| Pérdida de red al guardar una acción | Error visible, fila sin cambios (REQ-35) |

```mermaid
stateDiagram-v2
    [*] --> pending: registro
    pending --> free: Asignar Free
    pending --> paid: Acreditar +30
    free --> paid: Acreditar +30
    paid --> paid: Acreditar +30 (suma sobre vigentes)
    paid --> vencida: llega el vencimiento
    vencida --> paid: Acreditar +30 (desde ahora)
    paid --> free: Asignar Free
    paid --> suspended: Suspender
    free --> suspended: Suspender
    suspended --> paid: Acreditar +30
    suspended --> free: Asignar Free
    vencida --> free: Asignar Free
```

`vencida` es un estado calculado: no se guarda; sale de `paid` más la fecha.

## Instrumentation

No hay telemetría ni métricas de producción en este MVP. La medición es un guion de aceptación manual que ejecuta una persona con un admin, una cuenta de pruebas y dos navegadores o equipos.

| # | Paso | Pasa si |
|---|---|---|
| 1 | Entrar como Admin maestro (cualquier `access_status`, otro equipo, modo avión más de 8 h simulado) | Entra siempre; sin banner ni bloqueo (REQ-01 a REQ-04) |
| 2 | Aprobar la cuenta `pending` con «Asignar Free» | Entra sin contador ni banner (REQ-05, REQ-06, REQ-26) |
| 3 | Acreditar +30 a una cuenta nueva | Vence en ahora + 30 días; se ve la última acreditación (REQ-28, REQ-29) |
| 4 | Acreditar de nuevo con días vigentes | Suma 30 días al vencimiento actual (REQ-27) |
| 5 | Forzar vencimiento de la cuenta de pruebas (ver checklist, paso 7) | Se bloquea con «Suscripción vencida» y botón de WhatsApp (REQ-11, REQ-12) |
| 6 | Acreditar a la cuenta vencida | Vuelve a entrar; el vencimiento cuenta desde ese momento (REQ-28) |
| 7 | Suspender | Pantalla de suspensión con botón de WhatsApp (REQ-13, REQ-31) |
| 8 | Reactivar con «Acreditar +30 días» o «Asignar Free» | Vuelve a entrar (REQ-26, REQ-28) |
| 9 | Resetear dispositivo y entrar desde otro equipo | Entra; días, estado y última acreditación iguales (REQ-32, REQ-33) |
| 10 | Intentar actuar sobre la fila del Admin | No hay botones (REQ-25) |

## Seams

| Otro lado | Qué necesita este epic | Dueño | Si no está disponible |
|---|---|---|---|
| Supabase (tabla `profiles`, RLS, trigger `protect_profile_columns`) | Admin lee y actualiza todas las filas; usuarios no admin no tocan estado ni fechas | Admin del proyecto | Acción falla con error visible (REQ-35) |
| Supabase (`app_settings.admin_whatsapp`) | Número real para el botón de WhatsApp | Admin del proyecto | Se usa el valor por defecto de `offlineGuard`; ver checklist |
| WhatsApp (`wa.me`) | Abrir chat con el número del Admin | Externo | El botón no abre; no hay otra vía en este MVP |
| `offlineGuard`, `useAuth`, `authService`, `RenewalBanner`, `AuthGate` | Exentar al admin, no mostrar contador a Free, bloquear vencidas y suspendidas | Este epic | n/a |

## Product specifics

### Datos: migración mínima 002 (evaluación)

Hallazgo: la última acreditación no existe en `001_esquema_y_rls.sql`. `profiles` hoy tiene `payment_activated_at`, `membership_expires_at` y `created_at`, y no hay columna `updated_at`.

| Opción | Decisión |
|---|---|
| Agregar `last_renewed_at TIMESTAMPTZ NULL` en `profiles` | **Aprobado.** Única columna nueva. Es la forma más simple de cumplir REQ-23 y REQ-29 sin tabla nueva (INV-5) y sin mezclar con otra fecha |
| Reutilizar `payment_activated_at` | **Descartado.** Ya existe, pero nombra la primera activación; reutilizarlo mezcla dos significados en una columna |
| Agregar `device_bound_at` en `profiles` | **Descartado por decisión del Admin.** El reseteo limpia `device_id` y `device_label`; la fecha de vinculación no es necesaria |
| Nuevas tablas | **Descartado** |

Reglas que `002` deberá respetar (comportamiento, sin SQL aquí):

- El trigger `protect_profile_columns` ya bloquea a un usuario no admin si cambia `role`, `access_status`, `membership_expires_at` u otras columnas. Deberá incluir `last_renewed_at` en esa lista de columnas protegidas. Si no, una cuenta podría falsear su última acreditación.
- La migración no cambia las reglas actuales de `device_id` y `device_label` para usuarios no admin.
- La acreditación y el vencimiento deberán calcularse con la hora del servidor (REQ-16); el diseño técnico decide cómo.
- El Admin y la sesión sin usuario (SQL Editor) ya están exentos del trigger.
- La migración es aditiva: no borra ni cambia columnas existentes.
- La política «Admin tiene control total sobre profiles» ya permite leer y actualizar todas las filas; no requiere cambios.

La migración se escribe en `supabase/migrations/002_*.sql` y la ejecuta el usuario en Supabase. Este PRD no la aplica.

### Checklist manual en Supabase (antes de probar)

Sin hardcodear datos en `src/` (INV-1). Todo se hace en el panel de Supabase.

1. [ ] Confirmar que existen `public.profiles` y `public.app_settings` (ya verificado) y que `001` está aplicada.
2. [ ] Ejecutar la migración `002` cuando exista y confirmar que `profiles` muestra las la columna `last_renewed_at`.
3. [ ] Crear la cuenta maestra: registrarse en la app con el correo del Admin (queda `pending`).
4. [ ] En `profiles`, poner `role = 'admin'` en esa fila.
5. [ ] En `app_settings`, poner `admin_whatsapp` con el número real, con prefijo de país y sin espacios.
6. [ ] Confirmar que la cuenta de pruebas `pending` sigue existiendo y que es distinta de la del Admin.
7. [ ] Para el paso 5 del guion: tras acreditar a la cuenta de pruebas, poner su `membership_expires_at` en una hora ya pasada desde el SQL Editor, solo para esta prueba.
8. [ ] Entrar como Admin y ver la pestaña «Admin» con la lista.
9. [ ] Confirmar que ningún correo ni teléfono quedó en `src/` (búsqueda de texto).

## Changes to the parent

Ninguno. No hay PRD padre, y no se modifican `docs/` ni `CLAUDE.md`.

Desalineaciones conocidas respecto de `docs/` que este epic no corrige: el checklist de Ola 3 sigue en `[ ]` aunque el código existe, y las reglas de Free y Admin de este epic son más precisas que RF-05 y RF-09. Se anotan para una actualización futura de `docs/` hecha por la persona dueña del proyecto.

## Chunky story slice map

| Historia | Resultado | Viajes |
|---|---|---|
| **S1 — Acceso según tipo de cuenta** | Admin, Free, Pago vigente, vencida y suspendida entran o se bloquean según sus reglas, incluida la migración `002` (solo `last_renewed_at`), la hora del servidor y el pase offline | UJ-3 (bloqueo y entrada), UJ-5 (pantalla de suspensión) |
| **S2 — Vista Admin y lista filtrable** | El Admin ve la pestaña «Admin» y una lista de cuentas con filtros, búsqueda, días restantes y última acreditación, solo lectura | UJ-1 pasos 2 y 4 |
| **S3 — Aprobar, acreditar y suspender** | El Admin asigna Free, acredita +30 días con confirmación y suspende | UJ-1, UJ-2, UJ-3 paso 3, UJ-5 |
| **S4 — Resetear dispositivo sin perder datos** | El Admin autoriza un cambio de equipo y el DJ entra sin perder días ni estado | UJ-4 |

**Orden sugerido:** S1 primero (migración y reglas), luego S2, S3 y S4.

### Matriz de cobertura de REQ

| Elemento | Historia |
|---|---|
| REQ-01, REQ-02, REQ-03, REQ-04 | S1 |
| REQ-05, REQ-06, REQ-07, REQ-08 | S1 |
| REQ-09, REQ-10, REQ-11, REQ-12, REQ-13 | S1 |
| REQ-14, REQ-15, REQ-16, REQ-36 | S1 |
| REQ-17, REQ-18, REQ-19, REQ-20 | S2 |
| REQ-21, REQ-22, REQ-23, REQ-24, REQ-25 | S2 |
| REQ-26, REQ-27, REQ-28, REQ-29, REQ-30, REQ-31 | S3 |
| REQ-34, REQ-35 | S3 |
| REQ-32, REQ-33 | S4 |
| INV-1, INV-5 | S1 y S3 |
| INV-2 | S1 |
| INV-3 | S4 |
| INV-4 | S3 (REQ-26) |

No hay elementos sin dueño.

## Open questions

Sin preguntas abiertas que bloqueen. Decisiones cerradas el 2026-12-05:

- **OQ-1 — Reloj:** se usa la hora del servidor en línea (REQ-16) y el reloj protegido de `offlineGuard` sin conexión (REQ-15). Cerrada.
- **OQ-2 — `device_label`:** el reseteo limpia `device_id` y `device_label` (REQ-32). `device_bound_at` no se crea. Cerrada.
- **OQ-3 — Última acreditación:** se conserva en la base de datos al asignar Free o suspender, y no se muestra para Free ni Admin (REQ-23, REQ-24). Cerrada.
- **OQ-4 — Días restantes:** «N días» redondea hacia arriba en bloques de 24 h, igual que `diasRestantes` en `renewal.ts`. «Vence hoy» aplica cuando faltan menos de 24 h. «Vencido hace N días» cuenta días completos desde el vencimiento. Cerrada por consistencia con el banner; revisable en S2.
- **OQ-5 — Bloqueo offline al vencer:** aprobado (REQ-15). Cerrada.
- **OQ-6 — Admin offline:** aprobado; exige ajustar `offlineGuard` y `useAuth` (REQ-03, REQ-36). Cerrada.
