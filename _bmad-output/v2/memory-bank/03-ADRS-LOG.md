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
