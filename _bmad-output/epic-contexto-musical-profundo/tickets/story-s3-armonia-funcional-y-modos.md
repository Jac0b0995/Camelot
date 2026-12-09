---
id: 3
type: story
title: "S3 — Armonía funcional, cadencias y modos (Ola 3)"
parent: epic-contexto-musical-profundo
covers: [REQ-10, REQ-11, REQ-12, REQ-13, REQ-14]
invariants: [INV-1]
context: [src/data/theory/scales.ts, src/data/moves.ts]
after: [1]
refined: true
hitl: true
risk: low
---

# S3 — Armonía funcional, cadencias y modos (Ola 3)

## Description

Acordes diatónicos y función T/S/D, menor natural/armónica/melódica, 4 cadencias, intercambio modal y modos calculados con nota característica.

## Requirements

- **REQ-10 — Función:** La app deberá derivar 7 acordes diatónicos y función T/S/D.
- **REQ-11 — Menores:** La app deberá mostrar menor natural, armónica y melódica.
- **REQ-12 — Cadencias:** La app deberá modelar las 4 cadencias.
- **REQ-13 — Intercambio modal:** La app deberá explicar el intercambio modal ligado al movimiento paralela.
- **REQ-14 — Modos:** La app deberá calcular Dórico, Mixolidio, Lidio y Frigio con nota característica.

## Invariants & Boundaries

- Binding invariants: INV-1 y la Definition of Done de `CLAUDE.md` (`npm run verify` en verde).
- Must not change: `src/features/auth/*`, `offlineGuard`, `pwaService`, `UpdateBanner`, `vite.config.ts`, `package.json` (dependencias).
- Out: UI; mostrar modos en Cabina.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-10 | Given el código de la ola, When se ejecutan los tests/guion, Then | Función cumple su requisito | Vitest / revisión manual |
| REQ-11 | Given el código de la ola, When se ejecutan los tests/guion, Then | Menores cumple su requisito | Vitest / revisión manual |
| REQ-12 | Given el código de la ola, When se ejecutan los tests/guion, Then | Cadencias cumple su requisito | Vitest / revisión manual |
| REQ-13 | Given el código de la ola, When se ejecutan los tests/guion, Then | Intercambio modal cumple su requisito | Vitest / revisión manual |
| REQ-14 | Given el código de la ola, When se ejecutan los tests/guion, Then | Modos cumple su requisito | Vitest / revisión manual |

Verify: PowerShell `npm run verify` (líneas separadas o con `;`, nunca `&&`). Tests: Do mayor → C Dm Em F G Am Bdim; La menor armónica → V mayor; cadencias con sus grados; modos con nota característica; npm run verify en verde.

## References

- parent — `_bmad-output/epic-contexto-musical-profundo/epic-contexto-musical-profundo.md`
- prd — `_bmad-output/epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo.md`
- arch — `_bmad-output/epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo.md`
- referencia — `docs/referencia-musical-camelot-berklee-mik.md`
