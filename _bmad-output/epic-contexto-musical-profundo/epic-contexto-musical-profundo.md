---
type: epic
title: "Camelot enseña contexto musical profundo, armonía funcional y guía de cabina, 100 % offline"
covers: []
okrs: []
invariants: [INV-1, INV-3, INV-6, INV-7]
sources:
  - _bmad-output/epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo.md
  - CLAUDE.md
  - docs/referencia-musical-camelot-berklee-mik.md
  - _bmad-output/deferred-work.md
companions:
  - _bmad-output/epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo.md
  - _bmad-output/epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo.md
after: []
refined: true
risk: medium
status: in-progress
---

# Camelot enseña contexto musical profundo, armonía funcional y guía de cabina, 100 % offline

## Description

Hoy la app muestra 4 movimientos por tonalidad y 8 progresiones con energía manual. Esta épica añade una base de conocimiento verificada (Berklee Harmony 1–4 / 201–301 + Mixed In Key + técnica de cabina): matriz de 10 movimientos con notas compartidas calculadas, armonía funcional, modos, y una guía de cabina. Todo estático, calculado por TypeScript puro y disponible sin conexión.

## Outcome

El DJ ve en cabina, de un vistazo, los 10 movimientos desde la tonalidad activa agrupados por riesgo; en estudio consulta la teoría completa (matriz, armonía, cadencias, modos, física del audio); las progresiones muestran la función T/S/D de cada paso; y nada de esto exige red ni toca sesión o pase offline.

## OKRs

Sin OKRs. Criterio: guion manual del PRD y `npm run verify` en verde.

## Invariants

- **INV-1 — Sin datos privados en `src/`:** el contenido pedagógico no deberá incluir teléfonos ni correos reales.
- **INV-3 — Sesión y pase offline intactos:** actualizar el SW por esta épica no deberá cerrar sesión ni borrar el pase offline.
- **INV-6 — Sin secretos:** prohibido imprimir/loguear/exponer secretos; jamás `sb_secret_` ni `service_role` en el cliente.
- **INV-7 — Gate de despliegue:** sin CI verde no hay deploy.

## Definition of Done (de `CLAUDE.md`, aplica a cada story)

1. `npm run verify` (typecheck, lint, test, build, check:invariants) en verde antes de pedir guardar en GitHub.
2. Invariantes INV-1, INV-3, INV-6, INV-7 respetadas.
3. Todo cambio en `AuthGate`, `useAuth`, `gateDecision`, `authTransitions`, `offlineGuard` o `pwaService` exige su test de transición (esta épica **no debería tocarlos**).
4. `<UpdateBanner />` sigue montado por encima de `<AuthGate>` en `src/App.tsx`; `vite.config.ts` conserva `NetworkOnly` para `.supabase.co`.
5. Cambios en `deploy.yml`, `scripts/check-env.mjs` o secretos exigen smoke test post-deploy y login manual en ventana privada (esta épica **no debería tocarlos**).
6. Sin `wrangler.*`; sin dependencias nuevas en `package.json` sin aprobación; PowerShell 5 sin `&&`.
7. Cada incidente nuevo se convierte en regla en `scripts/check-invariants.mjs` o en la DoD.

## Requirements

Los REQ se definen en el PRD (numeración desde REQ-01).

## Story Coverage Matrix

| Story | Ola | Rebanada | Requirements | Binding Invariants | Riesgo |
| --- | --- | --- | --- | --- | --- |
| **S1** | 1 | Motor de teoría puro | REQ-01 a REQ-05 | INV-1, INV-3 | Bajo |
| **S2** | 2 | Matriz de 10 movimientos | REQ-06 a REQ-09 | INV-1, INV-3 | Bajo |
| **S3** | 3 | Armonía funcional y modos | REQ-10 a REQ-14 | INV-1 | Bajo |
| **S4** | 4 | Guía de cabina (datos + helpers) | REQ-15 a REQ-20 | INV-1 | Bajo |
| **S5** | 5 | UI móvil: Cabina, Teoría, 5 pestañas, Progresiones | REQ-21 a REQ-25 | INV-3 | Medio |
| **S6** | 6 | Reglas de invariantes y cierre | REQ-26 a REQ-28 | INV-3, INV-6, INV-7 | Bajo |

Orden: S1 → S2 → S3 → S4 → S5 → S6. Cada story es una ola y termina con `npm run verify` verde y pausa para revisión antes de guardar en GitHub.

## Done when

- Los recuentos de notas compartidas de los 10 movimientos coinciden con la tabla verificada en las 24 tonalidades (tests).
- La vista Cabina y la pestaña Teoría funcionan en modo avión a 375 px, con 5 pestañas y targets ≥ 44 px.
- `npm run verify` en verde; `UpdateBanner` sigue sobre `AuthGate`.

## Boundaries

- Non-goal: Google OAuth, staging, monitoreo de errores, RPC/auditoría admin (siguen en `deferred-work.md`).
- Non-goal: audio, análisis de BPM/tonalidad desde archivos, nuevas dependencias, router.
- Must not change: `src/features/auth/*`, `offlineGuard`, `pwaService`, `UpdateBanner`, `vite.config.ts`, `supabase/`, `.github/workflows/`, `KeyData`/`PathType`/`buildPaths`.
- Constraint: PowerShell 5 sin `&&`.

## References

- prd — `_bmad-output/epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo.md`
- arch — `_bmad-output/epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo.md`
- referencia musical — `docs/referencia-musical-camelot-berklee-mik.md`
- epic anterior — `_bmad-output/epic-produccion-y-cierre-mvp/`

## Notes

- Decision (2026-12-08): matriz de 10 movimientos definida por (Δnúmero, cambio de letra); paralela = +3 si A→B, −3 si B→A con cambio de letra (4/7); −3 misma letra = tercera menor ascendente (4/7).
- Decision (2026-12-08): enarmonía principal = Mixed In Key; secundaria = enarmónica.
- Decision (2026-12-08): modos (Dórico, Mixolidio, Lidio, Frigio) calculados, solo en Teoría.
- Decision (2026-12-08): `energy` curado se mantiene; se muestra además la función T/S/D calculada.
- Decision (2026-12-08): Ola 5 prevé 5 pestañas a 375 px (con Admin).
