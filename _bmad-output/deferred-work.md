# Trabajo diferido — pendiente para el Epic 4+ (priorizado)

> Nota (2026-12-08): el Epic 3 pasó a ser «Contexto musical profundo, armonía funcional y guía de cabina» (`epic-contexto-musical-profundo/`). Los ítems de abajo, antes asignados al Epic 3, siguen diferidos y no forman parte de esa épica.

> Epic 2 cerró: CI gate, Vitest + pruebas RLS, actualización del SW en iOS, keepalive de Supabase, 8 Progresiones, Perfil DJ y WhatsApp editable. `wrangler.jsonc` se descartó (el despliegue es por GitHub Actions).

## Alta
- source_plan: epic-produccion-y-cierre-mvp
  summary: RF-01 — Google OAuth (pausado). Login con Google además de correo/contraseña.
  evidence: pausado en el Epic 2; requiere configurar proveedor en Supabase y revisar el flujo de dispositivo único.
- source_plan: epic-admin-panel-mvp
  summary: Entorno de staging (proyecto Supabase + Worker separados) para probar migraciones y releases antes de producción.
  evidence: todas las pruebas se hicieron contra producción.
- source_plan: epic-admin-panel-mvp
  summary: Monitoreo de errores (Sentry o tabla `client_errors`) alimentado por `ErrorBoundary`.
  evidence: `ErrorBoundary` solo hace `console.error`; no hay visibilidad de fallos de usuarios reales.

## Media
- source_plan: epic-admin-panel-mvp
  summary: Suspender y resetear dispositivo como RPC `SECURITY DEFINER` y tabla de auditoría `admin_actions`.
  evidence: hoy usan `UPDATE` directo permitido por la política «Admin total»; es seguro, pero sin traza de quién hizo qué.
- source_plan: epic-admin-panel-mvp
  summary: Versionar la configuración de Supabase (`supabase/config.toml`, SMTP y plantilla de correo documentados).
  evidence: Custom SMTP y plantilla en español solo existen en el dashboard.

## Desde Epic 3 (menores)
- source_plan: epic-contexto-musical-profundo
  summary: Automatizar pruebas visuales móviles (375 px, modo avión).
  evidence: la verificación de S5 fue manual.
- source_plan: epic-contexto-musical-profundo
  summary: Vigilar fallo transitorio de Vitest en Node 24 (reintento o fijar versión).
  evidence: observado de forma intermitente durante la épica.
  status: MITIGADO en Mini-Ola 3.5 con `retry: 1` en `vitest.config.ts`; causa raíz sin identificar, seguir vigilando.
- source_plan: epic-contexto-musical-profundo
  summary: `check-invariants` solo revisa archivos trackeados; archivos nuevos entran tras `git add`.
  evidence: usa `git ls-files`.
  status: CERRADO en Mini-Ola 3.5 (`git ls-files --cached --others --exclude-standard` + `existsSync`, con tests).

## Mini-Ola 3.5 (nuevo, pendiente)
- source_plan: mini-ola-3.5
  summary: El chunk principal sigue en 500,9 kB (aviso de Vite de >500 kB). Lo dominan las dependencias del bundle inicial (supabase-js vía AuthGate).
  evidence: antes 520,76 kB; tras `React.lazy` de 4 vistas 500,89 kB. Opción futura: `manualChunks` para separar `vendor-supabase` (requiere tocar `vite.config.ts`).

## Baja
- source_plan: epic-admin-panel-mvp
  summary: Actualizar `lucide-react` (1.88) y evaluar TypeScript 7.
  evidence: `npm outdated`.
- source_plan: epic-admin-panel-mvp
  summary: Quitar `types: ["node"]` de `tsconfig.node.json` y luego `@types/node`.
  evidence: al desinstalar `@types/node`, `tsc -b` falla con TS2688 porque `tsconfig.node.json` lo exige.
  status: PARCIAL en Mini-Ola 3.5: `types: ["node"]` ya se quitó y `tsc -b` pasa con `@types/node` instalado. Falta probar desinstalar `@types/node` (toca package.json, requiere aprobación).
