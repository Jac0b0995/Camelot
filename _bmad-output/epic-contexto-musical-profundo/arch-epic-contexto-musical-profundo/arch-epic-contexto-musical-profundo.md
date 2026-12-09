---
type: arch-epic
title: "Diseño técnico — Contexto musical profundo, armonía funcional y guía de cabina"
epic: epic-contexto-musical-profundo
author: Winston (System Architect)
date: 2026-12-08
status: propuesto — Ola 0 solo documentación; pendiente de revisión antes de la Ola 1
sources:
  - _bmad-output/epic-contexto-musical-profundo/epic-contexto-musical-profundo.md
  - docs/referencia-musical-camelot-berklee-mik.md
  - src/types/index.ts, src/data/{keys24,progressions}.ts, src/App.tsx, src/components/card/ActiveKeyCard.tsx, src/features/progressions/*
  - scripts/check-invariants.mjs, vite.config.ts, vitest.config.ts, CLAUDE.md
---

# Diseño técnico — Epic 3

**Sesión de documentación: no se tocó `src/`, `package.json`, `vite.config.ts` ni workflows.**

## 0. Hallazgos del código que condicionan el diseño

1. `keys24.ts` tiene `ROWS` a mano; `wrap`/`idOf` son internas. Se extraerán a `src/data/theory/` y `keys24.ts` las importará.
2. `buildPaths` solo genera 4 movimientos y `KeyData.paths` es `Record<PathType, KeyPath>`. **No se amplía `PathType`**: la matriz de 10 es un módulo nuevo (`moves.ts`).
3. `progressions.ts` valida `length === 8` y alcanzabilidad con los 4 paths; no se tocan.
4. Vitest corre en `node` sin jsdom: la lógica de UI debe vivir en view-models puros.
5. El precache (`**/*.{js,css,html,...}`) incluye todo lo importado desde `src/`: el contenido es offline sin configurar nada (INV-3).
6. `App.tsx` usa `view` en `useState`; añadir `theory` toca una línea de tipo y una pestaña. `UpdateBanner` ya está antes de `AuthGate` y `check-invariants` lo vigila.

## 1. Módulos (Olas 1–4)

```
src/data/theory/
  pitch.ts      // tónica, pitch classes, wrap/idOf
  scales.ts     // mayor, menor natural/armónica/melódica, modos
  keyMath.ts    // sharedNotes(a,b), semitoneInterval(a,b)
  naming.ts     // spellKey (Mixed In Key + enarmónica)
src/data/moves.ts      // MixMove[10] + applyMove(key, move)
src/data/harmony.ts    // grados, función T/S/D, cadencias, intercambio modal
src/data/cabina.ts     // contenido de guía + helpers numéricos
src/features/theory/   // view-models puros: groupMovesByRisk, harmonyView, cabinaViewModel
```

Tipos clave: `MoveId`, `MixMove { id; deltaNumber; switchLetter; label; emotion; eqTechnique }`, `Risk = 'low'|'medium'|'high'|'very-high'`, `Degree`, `HarmonicFunction = 'T'|'S'|'D'`.

Regla: números derivados (destino, `n/7`, semitonos, % tempo), solo prosa a mano.

## 2. Matriz de movimientos

Paralela: `Δn = +3` si letra A, `−3` si B, con cambio de letra. Tercera menor: `Δn = −3`, misma letra. Los tests fijan por movimiento el recuento 7,7,6,6,6,6,5,4,4,2 en las 24 bases (verificado por script el 2026-12-08 desde 8B, 8A, 3A y 11B).

## 3. UI (Ola 5)

- **Cabina:** en `ActiveKeyCard`, 10 chips agrupados por riesgo (colores + texto, no solo color), detalle inline; botón «Rescate 3 s».
- **Teoría:** pestaña nueva con acordeones (uno abierto), modos solo aquí.
- **Navegación 5 pestañas @375 px:** `min-h-11` (44 px), etiquetas compactas o contenedor con `overflow-x-auto` y `snap`, sin scroll horizontal de página. Revisar `Wheel.tsx` (textos 10–13 px) con etiquetas largas.
- **Progresiones:** función T/S/D calculada por paso; progresión activa persistida con `storageService`.

## 4. Invariantes y gobierno (Ola 6)

- Nueva regla `checkTheoryOffline` en `check-invariants.mjs` (+ casos sintéticos en `check-invariants.test.mjs`): módulos de teoría sin imports de `services/`/`supabase` ni `fetch`.
- INV-1 ya cubre teléfonos/correos en el texto pedagógico.
- Sin tocar `auth/`, `offlineGuard`, `pwaService`, `UpdateBanner`, `vite.config.ts`, `deploy.yml`, `check-env.mjs` → no se requiere smoke test post-deploy extra.
- Sin dependencias nuevas.

## 5. Tests nuevos (Vitest, junto al módulo)

`pitch`, `scales`, `keyMath` (simetría, 576 pares en 0–7, relativa = 7/7), `naming`, `moves` (matriz), `harmony` (Do mayor → `C Dm Em F G Am Bdim`; La menor armónica → V mayor), `cabina` (6 %, `+7` = 1 semitono, 16 compases a 128 BPM = 30 s), `groupMovesByRisk`, `check-invariants`.

## 6. Riesgos

- Densidad en 375 px → detalle inline + acordeones.
- Contenido pedagógico incorrecto → separar números (testeados) de prosa (revisada por el dueño).
- Reglas del Break sin definir → bloquea solo REQ-17 en la Ola 4.
