# 01-ACTIVE-STATE · Estado Vivo del Proyecto

- **Fecha de corte:** 2026-12-11
- **Versión / Línea Base:** v2.0-alpha (Corte post-v1.0) · Etapa 1B cerrada
- **Último commit verificado en `main`:** `a88707c` (`test(pwa,telemetry): add pwaService INV-3 tests and expand camelot:errq offline queue tests`). Etapa 1B, 3 olas: Ola 1 `afc29e8` (`C-01` headers de seguridad + regla `HEADERS`, `C-02` Wrangler fijado a `4.173.1`, `B-02` métrica); Ola 2 `1cd1aa9` (`E-01`/`E-02` i18n EN/ES en `UpdateBanner` y pantallas auth/bloqueo + paridad estricta + `authScreens.i18n.test.ts`); Ola 3 `a88707c` (`D-01` `pwaService.test.ts` INV-3 + `errorReportService.test.ts` cola `camelot:errq`).
- **Estado de QA (`npm run verify`):** VERDE (typecheck OK, lint OK, 54 archivos / 876 tests Vitest OK, build OK con chunk `index` de `550,79 kB` / `164,72 kB` gzip, check:invariants OK con 8 reglas: `INV-1`, `INV-3`, `INV-6`, `WRANGLER`, `DEVICE-SLOTS-SQL`, `AUDIT-SQL`, `STAGING`, `HEADERS`).
- **Fase Actual:** **Fase 4 completa** — `F4-01` VERIFICADO (migraciones 001-003 en Staging y Producción; checks SQL 23/23 y 24/24; smoke test y login manual OK) y `F4-02` VERIFICADO (migración 004 en Staging y Producción; `admin_audit_check.sql` 38/38 TODOS_OK; CI y smoke test en verde; «Bajar a Free» probado en Producción con fila en `admin_actions`; `ErrorBoundary` offline → cola `camelot:errq` → `client_errors` sin PII). REQ-06 y REQ-07 cubiertos.
- **Etapa 1B cerrada (hallazgos):** `A-01` (paridad Staging vs Producción verificada, sin migración `005`); `C-01` (headers + regla `HEADERS`); `C-02` (Wrangler `4.173.1`); `B-02`; `E-01`/`E-02` (i18n EN/ES + paridad estricta); `D-01` (clave real `camelot:errq`).
- **Fase Actual: Etapa 2 — Fase 5 (v2.1 SHOULD) abierta.**

## Decisiones Aprobadas Recientemente
1. Pivote de herramienta de consulta a Copiloto Narrativo bilingüe (`ES`/`EN`) con **Modo Cabina** vs. **Modo Estudio**.
2. Mesa de trabajo unificada **`Crate`** (sin modos rígidos): Track Ancla + 6 Intenciones Emocionales + Rupturas Seguras + alcance `Esta playlist` ↔ `Toda la colección`.
3. Modelo de acceso **`1 PC + 1 Móvil`** con autoservicio limitado y traspaso de índice compacto (`.camelot.json` menor a 250 KB) compatible con `INV-3`.
4. Auditoría de 6 clavos sueltos cerrados en `03-ADRS-LOG.md` (Serato History CSV, VirtualDJ `60 / Scan.Bpm`, Engine DJ CSV, Wake Lock iOS 18.4+, Safari ITP 7 días, Supabase JWT offline).
5. Cierre de **F1-01 (Monetización y Van Westendorp)**: benchmark de 7 referentes DJ, Unit Economics (> 90 % margen bruto con pago único o pase anual sobre Cloudflare Pages + Supabase Pro), 3 hipótesis de empaquetado (Free / Pro v2.0 / v2.1 / v2.5) y encuesta Van Westendorp bilingüe lista para campo.
6. Cierre verificado de la **Etapa 1B** (`afc29e8`, `1cd1aa9`, `a88707c`; `npm run verify` verde con 54 archivos / 876 tests) y apertura formal de la **Fase 5 (v2.1 SHOULD)**.

## Bloqueos Activos
- Ninguno en código.
- Deuda diferida controlada (`_bmad-output/deferred-work.md`): chunk principal `index` en `550,79 kB` / `164,72 kB` gzip (`CrateView` en chunk lazy de `58,60 kB`; separar `vendor-supabase` con `manualChunks` en v2.1) y Vitest `retry: 1` en Node 24.
- Alcance dejado fuera en Ola 2: `r.error` de `authService` (mensajes seguros `INV-6` en español, capa servicio) y CSP estricta, diferida por el script inline de tema en `index.html:9-15` (sin ADR hasta definir la implementación).
- Evaluaciones diferidas de Fase 5: `B-03` (Web Worker para parseo XML grande) y `A-03` (decisión de producto sobre `admin_credit_30_days` en cuentas `suspended`).
- Pruebas manuales en navegador (`npm run preview`): **PASS** — validación en navegador real de Fase 3: descarga/reimportación real de `downloadSnapshot`, edición local `camelotId`/`role` + persistencia en `IndexedDB` tras recarga, radiografía tonal, Cabina 375 px OLED de 3 datos, 6 Intenciones, Rupturas Seguras y toggle Playlist/Colección en ES/EN con 0 tráfico de red.

## Siguiente Paso Único
1. Iniciar `F5-01` (`manualChunks` `vendor-supabase`) para estabilidad de caché entre despliegues (nota `B-01`: el ahorro real de bytes iniciales requiere recortar submódulos no usados de Supabase en otra ola, si se aprueba tocar `package.json`).
