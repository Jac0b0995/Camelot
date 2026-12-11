# 02-SCOPE-PRD · Alcance MVP v2.0 (ISO/IEC/IEEE 29148 + MoSCoW)

## MUST (Imprescindible para MVP v2.0)
- **REQ-01 (Rigor Teórico):** Calibrar `TheoryView` y `ActiveKeyCard` con funciones `ii`/`IV` vs. `iii`/`vi` (Berklee/ABRSM), menor natural vs. armónica, regla de Drop ITPRA, pitch `+7` pasos por `~6 %` sin Key Lock y tabla de 6 señales de *Crowdreading*.
- **REQ-02 (i18n ES/EN):** Diccionario nativo `0` dependencias (`src/i18n/es.ts`, `en.ts`) cubriendo 100 % de navegación, Rueda, Modo Cabina y Mesa `Crate`.
- **REQ-03 (Dualidad Cabina / Estudio):** Conmutador global `Cabina` ↔ `Estudio`. Modo Cabina en `375 px` debe mostrar tonalidad, intención y 1 acción física legibles en menos de 2 s con tema OLED y `WakeLock` progresivo.
- **REQ-04 (Parser Universal Offline):** Parseo en escritorio con `DOMParser` / CSV para Rekordbox XML, Traktor NML, VirtualDJ XML y CSV universal (Serato History / Engine DJ) en menos de 500 ms para 2.000 tracks (`INP` <= 200 ms), sanitizado según OWASP ASVS 5.0.
- **REQ-05 (Mesa Unificada Crate):** Track Ancla + 6 Intenciones con protocolo de Ruptura Segura + toggle `Esta playlist` ↔ `Toda la colección` + radiografía de saturación tonal y aviso de BPM `±6 %`.
- **REQ-06 (1 PC + 1 Móvil + Instantánea):** Control de slots (`1 desktop + 1 mobile`) con autoservicio y exportación/importación local `.camelot.json` (< 250 KB) en `IndexedDB` con aviso de instalación PWA en iOS.
- **REQ-07 (Blindaje Pre-Comercial):** Entorno Staging, `ErrorBoundary` conectado a `client_errors` (sin PII) y RPC `SECURITY DEFINER` con auditoría `admin_actions`.

## SHOULD (Ola v2.1 Post-MVP)
- Sync automático en la nube del índice compacto PC ↔ Móvil (< 250 KB).
- Google OAuth (`RF-01`) compatible con `1 PC + 1 Móvil`.
- Generador de Puentes Creativos (2–3 pasos sobre librería del DJ) y traducción EN de teoría extensa.
- Separación `manualChunks` (`vendor-supabase`) para estabilidad de caché entre despliegues. Bajar el chunk inicial bajo `500 kB` requiere además recortar submódulos no usados de Supabase en una ola posterior aprobada (hallazgo `B-01`; puede implicar tocar `package.json`).

## COULD (Expansión v2.5)
- Laboratorio Auditivo Offline con Web Audio API (audición desde voz grave Berklee/ABRSM y oído funcional Benbassat).
- Pruebas E2E Playwright en `375 px` + modo avión.

## WON'T (Descartado Deliberadamente)
- Subida o almacenamiento de archivos de audio (MP3/WAV) en la nube.
- Generador automático de sets cerrados de principio a fin.
- Apps nativas iOS/Android separadas antes de validar ingresos con la PWA.
