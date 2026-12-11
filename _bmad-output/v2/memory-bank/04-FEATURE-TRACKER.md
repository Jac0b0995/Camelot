# 04-FEATURE-TRACKER · Tablero de Entregables v2.0

*Regla: Ningún ítem pasa a `VERIFICADO` sin commit en `main` y `npm run verify` en verde.*

| ID | Fase | Entregable | Estado | Commit / Evidencia |
|---|---|---|---|---|
| `F0-01` | Fase 0 | Archivo `.gitattributes` (normalización LF) + archivo de v1 en `_bmad-output/archive/v1-foundation/` | `VERIFICADO` | 1162643 |
| `F0-02` | Fase 0 | Creación de `_bmad-output/v2/memory-bank/` + puente en `CLAUDE.md` | `VERIFICADO` | 1162643 |
| `F1-01` | Fase 1 | Dossier competitivo 2026 + Unit Economics + Encuesta Van Westendorp (`ES`/`EN`) | `VERIFICADO` | _bmad-output/v2/refs/03-monetization-gtm-study.md |
| `F2-01` | Fase 2 | Calibración de rigor teórico (Berklee/ABRSM/ITPRA/Pitch +7) y tabla de 6 señales *Crowdreading* | `VERIFICADO` | 5ce6a9f |
| `F2-02` | Fase 2 | Base `i18n` (`ES`/`EN`) + Conmutador **Modo Cabina (OLED + 3 datos + Wake Lock)** ↔ **Modo Estudio** | `VERIFICADO` | `ff63909` |
| `F3-01` | Fase 3 | `libraryParser.ts` puro + fixtures reales (Rekordbox, Traktor, VirtualDJ, CSV) + sanitización ASVS | `VERIFICADO` | `5d1cee5` |
| `F3-02` | Fase 3 | Persistencia `IndexedDB` + `.camelot.json` + aviso iOS PWA (ITP 7 días) | `VERIFICADO` | 46ebb05 |
| `F3-03` | Fase 3 | Mesa Unificada `Crate`: filtrado armónico / BPM ±6 % / playlist / búsqueda, vista Cabina de 3 datos, edición local `camelotId`/`role` y radiografía de saturación tonal (6 Intenciones y Rupturas Seguras desglosadas a `F3-04`) | `VERIFICADO` | 9e08d78 |
| `F3-04` | Fase 3 | 6 Intenciones de mezcla y Rupturas Seguras sobre la Mesa Crate (desglosado de `F3-03`, decisión D1: entregas atómicas). 6 Intenciones `hold\|lift\|ease\|color\|boost\|contrast`, Rupturas Seguras sobre `jaws` con guardias EQ/graves < 250 Hz/BPM ±6 %, toggle Playlist/Colección con memoria de sesión en Cabina y Estudio, ES/EN. **Fase 3 cerrada y verificada.** | `VERIFICADO` | cb0f595 |
| `F4-01` | Fase 4 | Entorno Staging + tabla `device_slots` (`1 PC + 1 Móvil`) + RLS compatible con `INV-3`. Migración `003_device_slots.sql` aplicada en Staging y Producción; `rls_check.sql` 23/23, `device_slots_check.sql` 24/24, smoke test post-deploy en verde y login manual en ventana privada con dispositivo visible en Perfil. | `VERIFICADO` | `21645d1` |
| `F4-02` | Fase 4 | `ErrorBoundary` → `client_errors` (RPC `log_client_error`, sin PII, cola offline) + acciones admin vía RPC auditadas (`admin_actions`) + `supabase/config.toml` local. Migración `004` (con cast `p_status::public.access_status_type`) aplicada en Staging y Producción; `admin_audit_check.sql` 38/38 TODOS_OK (incl. A38 paid→free); CI (52 archivos / 837 tests, `check:invariants` con AUDIT-SQL) y smoke test post-deploy en verde; login manual en ventana privada; «Bajar a Free» con confirmación probado en Producción y registrado en `admin_actions` sin PII; `ErrorBoundary` offline encola en `camelot:errq` sin cerrar sesión ni exponer `error.message` crudo y al volver online vacía hacia `log_client_error` → `client_errors` sin URLs, emails, tokens ni userAgent crudo. | `VERIFICADO` | `4bfc717`, `3b0a45f`, `0449651`, `f1f7064`, `e20a5a7`, `7ba72b2` |
| `E1B-01` | Etapa 1B | 5 mejoras de auditoría: headers de seguridad + regla `HEADERS` (`C-01`), Wrangler `4.173.1` (`C-02`), métrica (`B-02`), i18n EN/ES de `UpdateBanner` y pantallas auth/bloqueo con paridad estricta (`E-01`/`E-02`), tests `pwaService` INV-3 y cola `camelot:errq` (`D-01`). QA: 54 archivos / 876 tests, 8 reglas de `check:invariants`. | `VERIFICADO` | `afc29e8`, `1cd1aa9`, `a88707c` |
| `F5-01` | Fase 5 (v2.1) | `manualChunks` (`vendor-supabase`) para estabilidad de caché entre despliegues. `B-01`: el ahorro real de bytes iniciales requiere recortar submódulos no usados de Supabase en otra ola con aprobación para tocar `package.json`. | `PENDIENTE` | — |
| `F5-02` | Fase 5 (v2.1) | Sync automático del índice compacto entre PC y móvil (< 250 KB). | `PENDIENTE` | — |
| `F5-03` | Fase 5 (v2.1) | Google OAuth compatible con límite de dispositivos (1 PC + 1 móvil). | `PENDIENTE` | — |
| `F5-04` | Fase 5 (v2.1) | Generador de Puentes Creativos. | `PENDIENTE` | — |
| `F5-D1` | Fase 5 (v2.1) | Web Worker para parseo XML grande (`B-03`). | `EVALUAR` | — |
| `F5-D2` | Fase 5 (v2.1) | Decisión de producto sobre `admin_credit_30_days` en cuentas `suspended` (`A-03`). | `EVALUAR` | — |
