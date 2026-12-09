---
id: 1
type: story
title: "S1 — Motor de teoría puro (Ola 1)"
parent: epic-contexto-musical-profundo
covers: [REQ-01, REQ-02, REQ-03, REQ-04, REQ-05]
invariants: [INV-1, INV-3]
context: [src/data/keys24.ts, src/types/index.ts, vitest.config.ts]
after: []
refined: true
hitl: true
risk: low
---

# S1 — Motor de teoría puro (Ola 1)

## Description

Módulos puros en src/data/theory/: tónica, escalas, notas compartidas, intervalo y nombres (Mixed In Key + enarmónica). Exporta wrap/idOf y keys24.ts los importa.

## Requirements

- **REQ-01 — Tónica:** La app deberá calcular la tónica de cualquier KeyId por fórmula.
- **REQ-02 — Notas compartidas:** La app deberá calcular notas compartidas entre cualquier par de las 24 tonalidades.
- **REQ-03 — Intervalo:** La app deberá calcular el intervalo ascendente en semitonos.
- **REQ-04 — Nombres:** La app deberá nombrar con convención Mixed In Key y enarmónica secundaria.
- **REQ-05 — Offline puro:** El motor no deberá importar services/, supabase ni fetch, ni añadir dependencias.

## Invariants & Boundaries

- Binding invariants: INV-1, INV-3 y la Definition of Done de `CLAUDE.md` (`npm run verify` en verde).
- Must not change: `src/features/auth/*`, `offlineGuard`, `pwaService`, `UpdateBanner`, `vite.config.ts`, `package.json` (dependencias).
- Out: cambios en KeyData/PathType/buildPaths; UI.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 | Given el código de la ola, When se ejecutan los tests/guion, Then | Tónica cumple su requisito | Vitest / revisión manual |
| REQ-02 | Given el código de la ola, When se ejecutan los tests/guion, Then | Notas compartidas cumple su requisito | Vitest / revisión manual |
| REQ-03 | Given el código de la ola, When se ejecutan los tests/guion, Then | Intervalo cumple su requisito | Vitest / revisión manual |
| REQ-04 | Given el código de la ola, When se ejecutan los tests/guion, Then | Nombres cumple su requisito | Vitest / revisión manual |
| REQ-05 | Given el código de la ola, When se ejecutan los tests/guion, Then | Offline puro cumple su requisito | Vitest / revisión manual |

Verify: PowerShell `npm run verify` (líneas separadas o con `;`, nunca `&&`). Tests Vitest de pitch, scales, keyMath y naming en verde: 576 pares con 0–7 notas, simetría, relativa 7/7, armaduras conocidas; npm run verify en verde.

## References

- parent — `_bmad-output/epic-contexto-musical-profundo/epic-contexto-musical-profundo.md`
- prd — `_bmad-output/epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo.md`
- arch — `_bmad-output/epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo.md`
- referencia — `docs/referencia-musical-camelot-berklee-mik.md`
