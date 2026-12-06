# Release Record & CI/CD Architecture — Camelot PWA (`v1.0.0`)

- **Fecha de Go-Live:** 2026-12-06
- **Estado:** Producción activa (`100%` tráfico)
- **URL Pública:** `https://camelot-pwa.andres9montero9.workers.dev`
- **Repositorio:** `https://github.com/Jac0b0995/Camelot` (rama única: `main`)

## 1. Stack Técnico Verificado
- **Frontend / PWA:** Vite `8.4.1`, React, TypeScript, `vite-plugin-pwa` `2.0.0` (Workbox `generateSW`).
- **Hosting / Edge:** Cloudflare Workers con Static Assets (`--assets=./dist`, `--compatibility-date=2026-12-05`), Account ID `7cd5be76c7ffbcb5f6ad50a2b2ba70c0`.
- **Backend / Auth:** Supabase (`hgxrgjizrldrtfestrel` — `https://hgxrgjizrldrtfestrel.supabase.co`) usando esquema `sb_publishable_...` en frontend.

## 2. Arquitectura CI/CD (ADR — Decisión de Arquitectura)
- **Decisión:** Despliegue continuo exclusivo mediante **GitHub Actions** (`.github/workflows/deploy.yml`) usando `npx wrangler deploy`.
- **Motivo:** Se deshabilitó definitivamente la integración nativa Git de Cloudflare (`Workers & Pages -> Settings -> Builds`) debido a conflictos de identidad OAuth entre cuentas históricas de GitHub.
- **Disparadores:** Automático en cada `push` a `main` y manual mediante `workflow_dispatch`.
- **Secretos requeridos en GitHub (`Repository secrets`):**
  - `CLOUDFLARE_API_TOKEN` (Account API Token: `github-actions-camelot-pwa`)
  - `CLOUDFLARE_ACCOUNT_ID`
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

## 3. Guardrails Operativos para Siguientes Épicas
1. **No reconectar Git en Cloudflare:** Mantener `Git repository` desconectado en el panel de Cloudflare.
2. **Seguridad de claves:** Usar únicamente `sb_publishable_...` en `VITE_SUPABASE_ANON_KEY`. Nunca exponer `sb_secret_...` en el cliente ni subir `.env.local` al repositorio.
3. **Verificación post-despliegue:** Si una nueva versión aparece en Cloudflare `Deployments` como `Ready` con `0%` de tráfico, promoverla al `100%` desde `View rollout history`.
4. **Entorno local Windows:** Ejecutar comandos en PowerShell 5 usando líneas separadas o `;` (no usar `&&`).