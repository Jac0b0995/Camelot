---
type: retrospective
epic: epic-admin-panel-mvp
date: 2026-12-06
status: done
---

# Retrospectiva — Epic Panel Admin MVP (v1.0.0)

## 1. Resumen del lanzamiento
- **v1.0.0** publicada en `https://camelot-pwa.andres9montero9.workers.dev` (Cloudflare Workers Static Assets). Despliegue por GitHub Actions (Node 20, `npm ci`, `wrangler deploy`) al hacer push a `main`; la integración Git nativa de Cloudflare está desconectada (ver `docs/release-v1.0.0-cicd.md`).
- Entregado: acceso según tipo de cuenta (S1), vista Admin con lista filtrable (S2), aprobar/acreditar +30 días/suspender (S3), resetear dispositivo (S4), hora del servidor `server_now()`, Supabase Auth con Custom SMTP en español, PWA offline validada en iOS.
- **Salud del proyecto:** buena. `tsc`, `eslint` y build en 0 errores; sin secretos en el código ni en `dist/`; RLS sin vías de escalada encontradas; todas las funciones `SECURITY DEFINER` con `search_path` fijo y rol validado en servidor. Pendiente al cierre del Epic 1: tests, CI, monitoreo y staging. *Actualización S6:* tests y CI se resolvieron en el Epic 2; monitoreo y staging pasan al Epic 3 (ver `_bmad-output/deferred-work.md`).

## 2. Evaluación de la adopción de BMAD
- **Plan A (flujo completo):** PRD → epic → arquitectura → plan → build → review. Usado en S1 y S2.
- **Plan B (flujo ligero):** build directo por story, sin archivo de plan ni review formal. Usado en S3 y S4.
- **Qué mejoró:** trazabilidad REQ/INV por story, riesgo y criterio de verificación explícitos, decisiones registradas (reloj del servidor, migración 002 mínima y atómica) y un orden S1→S4 que evitó retrabajo.
- **Dónde nos quedamos cortos:** S1/S2 quedaron en `in-review` sin cierre; S3/S4 sin plan ni review (los planes se generaron al cerrar el epic solo para registrar `done`); tickets sin status al día; sin ADRs ni retrospectiva hasta hoy; sin QA automatizado; preguntas del `.memlog` sin cerrar aunque ya estaban resueltas en código.
- **Veredicto:** el Plan A dio más calidad en las partes de alto riesgo (acceso, RLS); el Plan B fue más rápido y alcanzó para cambios de bajo riesgo. Regla práctica para el Epic 2: riesgo alto → Plan A; riesgo bajo → Plan B, pero siempre con review rápido y status cerrado.

## 3. Guía ligera para el Epic 2 (7 puntos)
1. `bmad-agent-po` para cortar el epic en stories y mantener el status al día (`tickets.py mark`).
2. `bmad-build` en modo oneshot por story; `review: quick` siempre en las de riesgo alto.
3. Un ADR corto por decisión de infraestructura (reloj, SMTP, hosting, staging).
4. `bmad-qa-generate-e2e-tests` solo para flujos de acceso y acreditación.
5. `bmad-code-review` antes de cada merge a `main`.
6. `bmad-retrospective` al cerrar cada epic (no al final de todo).
7. Mantener `_bmad-output/deferred-work.md` como única lista de deuda.

## 4. Deuda técnica priorizada
Ver `_bmad-output/deferred-work.md`. *Actualización S6:* los puntos 1–4 (SW iOS, Vitest + RLS, CI) quedaron resueltos en el Epic 2 y `wrangler.jsonc` se descartó (el despliegue es por Actions); siguen vigentes 5–8. Orden original: (1) chequeo periódico del SW en iOS, (2) tests Vitest + pruebas SQL de RLS, (3) CI en GitHub Actions, (4) `wrangler.jsonc` en rama aparte, (5) staging, (6) monitoreo de errores, (7) RPC + auditoría de acciones admin, (8) versionar configuración de Supabase.

## 5. Decisiones de la FASE B
Se conservó `@types/node` (quitarlo rompe `tsc -b`); no se creó `wrangler.jsonc`; el bootstrap del primer admin se documentó en la arquitectura (§8) y no como migración.
