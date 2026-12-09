---
id: 4
type: story
title: "S4 — Guía táctica de cabina y física del audio (Ola 4)"
parent: epic-contexto-musical-profundo
covers: [REQ-15, REQ-16, REQ-17, REQ-18, REQ-19, REQ-20]
invariants: [INV-1]
context: [docs/referencia-musical-camelot-berklee-mik.md]
after: [1]
refined: true
hitl: true
risk: low
---

# S4 — Guía táctica de cabina y física del audio (Ola 4)

## Description

src/data/cabina.ts con Key Lock, phrasing, reglas del Break, rescate en 3 s, estancamiento y mezcla de tonalidades lejanas, más helpers numéricos.

## Requirements

- **REQ-15 — Key Lock:** Key Lock/Master Tempo con helpers de % tempo.
- **REQ-16 — Phrasing:** Phrasing 8/16/32 con duración según BPM.
- **REQ-17 — Break:** Las 3 reglas del Break (pendiente de definir por el dueño).
- **REQ-18 — Rescate:** Protocolo de 3 segundos: el bajo manda; recalcular desde el track activo.
- **REQ-19 — Estancamiento:** Señales de estancamiento a los 20–30 min.
- **REQ-20 — Lejanas:** Mezcla de tonalidades lejanas con EQ, stems y cortes de frase.

## Invariants & Boundaries

- Binding invariants: INV-1 y la Definition of Done de `CLAUDE.md` (`npm run verify` en verde).
- Must not change: `src/features/auth/*`, `offlineGuard`, `pwaService`, `UpdateBanner`, `vite.config.ts`, `package.json` (dependencias).
- Out: UI; audio real.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-15 | Given el código de la ola, When se ejecutan los tests/guion, Then | Key Lock cumple su requisito | Vitest / revisión manual |
| REQ-16 | Given el código de la ola, When se ejecutan los tests/guion, Then | Phrasing cumple su requisito | Vitest / revisión manual |
| REQ-17 | Given el código de la ola, When se ejecutan los tests/guion, Then | Break cumple su requisito | Vitest / revisión manual |
| REQ-18 | Given el código de la ola, When se ejecutan los tests/guion, Then | Rescate cumple su requisito | Vitest / revisión manual |
| REQ-19 | Given el código de la ola, When se ejecutan los tests/guion, Then | Estancamiento cumple su requisito | Vitest / revisión manual |
| REQ-20 | Given el código de la ola, When se ejecutan los tests/guion, Then | Lejanas cumple su requisito | Vitest / revisión manual |

Verify: PowerShell `npm run verify` (líneas separadas o con `;`, nunca `&&`). Tests: 1 semitono = 5,95 %; +7 en rueda = 1 semitono; 16 compases a 128 BPM = 30 s; npm run verify en verde.

## References

- parent — `_bmad-output/epic-contexto-musical-profundo/epic-contexto-musical-profundo.md`
- prd — `_bmad-output/epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo.md`
- arch — `_bmad-output/epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo.md`
- referencia — `docs/referencia-musical-camelot-berklee-mik.md`
