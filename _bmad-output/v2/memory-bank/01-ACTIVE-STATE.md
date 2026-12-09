# 01-ACTIVE-STATE · Estado Vivo del Proyecto

- **Fecha de corte:** 2026-12-09
- **Versión / Línea Base:** v2.0-alpha (Corte post-v1.0)
- **Último commit verificado en `main`:** `3ae274a` (`perf(pwa): aplicar code-splitting en vistas secundarias y cubrir archivos untracked en invariantes (ola 3.5)`)
- **Estado de QA (`npm run verify`):** VERDE (typecheck OK, lint OK, 23 archivos / 248 tests Vitest OK, build OK, check:invariants OK).
- **Fase Actual:** Fase 0 (Gobierno y Memory Bank v2.0) → lista para abrir Fase 1 (Monetización/GTM) y Fase 2 (Épica 4A).

## Decisiones Aprobadas Recientemente
1. Pivote de herramienta de consulta a Copiloto Narrativo bilingüe (`ES`/`EN`) con **Modo Cabina** vs. **Modo Estudio**.
2. Mesa de trabajo unificada **`Crate`** (sin modos rígidos): Track Ancla + 6 Intenciones Emocionales + Rupturas Seguras + alcance `Esta playlist` ↔ `Toda la colección`.
3. Modelo de acceso **`1 PC + 1 Móvil`** con autoservicio limitado y traspaso de índice compacto (`.camelot.json` menor a 250 KB) compatible con `INV-3`.
4. Auditoría de 6 clavos sueltos cerrados en `03-ADRS-LOG.md` (Serato History CSV, VirtualDJ `60 / Scan.Bpm`, Engine DJ CSV, Wake Lock iOS 18.4+, Safari ITP 7 días, Supabase JWT offline).

## Bloqueos Activos
- Ninguno en código.
- Deuda diferida controlada (`_bmad-output/deferred-work.md`): chunk principal en `500,89 kB` (separar `vendor-supabase` con `manualChunks` en v2.1) y Vitest `retry: 1` en Node 24.

## Siguiente Paso Único
1. Guardar este Memory Bank en Git (`chore(docs): inicializar memory bank v2.0 y archivar linea base v1`).
2. Cerrar este chat y abrir **`[v2 · F1] Monetización y Van Westendorp`** adjuntando `00-CHARTER.md`, `01-ACTIVE-STATE.md` y `02-SCOPE-PRD.md`.
