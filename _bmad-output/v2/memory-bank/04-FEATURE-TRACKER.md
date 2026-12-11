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
| `F4-02` | Fase 4 | `ErrorBoundary` → `client_errors` (RPC `log_client_error`, sin PII, cola offline) + acciones admin vía RPC auditadas (`admin_actions`) + `supabase/config.toml` local. Migración `004` y `admin_audit_check.sql` 37/37 OK en Staging; **pendiente de verificación manual en Staging y Producción** (migración 004 en Producción, smoke test post-deploy, login manual en ventana privada, acción admin auditada y error forzado) antes de sellar `VERIFICADO`. | `IMPLEMENTADO` | `4bfc717`, `3b0a45f`, `0449651` + commit `chore(supabase): agregar config.toml local y documentar F4-02` |
