# Camelot

PWA para DJs: rueda armónica y progresiones, con acceso por cuenta (Supabase Auth) y panel Admin. Funciona sin conexión una vez instalada.

## Funcionalidades (v1.0.0 + Epic 2)

- Rueda armónica de 24 tonalidades con nomenclaturas y tarjeta de mezcla.
- Módulo de 8 progresiones con filtros, curva de energía SVG y salto a la Rueda.
- Perfil del DJ: plan, vencimiento, dispositivo, botón de WhatsApp y cerrar sesión.
- Acceso por tipo de cuenta, dispositivo único y pase offline de 8 h.
- Panel Admin: aprobar, acreditar +30 días, suspender, resetear dispositivo y editar el WhatsApp de contacto.
- PWA con aviso de «Nueva versión» (actualización controlada, iOS).

## Desarrollo

```bash
npm ci
cp .env.example .env.local   # completa las 2 variables
npm run dev
```

Requiere **Node 20**. Variables (`VITE_*`): `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Nunca uses la `service_role` en el front.

## Scripts

- `npm run typecheck` — tipos (app y node).
- `npm test` — tests unitarios (vitest).
- `npm run build` — typecheck + build de producción (`dist/`).
- `npm run lint` — ESLint.
- `npm run preview` — sirve `dist/` localmente.

## Base de datos

Ejecuta en orden `supabase/migrations/*.sql` en el SQL Editor de Supabase. El primer Admin se promueve a mano (ver `_bmad-output/archive/v1-foundation/epic-admin-panel-mvp/arch-epic-admin-panel-mvp/arch-epic-admin-panel-mvp.md`, sección "Decisiones de producción").

## Despliegue

Cloudflare Workers, desplegado solo por GitHub Actions (`.github/workflows/deploy.yml`, Node 20, `npm ci`) al hacer push a `main`. **No** hay integración Git nativa de Cloudflare (no reconectarla; ver `docs/release-v1.0.0-cicd.md`). Antes de desplegar corre `ci.yml` (tipos, lint, tests, build); si falla, no se publica. Pruebas de RLS: `supabase/tests/rls_check.sql` (se ejecuta a mano en el SQL Editor). Docs de proyecto: `docs/` y `_bmad-output/`.

Keepalive de Supabase: `.github/workflows/keepalive.yml` consulta Supabase cada lunes (evita la pausa del plan Free). GitHub desactiva los crons tras 60 días sin actividad en el repo: reactivar en Actions → «Keepalive Supabase» → Enable workflow (o con cualquier commit a `main`). Mantener activas las notificaciones de Actions por correo.
