# 01-ACTIVE-STATE · Estado Vivo del Proyecto

- **Fecha de corte:** 2026-12-11
- **Versión / Línea Base:** v2.0-alpha (Corte post-v1.0)
- **Último commit verificado en `main`:** `7ba72b2` (`fix(db): castear p_status a access_status_type en admin_set_access`)
- **Estado de QA (`npm run verify`):** VERDE (typecheck OK, lint OK, 52 archivos / 837 tests Vitest OK, build OK, check:invariants OK con AUDIT-SQL).
- **Fase Actual:** **Fase 4 completa** — `F4-01` VERIFICADO (migraciones 001-003 en Staging y Producción; checks SQL 23/23 y 24/24; smoke test y login manual OK) y `F4-02` VERIFICADO (migración 004 en Staging y Producción; `admin_audit_check.sql` 38/38 TODOS_OK; CI y smoke test en verde; «Bajar a Free» probado en Producción con fila en `admin_actions`; `ErrorBoundary` offline → cola `camelot.errq` → `client_errors` sin PII). REQ-06 y REQ-07 cubiertos.

## Decisiones Aprobadas Recientemente
1. Pivote de herramienta de consulta a Copiloto Narrativo bilingüe (`ES`/`EN`) con **Modo Cabina** vs. **Modo Estudio**.
2. Mesa de trabajo unificada **`Crate`** (sin modos rígidos): Track Ancla + 6 Intenciones Emocionales + Rupturas Seguras + alcance `Esta playlist` ↔ `Toda la colección`.
3. Modelo de acceso **`1 PC + 1 Móvil`** con autoservicio limitado y traspaso de índice compacto (`.camelot.json` menor a 250 KB) compatible con `INV-3`.
4. Auditoría de 6 clavos sueltos cerrados en `03-ADRS-LOG.md` (Serato History CSV, VirtualDJ `60 / Scan.Bpm`, Engine DJ CSV, Wake Lock iOS 18.4+, Safari ITP 7 días, Supabase JWT offline).
5. Cierre de **F1-01 (Monetización y Van Westendorp)**: benchmark de 7 referentes DJ, Unit Economics (> 90 % margen bruto con pago único o pase anual sobre Cloudflare Pages + Supabase Pro), 3 hipótesis de empaquetado (Free / Pro v2.0 / v2.1 / v2.5) y encuesta Van Westendorp bilingüe lista para campo.

## Bloqueos Activos
- Ninguno en código.
- Deuda diferida controlada (`_bmad-output/deferred-work.md`): chunk principal `index` en `539,86 kB` observado (`CrateView` en chunk lazy de `58,60 kB`; separar `vendor-supabase` con `manualChunks` en v2.1) y Vitest `retry: 1` en Node 24.
- Pruebas manuales en navegador (`npm run preview`): **PASS** — validación en navegador real de Fase 3: descarga/reimportación real de `downloadSnapshot`, edición local `camelotId`/`role` + persistencia en `IndexedDB` tras recarga, radiografía tonal, Cabina 375 px OLED de 3 datos, 6 Intenciones, Rupturas Seguras y toggle Playlist/Colección en ES/EN con 0 tráfico de red.

## Siguiente Paso Único
1. Fase 4 cerrada: el tracker no tiene más ítems pendientes. Decidir y registrar en `04-FEATURE-TRACKER.md` el primer ítem de la Ola v2.1 (SHOULD de `02-SCOPE-PRD.md`): `manualChunks` `vendor-supabase`, sync del índice compacto, Google OAuth o Puentes Creativos.
