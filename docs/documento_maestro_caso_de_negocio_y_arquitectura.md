# Documento Maestro: Plataforma Web/PWA de Armonía e Intención Musical para DJs

**Versión:** 1.0 (Aprobada para Producción MVP)  
**Metodología:** Análisis de Software 1 + Desarrollo Iterativo (Web MVP → App Nativa)  
**Roles de Operación:** Estrategia/Auditoría (Gemini) + Ejecución de Código (Claude en VS Code)  

---

## 1. Caso de Negocio y Propósito

### 1.1 Naturaleza del Proyecto
Emprendimiento comercial real, proyecto personal y pieza de portafolio profesional, impulsado desde la experiencia directa como DJ y validado inicialmente con una red cercana de DJs.

### 1.2 Problema Central y Propuesta de Valor
Las herramientas actuales (Rekordbox, Serato, Traktor, VirtualDJ, Mixed In Key) resuelven la compatibilidad armónica de manera **mecánica**, pero dejan un vacío en la intención artística y técnica en cabina.

Esta plataforma resuelve esa limitación permitiendo que el DJ seleccione la tonalidad actual y obtenga:
* **Composición teórica:** Equivalencias en múltiples sistemas, alteraciones y acordes base.
* **Intención emocional (*Mood*):** Adjetivos y sensaciones que transmite la tonalidad en la pista de baile.
* **Caminos armónicos con propósito:** Todos los movimientos posibles clasificados por impacto energético (`↑ Energía +`, `↔ Continuar`, `↓ Energía -`, `⚡ Salto`), explicando cómo transforma el ambiente de la pista.
* **Criterio técnico de cabina (EQ y Psicoacústica):** Recomendaciones prácticas sobre cómo mezclar frecuencias (ej. gestionar choques de brillos/melodías aprovechando compatibilidad en bajos y el *Sub-bass Sweet Spot* de 41 Hz – 55 Hz).

### 1.3 Modelo de Negocio y Sostenibilidad
* **Precio objetivo:** Suscripción mensual única de **$5.000 – $7.000 COP** (gestión de cobro manual por fuera de la plataforma vía WhatsApp/transferencia).
* **Control anti-cuentas compartidas:** Acceso restringido estrictamente a **1 dispositivo autorizado por cuenta**.
* **Cuentas Free:** Acceso gratuito sin límite de tiempo ni tope de cupos, asignado manualmente por el Administrador y separado visualmente en el panel.
* **Infraestructura de costo $0:** Operación sobre capas gratuitas (*Free Tiers*) y sin compra de dominio propio hasta que la tracción comercial lo justifique.
* **Criterio de éxito:** Autosostenibilidad financiera del producto a medida que crecen los usuarios, con potencial de rentabilidad adicional.

---

## 2. Usuarios Finales, Actores y Contexto de Uso

### 2.1 Perfil del Usuario Final
* **Público objetivo:** DJs de música electrónica (y otros géneros con enfoque armónico), desde principiantes que necesitan bases claras de teoría musical hasta intermedios/avanzados que desean romper el uso mecánico de la Rueda de Camelot.
* **Filosofía:** Guía creativa de apoyo que acompaña decisiones en estudio y cabina, nunca un manual rígido.

### 2.2 Contexto Operativo
* **Preproducción (Casa/Estudio):** Preparación de *setlists* y exploración de curvas emocionales desde computador o tablet.
* **Ejecución en vivo (Cabina):** Consulta rápida desde celular o tablet en entornos oscuros, con soporte **Offline-First** ante pérdida de señal en discotecas.

### 2.3 Actores y Permisos

| Actor | Funciones Principales | Reglas de Acceso |
| :--- | :--- | :--- |
| **Administrador (Admin)** | Visualizar listas separadas (`Pendientes`, `Pagos`, `Free`); aprobar cuentas como `Free` o `Pago (1 mes)`; suspender cuentas; ejecutar **Resetear dispositivo**; editar número de WhatsApp de contacto. | Acceso exclusivo protegido por rol en servidor (`RLS`). |
| **Usuario Final (DJ)** | Registrarse/iniciar sesión; usar la Rueda interactiva, selector de nomenclatura, tarjeta de tonalidad, progresiones emocionales y conmutador Dark/Light Mode. | Inicia en estado `Pendiente`. Bloqueo estricto a **1 dispositivo**. Operación offline máxima de **8 horas**. |

---

## 3. Especificación de Requisitos

### 3.1 Requisitos Funcionales (RF)

| ID | Módulo | Descripción | Prioridad |
| :--- | :--- | :--- | :--- |
| **RF-01** | Autenticación | Registro e inicio de sesión con **Google OAuth** o **Correo + Contraseña** (almacenada con *hashing* seguro). | Crítica |
| **RF-02** | Autenticación | Flujo de recuperación/restablecimiento de contraseña por correo electrónico. | Alta |
| **RF-03** | Aprobación | Toda cuenta nueva se crea en estado **`Pendiente`** y muestra pantalla de espera hasta aprobación manual del Admin. | Crítica |
| **RF-04** | Dispositivo Único | Al primer ingreso aprobado, vincular automáticamente el `device_id` del equipo actual a la cuenta. | Crítica |
| **RF-05** | Dispositivo Único | Bloquear el acceso si se intenta entrar desde un segundo dispositivo distinto al vinculado, mostrando contacto del Admin. | Crítica |
| **RF-06** | Offline (PWA) | Permitir operación completa sin internet hasta por **8 horas continuas** tras una validación en línea exitosa. | Crítica |
| **RF-07** | Offline (PWA) | Expirar el pase local al cumplirse las 8 horas sin conexión, exigiendo reconexión para revalidar la cuenta. | Crítica |
| **RF-08** | Membresías | Al activar plan **`Pago`**, registrar fecha de activación y fijar vencimiento automático a **1 mes (30 días)**. | Crítica |
| **RF-09** | Notificación 5 días | Si faltan **5 días o menos** para vencer una cuenta `Pago`, mostrar aviso persistente con tiempo restante y enlace directo a **WhatsApp del Admin**. | Crítica |
| **RF-10** | Rueda Interactiva | Rueda SVG táctil de **24 segmentos unificados** con **Vista Doble** por defecto (Camelot + Clásica completa con enarmónicos, ej. `2B · F#/Gb`). | Crítica |
| **RF-11** | Nomenclatura | Selector visible de software/nomenclatura: Vista Doble, Camelot (Rekordbox/Serato/VDJ), Open Key (Traktor) y Teoría Clásica. | Alta |
| **RF-12** | Ficha Única | Debajo de la rueda, mostrar únicamente la tarjeta de la tonalidad activa: nombre, alteraciones, *mood*, 4 caminos clicables (`↑`, `↔`, `↓`, `⚡`) y tips de mezcla/EQ. | Crítica |
| **RF-13** | Progresiones | Catálogo modular de **8 progresiones emocionales** con filtros, curva de energía SVG, duración, dificultad y salto directo a la rueda. | Alta |
| **RF-14** | Interfaz (UI) | Conmutador persistente de **Modo Oscuro** (cabina) y **Modo Claro** (estudio). | Media |
| **RF-15** | Panel Admin | Listas separadas para **`Pendientes`**, **`Pagos`** (con días restantes) y **`Free`**; botones para activar 1 mes, dar Free, suspender y **Resetear dispositivo**. | Crítica |

### 3.2 Reglas de Negocio (RN)
* **RN-01:** Cuentas `Free` ilimitadas en cantidad y vigencia, siempre separadas visualmente de las cuentas `Pago`.
* **RN-02:** Membresía `Pago` única de **30 días**. Vencida la fecha sin renovación, el acceso se bloquea automáticamente.
* **RN-03:** Vinculación estricta de **1 dispositivo (Opción A)**; solo el Admin puede liberar el dispositivo.
* **RN-04:** Límite offline estricto de **8 horas** para todos los usuarios (`Free` y `Pago`).
* **RN-05:** Base musical estandarizada exactamente a **24 tonalidades** (eliminando duplicados enarmónicos).
* **RN-06:** Cero pasarela de pagos en el MVP; cobros gestionados externamente por el Admin.
* **RN-07:** Principio de **Cero Datos Sensibles** (no se guardan contraseñas visibles, datos bancarios, cédulas ni identificadores de hardware/IMEI).

### 3.3 Requisitos No Funcionales (RNF)
* **RNF-01 (Paridad Web → App):** Diseño *App-First* (barra inferior en móvil, 2 columnas en PC/tablet) con capa de almacenamiento abstraída (`storageService.ts`) lista para empaquetar en Android/iOS con **Capacitor** sin reescribir la app.
* **RNF-02 (Rendimiento):** Respuesta de la rueda, nomenclatura y temas en **< 100 ms** (procesamiento local).
* **RNF-03 (Seguridad):** HTTPS obligatorio y **Row Level Security (RLS)** en PostgreSQL.
* **RNF-04 (Costo):** $0/mes en APIs, base de datos y hosting durante la fase MVP.

---

## 4. Matrices de Priorización (MoSCoW × Esfuerzo/Impacto)

### 4.1 Clasificación MoSCoW
* **Must Have:** Repo VS Code/GitHub, Supabase + RLS, `keys24.ts`, Rueda SVG Vista Doble, Tarjeta única + tips EQ, Selector nomenclatura, Auth Google/Correo, Estado `Pendiente`, Bloqueo 1 dispositivo, PWA Offline 8h, Membresía 1 mes + alerta 5 días WhatsApp, Panel Admin (3 listas + Reset).
* **Should Have:** Módulo 8 Progresiones + gráfico SVG, Dark/Light Mode, Layout adaptable + `storageService.ts`, Vista Perfil DJ, edición de WhatsApp desde Panel Admin.
* **Could Have:** Resaltado periférico en rueda, semáforo de vencimientos en Admin, guía rápida inicial.
* **Won't Have (Backlog):** Pasarela de pagos, catálogo completo desplegado de tarjetas, buscador/filtros de 20 subgéneros, importador XML, empaquetado nativo Capacitor (Etapa 3).

### 4.2 Orden de Ejecución (Cruce Estratégico)
1. **Ola 1 (Cimientos y Datos):** Repo + Supabase SQL/RLS + `keys24.ts` + `progressions.ts` + `storageService.ts`.
2. **Ola 2 (Núcleo Musical):** Rueda SVG 24 segmentos + Tarjeta única + Selector nomenclatura + Dark/Light Mode.
3. **Ola 3 (Seguridad y Cabina Offline):** Auth + Estado Pendiente + Bloqueo 1 dispositivo + PWA 8h + Alerta 5 días WhatsApp.
4. **Ola 4 (Operación y Lanzamiento):** Panel Admin (3 listas) + Módulo 8 Progresiones + Perfil DJ + Despliegue Cloudflare Pages.

---

## 5. Análisis de Mercado y Matriz de Riesgos

### 5.1 Diferenciación frente al Mercado
Frente a softwares mecánicos (Rekordbox/Serato), webs dependientes de internet (Tunebat), apps pensadas para instrumentistas (Oolimo) e imágenes estáticas de Camelot, este producto combina **interactividad offline de cabina + intención emocional + guía técnica de EQ + traducción multi-software**.

### 5.2 Matriz de Riesgos y Mitigación

| ID | Riesgo | Prob. | Impacto | Mitigación |
| :--- | :--- | :---: | :---: | :--- |
| **R-01** | Baja disposición a pagar si parece "otra rueda gratis". | Alta | Alto | Destacar valor diferencial (*mood*, tips EQ, curvas de set) y validar con beta-testers `Free`. |
| **R-02** | Safari iOS borra `localStorage` tras 7 días sin uso (falso bloqueo). | Alta | Alto | Usar `navigator.storage.persist()`, recomendar instalar PWA y ofrecer botón **Resetear dispositivo** en 1 clic. |
| **R-03** | Usuario atrasa el reloj del celular para burlar las 8h offline. | Media | Medio | Validar `hora_actual >= last_seen_at`; si retrocede, invalidar pase offline. |
| **R-04** | Textos dobles ilegibles en la rueda en pantallas de 360 px. | Alta | Alto | Tipografía condensada, radios optimizados y confirmación grande en el centro de la rueda. |
| **R-05** | Errores armónicos en los datos musicales. | Media | Crítico | Verificación matemática exacta de `keys24.ts` antes de programar la UI. |
| **R-06** | Pausa automática de Supabase Free tras 7 días sin tráfico. | Media | Alto | Ping semanal automatizado (GitHub Actions) o tráfico regular. |
| **R-07** | Cuello de botella en gestión manual por WhatsApp. | Media | Medio | Mensaje prellenado con correo del DJ + ordenamiento por vencimiento en Panel Admin. |
| **R-08** | Deriva de código al programar con IA. | Media | Alto | Archivo de reglas estrictas (`02_PLAN_DE_ACCION_CLAUDE.md`) y trabajo por ramas en GitHub. |

---

## 6. Bibliografía y Fuentes para Enriquecer el Contenido
* **Mezcla Armónica y Cabina:** *Harmonic Mixing Guide* (Mixed In Key / Yakov Vorobyev), *How to DJ Right* (Frank Broughton & Bill Brewster), *Rock the Dancefloor!* (Phil Morse).
* **Teoría Musical Electrónica:** *Music Theory for Computer Musicians* (Michael Hewitt), *Music Theory for Electronic Music Producers* (J. Anthony Allen), *The Secrets of Dance Music Production* (Attack Magazine).
* **Psicoacústica y Carácter Tonal:** *A History of Key Characteristics* (Rita Steblin / Christian Schubart) + criterio de club del **Sub-bass Sweet Spot (41–55 Hz: Em, Fm, F#m, Gm)**.   