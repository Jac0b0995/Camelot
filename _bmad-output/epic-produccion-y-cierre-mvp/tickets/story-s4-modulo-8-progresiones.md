---
id: 4
type: story
title: "S4 — Módulo de 8 Progresiones"
parent: epic-produccion-y-cierre-mvp
covers: [REQ-14, REQ-15, REQ-16, REQ-17, REQ-18]
invariants: [INV-1]
context: [src/App.tsx, src/data/progressions.ts, src/data/keys24.ts, src/types/index.ts, src/index.css]
after: [1]
refined: true
hitl: false
risk: medium
---

# S4 — Módulo de 8 Progresiones

**Riesgo:** Medio · **Estrategia:** Plan B. Cubre RF-13.

## Description

Nueva pestaña con las 8 progresiones emocionales: filtros, duración, dificultad, curva de energía SVG y salto táctil a la Rueda Camelot.

## Requirements

- **REQ-14 — Pestaña:** La navegación principal deberá incluir la vista Progresiones con las 8 de `data/progressions.ts`.
- **REQ-15 — Filtros:** La vista deberá permitir filtrar por dificultad y mostrar duración y nivel de cada una.
- **REQ-16 — Curva SVG:** Cada progresión deberá mostrar su curva de energía en SVG legible en Dark y Light.
- **REQ-17 — Salto a la Rueda:** Cuando el usuario toca un paso, la app deberá abrir la Rueda con esa tonalidad de `keys24.ts` activa.
- **REQ-18 — Mobile-first:** La vista no deberá depender de `:hover` y deberá ser legible a 360 px.

## Invariants & Boundaries

- Binding invariant: `INV-1`.
- Must not change: datos de `keys24.ts` y `progressions.ts` (ya validados); Rueda y Tarjeta existentes.
- Out: router, buscador de subgéneros, catálogo ampliado.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-14 | Given un DJ con acceso, When abre la pestaña Progresiones, Then | Ve 8 progresiones | PC y celular |
| REQ-15 | Given la lista, When filtra por dificultad, Then | Solo se muestran las de ese nivel, con duración | PC y celular |
| REQ-16 | Given una progresión, When cambia entre Dark y Light, Then | La curva es legible en ambos | PC y celular |
| REQ-17 | Given una progresión, When toca un paso, Then | Se abre la Rueda con esa tonalidad activa | PC y celular |
| REQ-18 | Given pantalla de 360 px, When se navega, Then | Sin recortes ni scroll horizontal; sin depender de hover | DevTools 360 px y celular real |

Verify: PowerShell `npm run dev`; abrir a 360 px, filtrar, tocar un paso y confirmar la Rueda. Luego `npm run build`.

## References

- parent — `_bmad-output/epic-produccion-y-cierre-mvp/epic-produccion-y-cierre-mvp.md`
- prd — `_bmad-output/epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp/prd-epic-produccion-y-cierre-mvp.md`, REQ-14 a REQ-18, UJ-4
- maestro — RF-13, riesgo R-04

## Notes

- Assumption: «niveles» = dificultad `easy/medium/hard` ya presente en los datos.
- Assumption: el estado de la tonalidad activa se comparte con la Rueda sin router (como el Panel Admin en `App.tsx`).
