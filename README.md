# Camelot

PWA para DJs: rueda armónica y progresiones, con acceso por cuenta (Supabase Auth) y panel Admin. Funciona sin conexión una vez instalada.

## Desarrollo

```bash
npm install
cp .env.example .env.local   # completa las 2 variables
npm run dev
```

Variables (`VITE_*`): `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Nunca uses la `service_role` en el front.

## Scripts

- `npm run build` — typecheck + build de producción (`dist/`).
- `npm run lint` — ESLint.
- `npm run preview` — sirve `dist/` localmente.

## Base de datos

Ejecuta en orden `supabase/migrations/*.sql` en el SQL Editor de Supabase. El primer Admin se promueve a mano (ver `_bmad-output/epic-admin-panel-mvp/arch-epic-admin-panel-mvp/arch-epic-admin-panel-mvp.md`, sección "Decisiones de producción").

## Despliegue

Cloudflare Workers (Static Assets) con integración Git, rama `main`. Build: `npm run build`, salida `dist`, `NODE_VERSION=22`. Docs de proyecto: `docs/` y `_bmad-output/`.
