---
id: 2
type: story
title: "S2 — Matriz de 10 movimientos (Ola 2)"
parent: epic-contexto-musical-profundo
covers: [REQ-06, REQ-07, REQ-08, REQ-09]
invariants: [INV-1, INV-3]
context: [src/data/theory/keyMath.ts, src/data/keys24.ts, docs/referencia-musical-camelot-berklee-mik.md]
after: [1]
refined: true
hitl: true
risk: low
---

# S2 — Matriz de 10 movimientos (Ola 2)

## Description

src/data/moves.ts con los 10 movimientos definidos por (Δnúmero, cambio de letra), destino/notas/intervalo derivados y texto de emoción y técnica de EQ.

## Requirements

- **REQ-06 — 10 movimientos:** La app deberá definir los 10 movimientos de la tabla verificada.
- **REQ-07 — Derivados:** Destino, notas compartidas e intervalo deberán derivarse por algoritmo.
- **REQ-08 — Texto:** Cada movimiento deberá tener efecto emocional y técnica de mezcla/EQ.
- **REQ-09 — Compatibilidad:** KeyData, PathType y buildPaths no deberán cambiar.

## Invariants & Boundaries

- Binding invariants: INV-1, INV-3 y la Definition of Done de `CLAUDE.md` (`npm run verify` en verde).
- Must not change: `src/features/auth/*`, `offlineGuard`, `pwaService`, `UpdateBanner`, `vite.config.ts`, `package.json` (dependencias).
- Out: UI; modificar buildPaths.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-06 | Given el código de la ola, When se ejecutan los tests/guion, Then | 10 movimientos cumple su requisito | Vitest / revisión manual |
| REQ-07 | Given el código de la ola, When se ejecutan los tests/guion, Then | Derivados cumple su requisito | Vitest / revisión manual |
| REQ-08 | Given el código de la ola, When se ejecutan los tests/guion, Then | Texto cumple su requisito | Vitest / revisión manual |
| REQ-09 | Given el código de la ola, When se ejecutan los tests/guion, Then | Compatibilidad cumple su requisito | Vitest / revisión manual |

Verify: PowerShell `npm run verify` (líneas separadas o con `;`, nunca `&&`). Test de matriz: recuentos 7,7,6,6,6,6,5,4,4,2 en las 24 tonalidades; los 4 paths actuales están incluidos; npm run verify en verde.

## References

- parent — `_bmad-output/epic-contexto-musical-profundo/epic-contexto-musical-profundo.md`
- prd — `_bmad-output/epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo.md`
- arch — `_bmad-output/epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo.md`
- referencia — `docs/referencia-musical-camelot-berklee-mik.md`
