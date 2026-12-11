# 03-ADRS-LOG · Registro de Decisiones de Arquitectura (v2.0)

## ADR-001 · Internacionalización Ligera (`ES` / `EN`)
- **Decisión:** Implementar diccionario tipado propio (`src/i18n/es.ts` y `en.ts`) con hook `useT()` y persistencia de idioma local, manteniendo `0` dependencias externas (`INV-2`).
- **Consecuencia:** Bundle mínimo y soporte inmediato para mercado global en UI y Cabina.

## ADR-002 · Ingesta Multi-Software y Persistencia Local (Cierra Clavos 1, 2, 3 y 5)
- **Decisión:** Normalizar 4 formatos hacia un modelo único `CrateTrack` (`{ id, title, artist, bpm, camelotId, rawKey, playlist, role, comments }`):
  1. **Rekordbox (`rekordbox.xml`):** Nodo `<DJ_PLAYLISTS>`, atributos `AverageBpm` y `Tonality`.
  2. **Traktor (`collection.nml`):** Nodo `<NML>`, soporte de clave entera `0–23` y Open Key (`1m–12d`).
  3. **VirtualDJ (`database.xml`):** Nodo `<VirtualDJ_Database>`, conversión obligatoria `bpm = 60 / Number(Scan.Bpm)`.
  4. **CSV Universal (Serato History / Engine DJ):** Mapeo flexible requiriendo solo `Title` + (`Key` o `BPM`), tolerando ausencia de `Rating`/`Comments`.
- **Seguridad y Almacenamiento:** Sanitizar todo texto externo (OWASP ASVS 5.0 V1/V5) antes de renderizar. Persistir en `IndexedDB` + exportación `.camelot.json` (< 250 KB). En iOS navegador, mostrar banner recomendando *"Añadir a Pantalla de Inicio"* para eximir la PWA de la purga Safari ITP de 7 días.
- **Nota de implementación (F3-01):** el parseo XML/CSV usa `xmlLite.ts`/`csvLite.ts` propios (0 dependencias, sin `DOMParser`), idénticos en navegador y en Vitest `node`. `playlist` se modela como `string[]` para soportar varias playlists por pista sin duplicar pistas.

## ADR-003 · Control `1 PC + 1 Móvil` Compatible con Offline (`INV-3`) (Cierra Clavo 6a)
- **Decisión:** Evitar bloqueo por relevo manual en vivo. Usar tabla `device_slots` en Supabase con máximo `1` slot `desktop` y `1` slot `mobile` por usuario, con autoservicio de reemplazo limitado (máx. 2 cambios cada 30 días).
- **Regla Offline (`INV-3`):** Cuando `navigator.onLine === false`, `AuthGate` confía en la sesión local persistida sin expulsar al usuario. La verificación/registro de slot ocurre únicamente cuando hay conectividad.

## ADR-004 · Ergonomía de Cabina y Screen Wake Lock (Cierra Clavo 4)
- **Decisión:** Tema negro puro OLED en Modo Cabina + `navigator.wakeLock.request('screen')` como mejora progresiva envuelta en `try/catch`, re-solicitada en `visibilitychange` y con indicador visual de estado (soporte iOS 18.4+ y fallbacks seguros).

## ADR-005 · Reporte de Errores sin PII y Auditoría Inmutable de Acciones Admin (F4-02)
- **Decisión (errores):** `ErrorBoundary` → `errorReportService` → RPC `log_client_error` (`SECURITY DEFINER`, `user_id = auth.uid()`, sin `INSERT` directo, límite silencioso 10/h por usuario y 60/h anónimos). Saneo en cliente (URLs, rutas de chunks, emails y tokens eliminados; `userAgent` reducido a familia; `route` = solo `pathname`) y en servidor (`CHECK` de longitud, `route !~ '[?#]'`). La UI muestra mensajes i18n limpios, nunca `error.message`.
- **Regla Offline (`INV-3`):** el reporte nunca lanza ni bloquea la sesión; sin red o ante fallo se encola (máx. 10, `localStorage` con respaldo en memoria) y se vacía al evento `online` con un único vaciado a la vez.
- **Decisión (auditoría):** `admin_actions` es de solo lectura para el Admin y solo la escriben, en la misma transacción, las RPC `admin_credit_30_days`, `admin_set_access`, `admin_reset_devices` y `admin_set_whatsapp`. Sin PII (el WhatsApp se audita solo como `configured: bool`). `authService` ya no hace `UPDATE`/`DELETE` directos y sus errores no exponen texto interno (`INV-6`).
- **Consecuencia:** el Panel Admin exige la migración `004` en cada entorno antes de desplegar; `supabase/config.toml` es solo para desarrollo local (sin refs remotos ni claves).
