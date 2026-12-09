---
id: 6
type: story
title: "S6 — Reglas de invariantes y cierre (Ola 6)"
parent: epic-contexto-musical-profundo
covers: [REQ-26, REQ-27, REQ-28]
invariants: [INV-3, INV-6, INV-7]
context: [scripts/check-invariants.mjs, scripts/check-invariants.test.mjs, _bmad-output/deferred-work.md]
after: [5]
refined: true
hitl: true
risk: low
---

# S6 — Reglas de invariantes y cierre (Ola 6)

## Description

Regla check-invariants que impide imports de services/supabase/fetch en los módulos de teoría, retrospectiva y actualización de deferred-work.md.

## Requirements

- **REQ-26 — Regla offline:** check-invariants deberá fallar si los módulos de teoría importan services/supabase o usan fetch.
- **REQ-27 — Verify:** npm run verify deberá terminar en verde.
- **REQ-28 — Cierre:** Deberán existir retrospectiva y deferred-work.md actualizado.

## Invariants & Boundaries

- Binding invariants: INV-3, INV-6, INV-7 y la Definition of Done de `CLAUDE.md` (`npm run verify` en verde).
- Must not change: `src/features/auth/*`, `offlineGuard`, `pwaService`, `UpdateBanner`, `vite.config.ts`, `package.json` (dependencias).
- Out: deploy.yml, check-env.mjs.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-26 | Given el código de la ola, When se ejecutan los tests/guion, Then | Regla offline cumple su requisito | Vitest / revisión manual |
| REQ-27 | Given el código de la ola, When se ejecutan los tests/guion, Then | Verify cumple su requisito | Vitest / revisión manual |
| REQ-28 | Given el código de la ola, When se ejecutan los tests/guion, Then | Cierre cumple su requisito | Vitest / revisión manual |

Verify: PowerShell `npm run verify` (líneas separadas o con `;`, nunca `&&`). check-invariants falla con un caso sintético que importa services y pasa con el código real; npm run verify en verde.

## References

- parent — `_bmad-output/epic-contexto-musical-profundo/epic-contexto-musical-profundo.md`
- prd — `_bmad-output/epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo/prd-epic-contexto-musical-profundo.md`
- arch — `_bmad-output/epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo/arch-epic-contexto-musical-profundo.md`
- referencia — `docs/referencia-musical-camelot-berklee-mik.md`
