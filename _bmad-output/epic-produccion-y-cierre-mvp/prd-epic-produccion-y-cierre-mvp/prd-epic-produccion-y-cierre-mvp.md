---
title: "Epic PRD: Solidez de producción y cierre del MVP"
template: prd-epic
label: "Epic PRD"
version: 1.0.0
description: "Red de seguridad (tests y CI), actualización iOS, keepalive de Supabase, Progresiones, Perfil DJ y gobierno BMAD para cerrar el MVP de Camelot."
agents: [bmad-agent-po]
status: draft
created: "2026-12-06"
updated: "2026-12-06"
sources:
  - CLAUDE.md
  - docs/documento_maestro_caso_de_negocio_y_arquitectura.md
  - docs/release-v1.0.0-cicd.md
  - _bmad-output/deferred-work.md
  - _bmad-output/epic-admin-panel-mvp/retrospective.md
---

# Epic PRD: Solidez de producción y cierre del MVP

## Table of Contents

- [Context](#context)
- [Invariants](#invariants)
- [Journeys and flows](#journeys-and-flows)
- [Requirements](#requirements)
- [Rules, edge cases and failure modes](#rules-edge-cases-and-failure-modes)
- [Instrumentation](#instrumentation)
- [Seams](#seams)
- [Product specifics](#product-specifics)
- [Changes to the parent](#changes-to-the-parent)
- [Chunky story slice map](#chunky-story-slice-map)
- [Open questions](#open-questions)

## Context

**Problema.** `v1.0.0` está en producción, pero: no hay tests ni CI, y `deploy.yml` publica cualquier `push` a `main` aunque esté roto; en iOS la PWA instalada rara vez se abre en frío, así que una versión nueva puede tardar días en llegar; Supabase Free se pausa tras 7 días sin tráfico (R-06); faltan el módulo de 8 progresiones (RF-13) y el Perfil DJ de la Ola 4; el número de WhatsApp solo se edita en Supabase; y la documentación de gobierno quedó desactualizada.

**Quién lo tiene.** El Admin (dueño) y los DJ que usan la PWA en cabina.

**Objetivo.** Producción estable y verificable, MVP completo según el Documento Maestro.

**Criterio de éxito.** El guion de la sección [Instrumentation](#instrumentation) pasa completo y CI queda en verde.

**Nombres compartidos.**

| Nombre | Significado |
|---|---|
| CI gate | Workflow `ci.yml` que debe pasar antes de desplegar |
| Pase offline | Autorización local de 8 h gestionada por `offlineGuard` |
| Keepalive | Consulta semanal para evitar la pausa de Supabase |
| Progresión | Una de las 8 entradas de `data/progressions.ts` |

**Fuera de alcance.** Google OAuth (`RF-01`, diferido); Staging, Sentry y `client_errors` (Epic 3); `wrangler.toml`/`wrangler.jsonc`; reconectar Git en Cloudflare; pasarela de pagos; router.

## Invariants

- **INV-1** Sin correos ni teléfonos del Admin en `src/`.
- **INV-2** La base de datos rechaza cambios de rol, estado, vencimiento, última acreditación y `app_settings` de cuentas no admin.
- **INV-3** Actualizar la app no cierra la sesión de Supabase ni borra el pase offline.
- **INV-4** Free no vence (heredada).
- **INV-5** Sin registro de pagos (heredada).
- **INV-6** Sin `sb_secret_...`, tokens ni datos de usuarios en cliente, repo o logs de CI; solo `sb_publishable_...`.
- **INV-7** `deploy.yml` no publica un build que no pasó CI.

## Journeys and flows

### UJ-1 — Un cambio roto no llega a producción
1. El Admin abre un PR con un error de tipos o un test roto.
2. `ci.yml` falla y el PR muestra la X roja (REQ-04).
3. Al corregirlo, CI pasa y el merge a `main` despliega (REQ-05).

### UJ-2 — Una DJ en iPhone recibe la versión nueva
1. Se publica `v1.0.1`; Ana tiene la PWA instalada y la abre al día siguiente.
2. La app comprueba actualizaciones al volver a primer plano (REQ-08) y ve «Nueva versión disponible» (REQ-09).
3. Pulsa recargar; sigue con su sesión y su pase offline (REQ-10).

### UJ-3 — Supabase no se duerme
1. Cada semana el keepalive consulta Supabase (REQ-11).
2. Si no responde, la ejecución queda en rojo y el Admin recibe el aviso de GitHub (REQ-12), sin datos sensibles en el log (REQ-13).

### UJ-4 — Un DJ prepara su set con una progresión
1. Abre la pestaña Progresiones, filtra por dificultad (REQ-14, REQ-15).
2. Ve la curva de energía (REQ-16) y toca un paso.
3. La app salta a la Rueda con esa tonalidad activa (REQ-17).

### UJ-5 — Perfil y contacto
1. Un DJ Pago abre su Perfil: plan, vencimiento, dispositivo, WhatsApp y cerrar sesión (REQ-19 a REQ-22).
2. El Admin cambia su WhatsApp desde el panel (REQ-23); el botón del DJ usa el número nuevo.

### Diferencias por tipo de cuenta (Perfil DJ)

| Dato | Admin | Free | Pago | Pendiente / Suspendida |
|---|---|---|---|---|
| Tipo de plan | Sí | Sí | Sí | n/a (bloqueadas) |
| Vencimiento | No | No | Sí | n/a |
| Dispositivo | No aplica | Sí | Sí | n/a |
| Editar WhatsApp | Sí | No | No | No |

## Requirements

### S1 — Red de seguridad
- **REQ-01 — Suite unitaria:** La suite `vitest` deberá cubrir `renewal`, `accessPolicy` y `offlineGuard` y ejecutarse con `npm test`.
- **REQ-02 — Script RLS:** El repositorio deberá incluir un script SQL reproducible que pruebe intentos de escalada de privilegios y la protección de campos sensibles en `profiles` y `app_settings`.
- **REQ-03 — Resultado RLS legible:** El script SQL deberá informar por caso si el servidor rechazó o permitió el intento.
- **REQ-04 — CI en cada cambio:** Cuando hay `push` o `pull_request`, `ci.yml` deberá ejecutar `tsc`, `eslint`, `build` y `test`, y fallar si alguno falla.
- **REQ-05 — Gate de despliegue:** SI CI falla, ENTONCES `deploy.yml` no deberá publicar en Cloudflare.
- **REQ-06 — Instalación reproducible:** Los workflows deberán instalar con `npm ci` en Node 20, y el `README.md` deberá indicar la misma versión.

### S2 — Service Worker en iOS
- **REQ-07 — Chequeo periódico:** Mientras la app está abierta, `pwaService.ts` deberá ejecutar `registration.update()` cada 60 minutos.
- **REQ-08 — Chequeo al volver:** Cuando la app vuelve a primer plano (`visibilitychange`), deberá ejecutar `registration.update()`.
- **REQ-09 — Aviso no intrusivo:** Cuando hay una versión nueva lista, la app deberá mostrar un aviso «Nueva versión disponible» sin bloquear el contenido.
- **REQ-10 — Recarga segura:** Cuando el usuario acepta, la app deberá recargar conservando la sesión de Supabase y el pase offline.

### S3 — Keepalive
- **REQ-11 — Programación semanal:** Un workflow deberá ejecutarse cada semana y manualmente (`workflow_dispatch`) consultando un endpoint público ligero de Supabase con `VITE_SUPABASE_ANON_KEY`.
- **REQ-12 — Falla visible:** SI Supabase no responde o devuelve error, ENTONCES el workflow deberá terminar con código distinto de 0.
- **REQ-13 — Logs limpios:** El workflow no deberá imprimir claves, tokens ni datos de usuarios.

### S4 — Progresiones
- **REQ-14 — Pestaña:** La navegación principal deberá incluir la vista Progresiones con las 8 de `data/progressions.ts`.
- **REQ-15 — Filtros:** La vista deberá permitir filtrar por dificultad y mostrar duración y nivel de cada progresión.
- **REQ-16 — Curva SVG:** Cada progresión deberá mostrar su curva de energía en SVG legible en Dark y Light.
- **REQ-17 — Salto a la Rueda:** Cuando el usuario toca un paso, la app deberá abrir la Rueda con esa tonalidad de `keys24.ts` activa.
- **REQ-18 — Mobile-first:** La vista no deberá depender de `:hover` y deberá ser legible a 360 px.

### S5 — Perfil DJ y WhatsApp
- **REQ-19 — Vista Perfil:** La app deberá ofrecer una vista Perfil DJ accesible desde la navegación.
- **REQ-20 — Datos del perfil:** El Perfil deberá mostrar tipo de plan y estado del dispositivo vinculado.
- **REQ-21 — Vencimiento solo Pago:** El Perfil deberá mostrar la fecha de vencimiento únicamente en cuentas Pago.
- **REQ-22 — Contacto y salida:** El Perfil deberá incluir un botón de WhatsApp con `admin_whatsapp` y un botón de Cerrar sesión.
- **REQ-23 — Editar WhatsApp:** Mientras `role` sea `admin`, `AdminPanel.tsx` deberá permitir editar `app_settings.admin_whatsapp` con validación de formato.
- **REQ-24 — Protección en servidor:** SI una cuenta no admin intenta cambiar `app_settings`, ENTONCES la base de datos deberá rechazarlo (RLS), y `src/` no deberá contener números hardcodeados.

### S6 — Gobierno BMAD
- **REQ-25 — Epic 1 cerrado:** `tickets.toml` y cada `story-s*.md` del Epic 1 deberán reflejar `status: done`.
- **REQ-26 — Docs alineados:** `README.md` y la retrospectiva del Epic 1 deberán describir GitHub Actions y Node 20.
- **REQ-27 — Deuda al día:** `deferred-work.md` deberá reflejar RF-01 pausado, Staging y Sentry en Epic 3, y retirar lo ya resuelto.
- **REQ-28 — Plan técnico:** Las casillas completadas hasta `v1.0.0` en `docs/plan_de_acci_n_t_cnico_para_claude_vs_code_github.md` deberán estar marcadas.

## Rules, edge cases and failure modes

| Caso | Qué hace el producto |
|---|---|
| Test o lint falla en PR | CI rojo; no se despliega (REQ-04, REQ-05) |
| Push directo a `main` con CI roto | `deploy.yml` no publica (INV-7) |
| `registration.update()` sin red | Falla en silencio; reintenta en el siguiente ciclo |
| Recarga con pase offline vigente | El pase se conserva (INV-3) |
| Usuario ignora el aviso de versión | Sigue usando la versión actual; el aviso permanece |
| Keepalive con secreto ausente | Falla en rojo con mensaje genérico, sin imprimir valores |
| Progresión con tonalidad inexistente | Imposible: `progressions.ts` valida contra `keys24.ts` al cargar |
| `admin_whatsapp` vacío | El botón de WhatsApp se oculta o queda deshabilitado con mensaje |
| WhatsApp con formato inválido | El panel rechaza el guardado y muestra el error |
| Perfil de cuenta Free | Sin vencimiento (INV-4) |

## Instrumentation

Sin telemetría (Sentry/`client_errors` van al Epic 3). Medición: checks de CI y guion manual.

| # | Paso | Pasa si |
|---|---|---|
| 1 | `npm test` en local | Todos los tests en verde (REQ-01) |
| 2 | Ejecutar el script RLS en Supabase con cuenta no admin | Todos los intentos rechazados (REQ-02, REQ-03) |
| 3 | PR con un test roto a propósito | CI rojo y sin despliegue (REQ-04, REQ-05) |
| 4 | Publicar versión nueva y abrir PWA en iOS | Aviso y recarga con sesión intacta (REQ-07 a REQ-10) |
| 5 | Lanzar keepalive a mano | Verde; log sin secretos (REQ-11, REQ-13) |
| 6 | Keepalive con URL inválida (prueba en rama) | Rojo (REQ-12) |
| 7 | Progresiones a 360 px, Dark y Light | Filtros, curva y salto a la Rueda OK (REQ-14 a REQ-18) |
| 8 | Perfil con cuenta Free y Pago | Datos según tabla (REQ-19 a REQ-22) |
| 9 | Admin edita WhatsApp; cuenta no admin lo intenta | Admin guarda; no admin rechazada (REQ-23, REQ-24) |
| 10 | `tickets.py status` Epic 1 y revisión de docs | Todo `done` y alineado (REQ-25 a REQ-28) |

## Seams

| Otro lado | Qué necesita | Dueño | Si no está disponible |
|---|---|---|---|
| GitHub Actions | Ejecutar `ci.yml`, keepalive y `deploy.yml` | Admin del repo | Sin gate; despliegue manual con `workflow_dispatch` |
| Secretos del repo | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `CLOUDFLARE_*` | Admin del repo | Workflows fallan en rojo |
| Cloudflare Workers | Recibir `wrangler deploy` | Admin | Producción sigue en la versión anterior |
| Supabase (`profiles`, `app_settings`, RLS) | Políticas y script de pruebas | Admin del proyecto | Acción falla con error visible |
| `offlineGuard`, `authService`, `pwaService` | Servicios reutilizados por S2 y S5 | Este epic | n/a |

## Product specifics

**Guardrails de infraestructura (inamovibles).**
- Producción: Cloudflare Workers, desplegado por `.github/workflows/deploy.yml` (Node 20, `npm run build`, `npx wrangler deploy --name camelot-pwa --assets=./dist --compatibility-date=2026-12-05`). Git nativo de Cloudflare desconectado; sin `wrangler.toml`.
- Supabase `hgxrgjizrldrtfestrel`, esquemas `001` y `002`, invariantes INV-1..INV-5; solo `sb_publishable_...`.
- Terminal: Windows PowerShell 5, sin `&&`.
- `vitest` como `devDependency` autorizado por el PO para S1.

**Estrategia por historia.** S1 Alto/Plan A; S2 Medio/Plan B; S3 Bajo/Plan B; S4 Medio/Plan B; S5 Medio/Plan B; S6 Bajo/Plan B. Regla de la retro del Epic 1: riesgo alto → Plan A; bajo → Plan B con review rápido y status cerrado.

## Changes to the parent

Sin PRD padre. S6 autoriza modificar `README.md` y `docs/plan_de_acci_n_t_cnico_para_claude_vs_code_github.md` (decisión del PO, 2026-12-06). Este epic levanta los non-goals del Epic 1: framework de pruebas, cron, editar `admin_whatsapp`, Progresiones y Perfil DJ.

## Chunky story slice map

| Historia | Resultado | Viajes |
|---|---|---|
| **S1** Red de seguridad | Tests, script RLS, CI gate | UJ-1 |
| **S2** SW en iOS | Versiones nuevas llegan a iOS sin perder sesión | UJ-2 |
| **S3** Keepalive | Supabase no se pausa; fallas visibles | UJ-3 |
| **S4** Progresiones | Catálogo de 8 con curva y salto a la Rueda | UJ-4 |
| **S5** Perfil DJ y WhatsApp | Perfil y edición del contacto | UJ-5 |
| **S6** Gobierno BMAD | Documentación alineada y Epic 1 cerrado | — |

**Orden:** S1 → S2, S3, S4, S5 → S6.

### Matriz de cobertura

| Elemento | Historia |
|---|---|
| REQ-01 a REQ-06 | S1 |
| REQ-07 a REQ-10 | S2 |
| REQ-11 a REQ-13 | S3 |
| REQ-14 a REQ-18 | S4 |
| REQ-19 a REQ-24 | S5 |
| REQ-25 a REQ-28 | S6 |
| INV-2, INV-7 | S1 |
| INV-3 | S2 |
| INV-6 | S1, S3 |
| INV-1 | S4, S5 |

## Open questions

- **OQ-1 (Winston):** ¿`deploy.yml` espera a CI con `workflow_run` o se unifica en un solo workflow con `needs`? Debe cumplir INV-7 y mantener `workflow_dispatch`.
- **OQ-2 (Winston):** ¿Qué endpoint ligero usa el keepalive (p. ej. `/auth/v1/health` o REST de `app_settings` sin imprimir el cuerpo)?
- **OQ-3 (Winston):** `001` ya tiene política UPDATE solo-admin en `app_settings`; ¿hace falta migración `003` para validar el formato del número?
- **OQ-4 (Winston):** Estrategia del script RLS (SQL Editor con `set local role`/JWT simulado) y cómo documentarlo.
- **OQ-5 (S6):** Los `story-s*.md` y `tickets.toml` del Epic 1 no tienen campo `status`; el status vive en los `*-plan.md`. Definir si se usa `tickets.py mark` o se añade el campo.
