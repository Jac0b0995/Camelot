# 00-CHARTER · Camelot PWA v2.0 (Fuente Única de Verdad)

## 1. Visión y Propuesta de Valor
- **Producto:** Copiloto profesional offline-first (`ES` / `EN`) de narrativa armónica, lectura de pista (*crowdreading*) y criterio auditivo para DJs.
- **Filosofía:** La teoría musical es gravedad, no cárcel. No generamos rutas cerradas ni etiquetamos canciones como "tristes/felices" de forma rígida; enseñamos direcciones de movimiento armónico, física acústica (graves bajo 250 Hz, fraseo 8/16/32 compases) y técnicas seguras para romper reglas.
- **Dos Modos de Operación:**
  - **Modo Cabina (Club / Móvil 375 px):** Tema negro puro OLED, regla de 3 datos legibles en menos de 2 segundos, Wake Lock progresivo y rescate en 3 pasos.
  - **Modo Estudio (Casa / Escritorio):** Análisis profundo (Berklee/ABRSM/ITPRA), ingesta de librería universal, edición local de Key/Roles y entrenamiento auditivo.

## 2. Invariantes de Ingeniería (No Negociables)
- **INV-1 (Privacidad Total):** Ningún archivo XML/NML/CSV ni audio del usuario sale jamás de su dispositivo hacia servidores.
- **INV-2 (Cero Dependencias Innecesarias):** Usar APIs nativas del navegador (`DOMParser`, `IndexedDB`, `Web Audio API`, `WakeLock`).
- **INV-3 (Offline-First Real):** La app y todas sus vistas lazy deben operar 100 % sin red desde el Service Worker; ningún cambio de sesión puede bloquear al DJ en cabina sin señal.
- **INV-4 a INV-7:** Motores teóricos puros desacoplados de UI, tests unitarios obligatorios en Vitest, contraste AA mínimo y verificación completa (`npm run verify`) antes de cada commit.

## 3. Estándares Profesionales Obligatorios
- **Requisitos (`ISO/IEC/IEEE 29148`):** Criterios de aceptación medibles; prohibidos adjetivos ambiguos.
- **Calidad (`ISO/IEC 25010:2023`):** Fiabilidad offline, usabilidad en baja luz, seguridad RLS y compatibilidad multi-software.
- **Seguridad (`OWASP ASVS 5.0`):** Sanitización estricta de XML/CSV/JSON externos (V1/V5), tokens y slots seguros (V7/V9/V10) y logs libres de PII en `client_errors` (V16).
- **Accesibilidad (`W3C WCAG 2.2 AA`):** Contraste AA en tema OLED, objetivos táctiles cómodos y regiones `aria-live` para estados.
- **Rendimiento (`Core Web Vitals`):** `INP` menor o igual a 200 ms (parseo XML sin congelar UI), `CLS` menor o igual a 0,1.
- **Git:** Conventional Commits (`feat:`, `fix:`, `perf:`, `docs:`, `chore:`) + `SemVer`.

## 4. Protocolo Anti-Alucinación (Gemini + Claude Code)
1. Nunca inventar nombres de archivos, funciones, columnas SQL ni propiedades que no estén en el repo o en los documentos adjuntos.
2. Si falta contexto real de código o datos de mercado, detenerse y solicitar el archivo o ejecutar búsqueda antes de proponer.
3. Gemini diseña, investiga, audita planes y redacta prompts; Claude Code inspecciona el repo real, ejecuta olas pequeñas y valida con `npm run verify`.
