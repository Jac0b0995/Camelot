---
id: 5
type: story
title: "S5 — UI móvil: Cabina, Teoría, 5 pestañas y Progresiones (Ola 5)"
parent: epic-contexto-musical-profundo
covers: [REQ-21, REQ-22, REQ-23, REQ-24, REQ-25]
invariants: [INV-3]
context: [src/App.tsx, src/components/card/ActiveKeyCard.tsx, src/features/progressions/ProgressionsView.tsx, src/components/wheel/Wheel.tsx, src/index.css]
after: [2, 3, 4]
refined: true
hitl: true
risk: medium
---

# S5 — UI móvil: Cabina, Teoría, 5 pestañas y Progresiones (Ola 5)

## Description

Chips de 10 movimientos por riesgo en ActiveKeyCard, pestaña Teoría con acordeones, navegación de 5 pestañas a 375 px (targets ≥ 44 px) y función T/S/D en Progresiones.

## Requirements

- **REQ-21 — Cabina:** La tarjeta activa deberá mostrar 10 movimientos por riesgo con detalle inline.
- **REQ-22 — Teoría:** Una pestaña Teoría deberá mostrar acordeones, uno abierto a la vez.
- **REQ-23 — 5 pestañas:** La navegación deberá soportar 5 pestañas a 375 px con targets ≥ 44 px.
- **REQ-24 — Progresiones:** Mostrar función T/S/D por paso, conservar energy y el contexto de la progresión.
- **REQ-25 — INV-3:** UpdateBanner sobre AuthGate; lógica de vista en módulos puros.

## Invariants & Boundaries

- Binding invariants: INV-3 y la Definition of Done de `CLAUDE.md` (`npm run verify` en verde).
- Must not change: `src/features/auth/*`, `offlineGuard`, `pwaService`, `UpdateBanner`, `vite.config.ts`, `package.json` (dependencias).
- Out: auth/, offlineGuard, pwaService, vite.config.ts; nuevas dependencias.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-21 | Given el código de la ola, When se ejecutan los tests/guion, Then | Cabina cumple su requisito | Vitest / revisión manual |
| REQ-22 | Given el código de la ola, When se ejecutan los tests/guion, Then | Teoría cumple su requisito | Vitest / revisión manual |
| REQ-23 | Given el código de la ola, When se ejecutan los tests/guion, Then | 5 pestañas cumple su requisito | Vitest / revisión manual |
| REQ-24 | Given el código de la ola, When se ejecutan los tests/guion, Then | Progresiones cumple su requisito | Vitest / revisión manual |
| REQ-25 | Given el código de la ola, When se ejecutan los tests/guion, Then | INV-3 cumple su requisito | Vitest / revisión manual |

Verify: PowerShell `npm run verify` (líneas separadas o con `;`, nunca `&&`). A 375 px y en modo avión: Cabina y Teoría cargan, 5 pestañas sin recorte, targets ≥ 44 px; UpdateBanner sigue sobre AuthGate; npm run verify en verde.

## References

- parent — `_bmad-output/epic-contexto-musical-profundo/epic-contexto-musical-profundo.md`
- prd — `_bmad-output/epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo.md`
- arch — `_bmad-output/epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo.md`
- referencia — `docs/referencia-musical-camelot-berklee-mik.md`
