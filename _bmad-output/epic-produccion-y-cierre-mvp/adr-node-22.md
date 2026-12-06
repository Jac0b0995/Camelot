# ADR — Node 22 en CI/deploy (Ola 2, D1/D2)

**Estado:** aceptado · **Fecha:** 2026-12-06

## Contexto
S1 fijó Node 20 en `ci.yml` y `deploy.yml`. Ahora `@supabase/supabase-js` exige Node `>=22` y Node 20 está fuera de soporte (EOL).

## Decisión
- `node-version: '22'` en `ci.yml` y `deploy.yml` (`keepalive.yml` no usa Node: sin cambios).
- `"engines": { "node": ">=22" }` en `package.json`.
- Validación de variables unificada en `scripts/check-env.mjs` (INV-6), usada por el deploy con `--require` y localmente sin flag.
- Smoke test post-deploy en `deploy.yml` (INV-6, INV-7): HTTP 200, bundle vivo = bundle compilado, URL de Supabase presente.

## Hallazgo D2 — cabeceras de caché (curl -I, 2026-12-06)
| Ruta | Cache-Control |
|---|---|
| `/` | `public, max-age=0, must-revalidate` |
| `/sw.js` | `public, max-age=0, must-revalidate` (con ETag) |

Ninguna tiene `max-age > 0`, por lo que **no se crea `public/_headers`**.

## Consecuencias
Quien use Node <22 localmente verá aviso de `engines`. Actualizar Node local a 22+.
