# Trabajo diferido — para el Epic 2 (priorizado)

## Alta
- source_plan: epic-admin-panel-mvp
  summary: Chequeo periódico de actualización del Service Worker (iOS) — `registration.update()` cada hora y en `visibilitychange`, más aviso «Nueva versión» con botón de recarga.
  evidence: PWA instalada en iOS rara vez se abre en frío; `v1.0.1` podría tardar días en llegar. `pwaService.ts` solo registra con `immediate: true`.
- source_plan: epic-admin-panel-mvp
  summary: Tests Vitest para `renewal.ts`, `accessPolicy.ts` y `offlineGuard.ts`, y script SQL de pruebas de RLS (escalada de privilegios).
  evidence: `package.json` no tiene script de test; la prueba de escalada se hizo a mano.
- source_plan: epic-admin-panel-mvp
  summary: CI en GitHub Actions (tsc, eslint, build, tests) en cada PR a `main`.
  evidence: hoy solo se verifica en local antes de hacer merge.

## Media
- source_plan: epic-admin-panel-mvp
  summary: `wrangler.jsonc` (assets `./dist`, SPA fallback) probado en rama aparte, no directo en `main`.
  evidence: el despliegue vive solo en el dashboard de Cloudflare (integración Git); no es reproducible desde el repo. No se tocó en v1.0.0 para no arriesgar producción.
- source_plan: epic-admin-panel-mvp
  summary: Entorno de staging (proyecto Supabase + Worker separados) para probar migraciones y releases antes de producción.
  evidence: todas las pruebas se hicieron contra producción.
- source_plan: epic-admin-panel-mvp
  summary: Monitoreo de errores (Sentry o tabla `client_errors`) alimentado por `ErrorBoundary`.
  evidence: `ErrorBoundary` solo hace `console.error`; no hay visibilidad de fallos de usuarios reales.
- source_plan: epic-admin-panel-mvp
  summary: Suspender y resetear dispositivo como RPC `SECURITY DEFINER` y tabla de auditoría `admin_actions`.
  evidence: hoy usan `UPDATE` directo permitido por la política «Admin total»; es seguro, pero sin traza de quién hizo qué.
- source_plan: epic-admin-panel-mvp
  summary: Versionar la configuración de Supabase (`supabase/config.toml`, SMTP y plantilla de correo documentados).
  evidence: Custom SMTP y plantilla en español solo existen en el dashboard.

## Baja
- source_plan: epic-admin-panel-mvp
  summary: Actualizar `lucide-react` (1.88) y evaluar TypeScript 7.
  evidence: `npm outdated`.
- source_plan: epic-admin-panel-mvp
  summary: Quitar `types: ["node"]` de `tsconfig.node.json` y luego `@types/node`.
  evidence: al desinstalar `@types/node`, `tsc -b` falla con TS2688 porque `tsconfig.node.json` lo exige.
