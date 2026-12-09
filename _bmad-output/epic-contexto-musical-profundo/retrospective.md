# Retrospectiva — Épica 3: Contexto musical profundo

Estado: S1–S6 completadas. REQ-17 cerrado con las 3 reglas del Break.

## Qué funcionó
- **Motor algorítmico puro** (`src/data/theory/`, `moves`, `harmony`, `cabina`): todo derivado por cálculo, sin tablas duplicadas; tests exhaustivos (576 pares, 10 movimientos × 24 tonalidades).
- **View-models sin jsdom** (`theoryViewModel`, `cabinaViewModel`): la lógica de UI se prueba con Vitest en Node, rápido y estable.
- **Auditoría AA** de contraste y targets ≥ 44 px en móvil.
- **Frontera offline verificada por script**: `checkTheoryOfflineBoundary` impide `services/`, `@supabase/` y `fetch(` en los módulos de teoría (INV-3 estructural).

## Qué vigilar en la Épica 4
- Fallo transitorio de Vitest en Node 24: si reaparece, reintentar y registrar; no ignorarlo.
- Pruebas visuales en móvil real (375 px, modo avión, iOS): hoy son manuales.
- `check-invariants` solo revisa archivos trackeados por git: archivos nuevos se validan tras `git add`.

## Acciones
1. Mantener la regla de frontera al añadir módulos puros nuevos (actualizar `esModuloTeoria`).
2. Evaluar automatizar la prueba visual móvil (ver `deferred-work.md`).
