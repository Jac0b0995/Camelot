---
id: 5
type: story
title: "S5 — Perfil DJ y WhatsApp editable"
parent: epic-produccion-y-cierre-mvp
covers: [REQ-19, REQ-20, REQ-21, REQ-22, REQ-23, REQ-24]
invariants: [INV-1, INV-2]
context: [src/App.tsx, src/features/admin/AdminPanel.tsx, src/services/authService.ts, src/services/offlineGuard.ts, src/types/index.ts, supabase/migrations/001_esquema_y_rls.sql]
after: [1]
refined: true
hitl: true
risk: medium
---

# S5 — Perfil DJ y WhatsApp editable

**Riesgo:** Medio · **Estrategia:** Plan B.

## Description

El DJ ve su plan, vencimiento (solo Pago), dispositivo, botón de WhatsApp y cerrar sesión; el Admin edita `admin_whatsapp` desde el panel con protección en servidor.

## Requirements

- **REQ-19 — Vista Perfil:** La app deberá ofrecer una vista Perfil DJ accesible desde la navegación.
- **REQ-20 — Datos del perfil:** El Perfil deberá mostrar tipo de plan y estado del dispositivo vinculado.
- **REQ-21 — Vencimiento solo Pago:** El Perfil deberá mostrar la fecha de vencimiento únicamente en cuentas Pago.
- **REQ-22 — Contacto y salida:** El Perfil deberá incluir un botón de WhatsApp con `admin_whatsapp` y un botón de Cerrar sesión.
- **REQ-23 — Editar WhatsApp:** Mientras `role` sea `admin`, `AdminPanel.tsx` deberá permitir editar `app_settings.admin_whatsapp` con validación de formato.
- **REQ-24 — Protección en servidor:** SI una cuenta no admin intenta cambiar `app_settings`, ENTONCES la base de datos deberá rechazarlo (RLS) y `src/` no deberá contener números hardcodeados.

## Invariants & Boundaries

- Binding invariants: `INV-1` (cero números en `src/`), `INV-2` (RLS).
- Must not change: la política «Solo Admin edita configuracion» de `001` salvo que Winston justifique una migración `003`.
- Out: edición del perfil por el DJ, cambio de correo/contraseña, historial de pagos.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-19, REQ-20 | Given un DJ Free, When abre Perfil, Then | Ve plan Free y estado del dispositivo | PC y celular |
| REQ-21 | Given un DJ Pago, When abre Perfil, Then | Ve fecha de vencimiento; en Free no aparece | PC y celular |
| REQ-22 | Given el Perfil, When pulsa WhatsApp y Cerrar sesión, Then | Abre el chat con el número vigente y la sesión se cierra | PC y celular |
| REQ-23 | Given el Admin, When guarda un número válido, Then | El botón de contacto usa el número nuevo | PC y celular |
| REQ-23 | Given el Admin, When guarda un número inválido, Then | Error visible; no se guarda | PC |
| REQ-24, INV-2 | Given una cuenta no admin, When intenta actualizar `app_settings` desde la consola, Then | El servidor rechaza | Consola del navegador |
| INV-1 | Given `src/`, When se busca un teléfono o correo del Admin, Then | Sin resultados | Búsqueda de texto |

Verify: como Admin editar el número; como DJ comprobar que el botón lo usa; intentar la edición desde una cuenta no admin y ver el rechazo.

## References

- parent — `_bmad-output/epic-produccion-y-cierre-mvp/epic-produccion-y-cierre-mvp.md`
- prd — `_bmad-output/epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp.md`, REQ-19 a REQ-24, UJ-5
- schema — `supabase/migrations/001_esquema_y_rls.sql`, políticas de `app_settings`

## Notes

- Assumption: `001` ya restringe UPDATE de `app_settings` a admin; falta probarlo (S1 lo cubre en el script RLS). Si Winston requiere `003`, la persona dueña la ejecuta (HITL).
- Open question (Winston): formato de validación (E.164 sin espacios, como en el checklist del Epic 1).
