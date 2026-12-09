# Estudio de Monetización, Unit Economics y Van Westendorp — Camelot PWA v2.0

**Fecha:** 2026-12-09
**Entregable:** F1-01 (Fase 1 · Monetización y GTM)
**Restricciones arquitectónicas base:** INV-1 (privacidad total sin salida de audio/librerías), INV-3 (operación 100 % offline-first desde Service Worker), acceso 1 PC + 1 Móvil con traspaso local `.camelot.json` (< 250 KB) y exclusión de almacenamiento de audio en la nube o apps nativas separadas antes de validar ingresos con la PWA.

---

## 1. Benchmark de Mercado (Precios Vigentes y Modelos)

| Referente | Modelo de negocio | Precios vigentes | Qué incluye / Restricciones clave |
| :--- | :--- | :--- | :--- |
| **Mixed In Key 11** (Standard y Pro) | **Pago único** (sin suscripción) | **Standard:** $58 USD / €58 (hasta $40 en Black Friday).<br>**Pro:** $99 USD / €99 (hasta $49 en Black Friday). *(Ya comercializan también Mixed In Key 12 Pro).* | **Standard:** Detección de Key (Camelot), BPM, energía, 8 cue points, tags.<br>**Pro:** Añade 2 decks, sugerencias de mashups/transiciones, separación de stems y pitch shifting. Sin prueba gratuita (garantía de devolución de 30 días). |
| **Lexicon DJ** | **Freemium + Suscripción o Lifetime** | **Free:** $0.<br>**Essential:** $10,49/mes o **$249 Lifetime**.<br>**Ultimate:** $20,99/mes o **$499 Lifetime**.<br>**Add-on Cloud ilimitado:** +$29/mes. | **Free:** Conversión de librerías entre 6 apps DJ (gratuita desde v1.9.0).<br>**Essential:** Edición de tags/playlists, app móvil iOS/Android, 1.000 tracks en nube.<br>**Ultimate:** Auto-cues, duplicados, Watch Folder, 10.000 tracks en nube. |
| **DJ.Studio** | **Híbrido: Licencia perpetua + 12 meses de updates** (o suscripción) | **Perpetua:** $99 (Studio) a $209 USD (Ultimate; Pro+Stems ~$149 en oferta / $277 lista).<br>**Renovación updates:** $49/año opcional.<br>**Suscripción Pro+Stems:** $29/mes. | La licencia perpetua sigue funcionando indefinidamente tras el año 1, aunque nuevas versiones requieren renovar el paquete de updates. Prueba gratuita de 7 días. |
| **Vibes DJ** (`vibesdj.io`) | **Pago único** (100 % offline, sin cuenta) | **$49 USD** (primeras 250 licencias) / **$79 USD** precio regular. | Etiquetado por *mood*/energía con IA local en dispositivo, canvas visual de sets y exportación a Rekordbox, Serato, Traktor y Engine DJ. Prueba de 14 días. |
| **Ora DJ** | **Freemium + Suscripción anual + Add-on Cloud** | **Ora Free:** $0.<br>**Ora+:** $59 / €59 al año.<br>**Ora Cloud Library:** $9,95 / €9,95 al mes (o desde €8,29/mes). | **Free:** Librería, set planning, mezcla en vivo, export USB, móvil limitado a 25 tracks por Wi-Fi.<br>**Ora+:** Grabación de sets, Live Stems, reparación de metadatos y móvil ilimitado por Wi-Fi.<br>**Cloud Library:** Streaming de hasta 10.000 tracks al móvil. |
| **SetFlow** | **Suscripción + Pase puntual 72 h** (sin licencia perpetua) | **Prueba:** 7 días gratis (3 sets).<br>**Hobby:** £2,99/mes.<br>**Pro:** £4,99/mes o £2,49/mes anual (£29,88/año).<br>**Weekend Pass:** £2,99–£3,99 por 72 h (sin renovación). | Generador de playlists armónicas y curvas de energía desde XML/NML/Serato. No renderiza audio ni escribe cue points. |
| **EarMaster** | **Dual: Suscripción multiplataforma vs. Perpetua por plataforma** | **Free:** $0 (básico).<br>**All Access (suscripción):** $3,65/mes (facturado anual) o **Pase 1 año** sin renovación ($49,95).<br>**EarMaster Pro 7 (perpetua):** $59,95 pago único. | **All Access:** Acceso simultáneo en Windows, Mac, iOS y Android con sincronización de progreso en nube.<br>**Pro 7:** Licencia permanente ligada a **una sola plataforma** (escritorio o compra in-app separada en móvil). |

### Principales quejas reales de los DJs sobre precios y suscripciones
- **Fatiga de suscripción y "alquiler eterno":** Rechazo explícito a cuotas mensuales por utilidades locales que no consumen infraestructura continua; muchos usuarios se suscribían un mes al año para limpiar su librería y cancelaban de inmediato.
- **Bloqueos detrás de *paywalls* (*feature gating* agresivo):** Malestar cuando funciones básicas de flujo de trabajo quedan atadas a suscripciones mensuales o paquetes "todo o nada".
- **Desconfianza ante renovaciones anuales obligatorias en licencias "perpetuas":** Críticas al reloj anual de actualizaciones frente a pagar solo cuando existe una versión mayor real.
- **Costos ocultos por almacenamiento en nube / formatos lossless:** Límites de tracks o GB en servicios cloud que encarecen la factura sin aportar valor si el DJ gestiona sus archivos localmente.
- **Riesgo de dependencia de red y terceros en cabina:** Rechazo a flujos que puedan bloquear al DJ en vivo si falla internet o cambian condiciones de terceros.

---

## 2. Unit Economics Estimados (Camelot PWA v2.0)

### Estructura de costos reales
- **Cloudflare Pages (Frontend PWA / Assets estáticos):** **$0/mes** (solicitudes estáticas y ancho de banda ilimitados).
- **Supabase (Auth, Postgres RLS, Producción + Staging):** **$35/mes fijos** (Supabase Pro $25/mes con 100.000 MAU incluidos, 8 GB DB, 250–500 GB egress + $10/mes por segunda instancia Micro para Staging). Costo variable por usuario adicional prácticamente **$0** hasta 100.000 MAU (incluso con sync en v2.1 de `.camelot.json < 250 KB`, 10 syncs/mes = 2,5 MB/mes por usuario).
- **Pasarela de pagos (supuesto conservador):**
  - **Stripe directo:** ~3,9 % + $0,30 por cobro.
  - **Merchant of Record (Paddle / LemonSqueezy):** ~5,0 % + $0,50 por cobro.

### Comparativa de Margen Bruto (precios ilustrativos previos a Van Westendorp)
*(Horizonte de cálculo: 24 meses para pago único; 12 meses para pase anual y suscripción mensual).*

| Modelo (Precio ilustrativo) | Ingreso bruto | Costo pasarela (Stripe / MoR) | Costo infra (500 usuarios pagos) | Costo infra (2.000 usuarios pagos) | Margen bruto (500 usuarios) | Margen bruto (2.000 usuarios) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Pago único** ($49 USD, 24 m) | $49,00 | $2,21 / $2,95 | $1,68 ($0,07/mes) | $0,42 ($0,0175/mes) | **92,1 %** (Stripe) / **90,6 %** (MoR) | **94,6 %** (Stripe) / **93,1 %** (MoR) |
| **Pase anual** ($39 USD/año, 12 m) | $39,00 | $1,82 / $2,45 | $0,84 ($0,07/mes) | $0,21 ($0,0175/mes) | **93,2 %** (Stripe) / **91,6 %** (MoR) | **94,8 %** (Stripe) / **93,2 %** (MoR) |
| **Suscripción mensual** ($6 USD/mes, 12 m) | $72,00 | $6,41 / $9,60 | $0,84 ($0,07/mes) | $0,21 ($0,0175/mes) | **89,9 %** (Stripe) / **85,5 %** (MoR) | **90,8 %** (Stripe) / **86,4 %** (MoR) |

**Conclusiones financieras:**
1. Los $35/mes fijos de infraestructura se cubren con **1 solo pase/licencia al mes** o **6 suscriptores mensuales**.
2. Cobrar $6/mes genera 12 comisiones fijas al año, reduciendo el margen bruto entre **3 y 8 puntos porcentuales** frente al pase anual o pago único, además de aumentar el *churn* involuntario y la fricción por fatiga de suscripción.
3. Gracias a **INV-1** e **INV-3**, Camelot PWA v2.0 puede ofrecer pago único o pase anual con márgenes brutos **> 90 %**.

---

## 3. Tres Hipótesis de Empaquetado

| Capa / Versión | Capacidades incluidas | Hipótesis A: Pago Único | Hipótesis B: Pase Anual Simple | Hipótesis C: Modelo Híbrido |
| :--- | :--- | :--- | :--- | :--- |
| **Free** *(Gancho sin fricción)* | Rueda Camelot interactiva, consulta básica de compatibilidad armónica y vista previa de teoría esencial (sin ingesta masiva ni Crate completo). | **$0** (1 dispositivo). | **$0** (1 dispositivo). | **$0** (1 dispositivo). |
| **Pro v2.0 (MVP)** *(Offline, 1 PC + 1 Móvil)* | Modo Cabina OLED 375 px (< 2 s, WakeLock, rescate en 3 pasos) + Modo Estudio (Berklee/ABRSM/ITPRA + 6 señales de *crowdreading*) + Parser Universal Offline (Rekordbox/Traktor/VDJ/Serato/Engine) + Mesa Crate + 1 PC + 1 Móvil con `.camelot.json` (< 250 KB). | **Licencia Perpetua v2.x** *(pago único)*: incluye v2.0 y correcciones menores (`2.0.x`). | **Pase Anual v2** *(12 meses)*: incluye v2.0 + mejoras del año vigente (sin renovación sorpresa). | **Licencia Base v2.0** *(pago único)*: desbloquea para siempre el uso offline en 1 PC + 1 Móvil. |
| **Expansión v2.1** *(SHOULD)* | Sync automático en la nube PC ↔ Móvil (< 250 KB), Google OAuth (1 PC + 1 Móvil), Generador de Puentes Creativos y traducción EN extensa. | **Incluida gratis** como actualización v2.x para compradores iniciales. | **Incluida automáticamente** dentro del Pase Anual activo. | **Incluida durante los primeros 12 meses** (o mediante pase opcional de actualizaciones). |
| **Expansión v2.5** *(COULD)* | Laboratorio Auditivo Offline con Web Audio API (Berklee/ABRSM y oído funcional Benbassat). | **Upgrade opcional o versión mayor (v3 / Pro+)** de pago único separado. | **Incluida en el Pase Anual** (incentivo de renovación). | **Add-on "Academia / Ear Lab"** (pago único modular o incluido en pase anual de actualizaciones). |

---

## 4. Segmentos Objetivo y Tamaño de Muestra

- **Segmento A — DJ en formación / Bedroom / Eventos privados:** Mezcla en casa, streams o eventos sociales (6 meses a 3 años de experiencia). Dolor principal: rigidez en la Rueda Camelot, dificultad para cambiar de energía sin chocar armónicamente y necesidad de criterio auditivo (**Modo Estudio** / futuro **Laboratorio Auditivo**).
- **Segmento B — DJ Residente / Club / Profesional activo:** Toca semanalmente en cabinas oscuras sin Wi-Fi fiable con librerías de 1.500–10.000+ tracks. Dolor principal: rescate rápido en **< 2 segundos** en móvil sin deslumbrar (**Modo Cabina OLED**) y rechazo total a subir librerías o depender de la nube (**INV-1 / INV-3**).
- **Muestra mínima:** **15 a 25 DJs en total** (idealmente **10–12 por segmento**, mínimo absoluto **8 por segmento**).
- **Regla de limpieza de datos:** Descartar respuestas que violen `Demasiado barato < Barato < Caro < Demasiado caro` o tiempos de respuesta menores a 45 segundos.

---

## 5. Guion de Entrevista (5 minutos) + Encuesta Van Westendorp (ES / EN)

### A. Guion de Entrevista de Descubrimiento (5 min)
1. **0:00 – 0:45 | Contexto:** *"Hola [Nombre], estoy validando una herramienta offline para DJs enfocada en narrativa armónica y decisiones en cabina. No te voy a vender nada hoy; solo quiero entender cómo preparas tus sets y qué te frustra. ¿Qué software usas principalmente y cuántas veces al mes tocas en vivo o grabas?"*
2. **0:45 – 2:15 | Dolor en preparación (Modo Estudio / Crate):** *"Cuando armas una playlist o Crate nuevo, ¿cómo decides qué track va después de otro más allá del BPM? ¿Te ha pasado quedarte encerrado en una misma tonalidad o no saber cómo dar un giro de energía sin que suene forzado?"*
3. **2:15 – 3:45 | Dolor en cabina (Modo Cabina / Offline / Privacidad):** *"En vivo, cuando la pista no responde como esperabas o tienes que improvisar un rescate rápido, ¿qué miras primero? ¿Qué tan cómodo te sientes usando herramientas en tu teléfono en cabina con poca luz y sin señal estable? ¿Qué opinas de herramientas que te piden subir tu librería o archivos de audio a la nube?"*
4. **3:45 – 5:00 | Disposición de pago:** *"¿Qué herramientas de preparación DJ pagas hoy (o dejaste de pagar) y qué es lo que más te molesta de cómo te cobran?"* *(Cierre: enviar enlace de 2 minutos para completar los 4 precios).*

### B. Encuesta Van Westendorp Bilingüe (ES / EN)

#### Sección 1: Perfil / Respondent Profile
**P1. ¿Cuál describe mejor tu perfil actual como DJ? / Which best describes your current DJ profile?**
- DJ en formación / Bedroom DJ (toco en casa, streams o práctica) / *Bedroom / Learning DJ (home, streams, practice)*
- DJ de eventos privados / Móvil (bodas, fiestas corporativas) / *Mobile / Event DJ (weddings, private parties)*
- DJ Residente / Club / Festival (cabinas en vivo de forma regular) / *Resident / Club / Festival DJ (regular live booths)*

**P2. ¿Qué software de DJ usas principalmente? / Which DJ software do you primarily use?**
- Rekordbox | Serato DJ | Traktor Pro | VirtualDJ | Engine DJ | Otro / *Other*

#### Sección 2: Descripción de Valor / Product Value Concept
> **Español:** **Camelot PWA v2.0** es un copiloto armónico y de criterio musical **100 % offline-first** para DJs (funciona sin internet desde tu navegador en **1 PC + 1 Móvil**):
> * **Privacidad total:** Tus archivos XML/NML/CSV y tu audio **nunca salen de tu dispositivo** (sin nube obligatoria).
> * **Modo Estudio (PC):** Importa tu librería en menos de medio segundo y trabaja en la mesa **Crate** con **6 intenciones emocionales**, **Rupturas Seguras** (cómo romper la rueda Camelot sin choques de graves) y radiografía tonal.
> * **Modo Cabina (Móvil):** Pantalla negro puro OLED legible en **menos de 2 segundos** en cabinas oscuras, sin señal, con rescate en 3 pasos y traspaso local instantáneo PC ↔ Móvil.
> *(Evaluamos el **Pago Único** por la licencia de **Camelot PWA v2.0** para **1 PC + 1 Móvil**, sin suscripción mensual).*
>
> **English:** **Camelot PWA v2.0** is a **100% offline-first** harmonic narrative and musical judgment copilot for DJs (runs without internet in your browser across **1 PC + 1 Mobile**):
> * **Total privacy:** Your XML/NML/CSV library and audio files **never leave your device** (no mandatory cloud).
> * **Studio Mode (Desktop):** Parse your library in under half a second and use the **Crate** workspace with **6 emotional intentions**, **Safe Rule-Breaks** (breaking Camelot rules safely without low-end clashes), and playlist tonal health.
> * **Booth Mode (Mobile):** Pure OLED black interface readable in **under 2 seconds** in dark booths with zero signal, 3-step rescue, and instant local PC ↔ Mobile handoff.
> *(We are evaluating a **One-Time Payment** for the **Camelot PWA v2.0** license on **1 PC + 1 Mobile**, with no monthly subscription).*

#### Sección 3: Las 4 Preguntas Estándar de Van Westendorp (en USD, campo numérico)
- **P3 (Demasiado barato / Too Cheap):**
  - **ES:** ¿A qué precio (en USD, pago único) te parecería **tan barato** que dudarías de su calidad o fiabilidad en cabina?
  - **EN:** At what price (in USD, one-time payment) would you consider this product to be priced **so low** that you would feel the quality or booth reliability couldn't be very good?
- **P4 (Barato / Bargain):**
  - **ES:** ¿A qué precio (en USD, pago único) te parecería una **ganga** o una excelente relación calidad-precio?
  - **EN:** At what price (in USD, one-time payment) would you consider this product to be a **bargain**—a great buy for the money?
- **P5 (Caro / Expensive):**
  - **ES:** ¿A qué precio (en USD, pago único) empezaría a parecerte **caro**, de modo que tendrías que pensarlo, aunque no lo descartarías por completo?
  - **EN:** At what price (in USD, one-time payment) would you consider this product starting to get **expensive**, so that it is not out of the question, but you would have to give some thought to buying it?
- **P6 (Demasiado caro / Too Expensive):**
  - **ES:** ¿A qué precio (en USD, pago único) te parecería **tan caro** que definitivamente no lo comprarías?
  - **EN:** At what price (in USD, one-time payment) would you consider this product to be **so expensive** that you would not consider buying it?

#### Sección 4: Preferencia de Modelo de Cobro / Payment Model Preference
**P7. Pensando en futuras expansiones (como sincronización automática en la nube PC ↔ Móvil o Laboratorio Auditivo interactivo), ¿qué modelo de pago preferirías? / Thinking about future expansions (such as automatic PC ↔ Mobile cloud sync or an interactive Ear Training Lab), which payment model would you prefer?**
- **Pago único** por v2.0 (y pagar aparte solo si sale una versión mayor nueva que me interese) / *One-time payment for v2.0 (pay separately only for a major new version I want)*
- **Pase Anual simple** que incluya todas las actualizaciones y nuevas funciones del año / *Simple Annual Pass including all updates and new features for the year*
- **Modelo Híbrido:** licencia base v2.0 perpetua + pase opcional para actualizaciones y Academia auditiva / *Hybrid Model: perpetual v2.0 base license + optional pass for updates and Ear Lab*
