# 01-ACTIVE-STATE · Estado Vivo del Proyecto

- **Fecha de corte:** 2026-12-10
- **Versión / Línea Base:** v2.0-alpha (Corte post-v1.0)
- **Último commit verificado en `main`:** `46ebb05` (`feat(library): agregar helpers locales de descarga y lectura de instantaneas con tests (F3-02 Ola 4)`)
- **Estado de QA (`npm run verify`):** VERDE (typecheck OK, lint OK, 39 archivos / 553 tests Vitest OK, build OK, check:invariants OK).
- **Fase Actual:** Fase 3 en curso (`F3-01` y `F3-02` verificados → listo para `F3-03`).

## Decisiones Aprobadas Recientemente
1. Pivote de herramienta de consulta a Copiloto Narrativo bilingüe (`ES`/`EN`) con **Modo Cabina** vs. **Modo Estudio**.
2. Mesa de trabajo unificada **`Crate`** (sin modos rígidos): Track Ancla + 6 Intenciones Emocionales + Rupturas Seguras + alcance `Esta playlist` ↔ `Toda la colección`.
3. Modelo de acceso **`1 PC + 1 Móvil`** con autoservicio limitado y traspaso de índice compacto (`.camelot.json` menor a 250 KB) compatible con `INV-3`.
4. Auditoría de 6 clavos sueltos cerrados en `03-ADRS-LOG.md` (Serato History CSV, VirtualDJ `60 / Scan.Bpm`, Engine DJ CSV, Wake Lock iOS 18.4+, Safari ITP 7 días, Supabase JWT offline).
5. Cierre de **F1-01 (Monetización y Van Westendorp)**: benchmark de 7 referentes DJ, Unit Economics (> 90 % margen bruto con pago único o pase anual sobre Cloudflare Pages + Supabase Pro), 3 hipótesis de empaquetado (Free / Pro v2.0 / v2.1 / v2.5) y encuesta Van Westendorp bilingüe lista para campo.

## Bloqueos Activos
- Ninguno en código.
- Deuda diferida controlada (`_bmad-output/deferred-work.md`): chunk principal en `525 kB` observado (separar `vendor-supabase` con `manualChunks` en v2.1) y Vitest `retry: 1` en Node 24.
- Prueba manual pendiente: descarga real de `downloadSnapshot` en navegador, al conectar la UI en `F3-03`.

## Siguiente Paso Único
1. Abrir la inspección en Modo Plan de `F3-03` (Mesa Unificada Crate: importación/exportación local, filtrado por tono Camelot/BPM/playlist, regla de 3 datos en Modo Cabina y edición local de `camelotId` y `role` en Modo Estudio).
