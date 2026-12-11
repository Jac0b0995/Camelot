# 01-ACTIVE-STATE · Estado Vivo del Proyecto

- **Fecha de corte:** 2026-12-11
- **Versión / Línea Base:** v2.0-alpha (Corte post-v1.0)
- **Último commit verificado en `main`:** `9e08d78` (`feat(crate): agregar edicion local, radiografia tonal y pase a11y (F3-03 Ola 4)`)
- **Estado de QA (`npm run verify`):** VERDE (typecheck OK, lint OK, 46 archivos / 666 tests Vitest OK, build OK, check:invariants OK).
- **Fase Actual:** Fase 3 en curso (`F3-01`, `F3-02` y `F3-03` verificados → listo para `F3-04`).

## Decisiones Aprobadas Recientemente
1. Pivote de herramienta de consulta a Copiloto Narrativo bilingüe (`ES`/`EN`) con **Modo Cabina** vs. **Modo Estudio**.
2. Mesa de trabajo unificada **`Crate`** (sin modos rígidos): Track Ancla + 6 Intenciones Emocionales + Rupturas Seguras + alcance `Esta playlist` ↔ `Toda la colección`.
3. Modelo de acceso **`1 PC + 1 Móvil`** con autoservicio limitado y traspaso de índice compacto (`.camelot.json` menor a 250 KB) compatible con `INV-3`.
4. Auditoría de 6 clavos sueltos cerrados en `03-ADRS-LOG.md` (Serato History CSV, VirtualDJ `60 / Scan.Bpm`, Engine DJ CSV, Wake Lock iOS 18.4+, Safari ITP 7 días, Supabase JWT offline).
5. Cierre de **F1-01 (Monetización y Van Westendorp)**: benchmark de 7 referentes DJ, Unit Economics (> 90 % margen bruto con pago único o pase anual sobre Cloudflare Pages + Supabase Pro), 3 hipótesis de empaquetado (Free / Pro v2.0 / v2.1 / v2.5) y encuesta Van Westendorp bilingüe lista para campo.

## Bloqueos Activos
- Ninguno en código.
- Deuda diferida controlada (`_bmad-output/deferred-work.md`): chunk principal en `537,01 kB` observado (`CrateView` ya va en chunk lazy de `50,45 kB`; separar `vendor-supabase` con `manualChunks` en v2.1) y Vitest `retry: 1` en Node 24.
- Prueba manual en navegador PENDIENTE (no ejecutada ni confirmada): (a) descarga real de `downloadSnapshot`, (b) edición inline de `camelotId`/`role` + recarga + exportar `.camelot.json`, (c) Modo Cabina en 375 px OLED.

## Siguiente Paso Único
1. Abrir en Modo Plan el entregable `F3-04` (6 Intenciones de mezcla y Rupturas Seguras sobre la Mesa Crate) o decidir paso a Fase 4.
