# 01-ACTIVE-STATE · Estado Vivo del Proyecto

- **Fecha de corte:** 2026-12-09
- **Versión / Línea Base:** v2.0-alpha (Corte post-v1.0)
- **Último commit verificado en `main`:** `1162643` (`chore(docs): inicializar memory bank v2.0, puente CLAUDE.md y archivar v1`)
- **Estado de QA (`npm run verify`):** VERDE (typecheck OK, lint OK, 23 archivos / 248 tests Vitest OK, build OK, check:invariants OK).
- **Fase Actual:** Fase 1 cerrada (`F1-01` verificado en `_bmad-output/v2/refs/03-monetization-gtm-study.md`) → lista para abrir Fase 2 (Épica 4A: Rigor Teórico, i18n ES/EN y Modo Cabina OLED vs. Estudio).

## Decisiones Aprobadas Recientemente
1. Pivote de herramienta de consulta a Copiloto Narrativo bilingüe (`ES`/`EN`) con **Modo Cabina** vs. **Modo Estudio**.
2. Mesa de trabajo unificada **`Crate`** (sin modos rígidos): Track Ancla + 6 Intenciones Emocionales + Rupturas Seguras + alcance `Esta playlist` ↔ `Toda la colección`.
3. Modelo de acceso **`1 PC + 1 Móvil`** con autoservicio limitado y traspaso de índice compacto (`.camelot.json` menor a 250 KB) compatible con `INV-3`.
4. Auditoría de 6 clavos sueltos cerrados en `03-ADRS-LOG.md` (Serato History CSV, VirtualDJ `60 / Scan.Bpm`, Engine DJ CSV, Wake Lock iOS 18.4+, Safari ITP 7 días, Supabase JWT offline).
5. Cierre de **F1-01 (Monetización y Van Westendorp)**: benchmark de 7 referentes DJ, Unit Economics (> 90 % margen bruto con pago único o pase anual sobre Cloudflare Pages + Supabase Pro), 3 hipótesis de empaquetado (Free / Pro v2.0 / v2.1 / v2.5) y encuesta Van Westendorp bilingüe lista para campo.

## Bloqueos Activos
- Ninguno en código.
- Deuda diferida controlada (`_bmad-output/deferred-work.md`): chunk principal en `500,89 kB` (separar `vendor-supabase` con `manualChunks` en v2.1) y Vitest `retry: 1` en Node 24.

## Siguiente Paso Único
1. Guardar `_bmad-output/v2/refs/03-monetization-gtm-study.md`, `01-ACTIVE-STATE.md` y `04-FEATURE-TRACKER.md` en Git.
2. Abrir el chat **`[v2 · F2] Épica 4A`** con las fuentes de Fase 2 activas y arrancar `F2-01` (Rigor Teórico y 6 señales *Crowdreading*) + `F2-02` (`i18n` ES/EN y Modo Cabina OLED vs. Estudio).
