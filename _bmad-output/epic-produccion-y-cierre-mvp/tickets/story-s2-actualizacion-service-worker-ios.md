---
id: 2
type: story
title: "S2 — Actualización del Service Worker en iOS"
parent: epic-produccion-y-cierre-mvp
covers: [REQ-07, REQ-08, REQ-09, REQ-10]
invariants: [INV-3]
context: [src/services/pwaService.ts, src/main.tsx, src/App.tsx, src/services/offlineGuard.ts]
after: [1]
refined: true
hitl: false
risk: medium
---

# S2 — Actualización del Service Worker en iOS

**Riesgo:** Medio · **Estrategia:** Plan B (build directo con review rápido).

## Description

La PWA instalada en iOS comprueba si hay versión nueva cada 60 minutos y al volver a primer plano, y avisa al usuario con una recarga controlada.

## Requirements

- **REQ-07 — Chequeo periódico:** Mientras la app está abierta, `pwaService.ts` deberá ejecutar `registration.update()` cada 60 minutos.
- **REQ-08 — Chequeo al volver:** Cuando la app vuelve a primer plano (`visibilitychange`), deberá ejecutar `registration.update()`.
- **REQ-09 — Aviso no intrusivo:** Cuando hay una versión nueva lista, la app deberá mostrar «Nueva versión disponible» sin bloquear el contenido.
- **REQ-10 — Recarga segura:** Cuando el usuario acepta, la app deberá recargar conservando la sesión de Supabase y el pase offline.

## Invariants & Boundaries

- Binding invariant: `INV-3` (sesión y pase offline intactos).
- Must not change: reglas de `offlineGuard` (8 h, anti-retroceso).
- Out: actualización forzada sin consentimiento; notificaciones push.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-07 | Given la app abierta 60 min, When pasa el intervalo, Then | Se llama `registration.update()` | Consola / DevTools |
| REQ-08 | Given la app en segundo plano, When vuelve a primer plano, Then | Se llama `registration.update()` | iPhone con PWA instalada |
| REQ-09 | Given una versión nueva publicada, When la app la detecta, Then | Aparece «Nueva versión disponible» sin tapar el contenido | iPhone y PC |
| REQ-10, INV-3 | Given sesión y pase offline vigentes, When el usuario acepta recargar, Then | Misma sesión y pase intacto | iPhone, modo avión tras recargar |
| REQ-07 | Given sin conexión, When se intenta actualizar, Then | Sin error visible; reintenta luego | Modo avión |

Verify: publicar un cambio visible, abrir la PWA instalada en iOS, ver el aviso, recargar y comprobar sesión y acceso offline.

## References

- parent — `_bmad-output/epic-produccion-y-cierre-mvp/epic-produccion-y-cierre-mvp.md`
- prd — `_bmad-output/epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp.md`, REQ-07 a REQ-10, UJ-2
- deferred — `_bmad-output/deferred-work.md`, «Chequeo periódico del Service Worker (iOS)»

## Notes

- Assumption: se reutiliza el callback `onNeedRefresh` de `virtual:pwa-register`; la forma exacta la decide Winston.
- Assumption: PowerShell 5 para comandos locales, sin `&&`.
