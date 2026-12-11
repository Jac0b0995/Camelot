# 01-ACTIVE-STATE · Estado Vivo del Proyecto

- **Fecha de corte:** 2026-12-11
- **Versión / Línea Base:** v2.0-alpha (Corte post-v1.0)
- **Último commit verificado en `main`:** `21645d1` (`feat(devices): implementar Staging, device_slots (1 PC + 1 Movil) y RLS INV-3 (F4-01)`)
- **Estado de QA (`npm run verify`):** VERDE (typecheck OK, lint OK, 51 archivos / 820 tests Vitest OK, build OK, check:invariants OK con AUDIT-SQL).
- **Fase Actual:** **Fase 4 en curso** — `F4-01` VERIFICADO (migraciones 001-003 aplicadas en Staging y Producción; checks SQL 23/23 y 24/24; smoke test y login manual OK) → `F4-02` IMPLEMENTADO (Olas 1-4 commiteadas en local, sin push; migración 004 verificada solo en Staging) → pendiente de verificación manual para sellar `VERIFICADO`.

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
1. Verificar `F4-02` manualmente y sellarlo `VERIFICADO`: hacer push tras CI verde, aplicar `004_client_errors_admin_actions.sql` en Producción (idempotente) y correr `admin_audit_check.sql`; smoke test post-deploy en verde; login manual en ventana privada; ejecutar una acción admin (acreditar/suspender) y confirmar su fila en `admin_actions`; forzar un error y confirmar su fila en `client_errors` sin PII.
