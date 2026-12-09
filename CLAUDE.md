## Memory Bank v2.0

@_bmad-output/v2/memory-bank/00-CHARTER.md
@_bmad-output/v2/memory-bank/01-ACTIVE-STATE.md

# Reglas del proyecto

- Responde siempre en español y con explicaciones sencillas paso a paso.
- Planos del proyecto (léelos solo cuando los necesites):
  - `docs/documento_maestro_caso_de_negocio_y_arquitectura.md`: definición principal del proyecto.
  - `docs/plan_de_acci_n_t_cnico_para_claude_vs_code_github.md`: instrucciones y detalles técnicos.
- Cuida mi límite de uso: sé directo, evita texto de relleno y no reescribas archivos completos si solo cambia una parte.
- Trabaja siempre un solo bloque pequeño a la vez. Al terminar cada bloque, dime cómo probarlo y avísame cuando pueda guardar en GitHub y usar /clear.
- Antes de instalar programas, librerías o hacer cambios grandes, pregúntame primero.

## Definition of Done (obligatoria, Epic 3 y todo push)

Reglas obligatorias para cualquier agente, épica o PR futuro.

1. **Verificación única antes de push:** ejecutar `npm run verify` (`typecheck`, `lint`, `test`, `build`, `check:invariants`) y mostrar su salida en verde antes de pedir guardar en GitHub.
2. **Invariantes del proyecto:**
   - `INV-1`: cero datos privados del Admin en `src/`.
   - `INV-3`: actualizar el SW nunca cierra sesión ni borra el pase offline.
   - `INV-6`: prohibido imprimir, loguear o exponer secretos (en CI/smoke tests solo códigos HTTP); jamás usar `sb_secret_` o `service_role` en el cliente.
   - `INV-7`: sin CI verde no hay deploy.
3. **Cobertura de acceso y PWA:** todo cambio en `AuthGate`, `useAuth`, `gateDecision`, `authTransitions`, `offlineGuard` o `pwaService` exige su test unitario de transición en Vitest.
4. **Visibilidad de actualizaciones:** `<UpdateBanner />` permanece montado por encima de `<AuthGate>` en `src/App.tsx`, y `vite.config.ts` mantiene `NetworkOnly` para `.supabase.co`.
5. **Despliegues y secretos:** todo cambio en `.github/workflows/deploy.yml`, `scripts/check-env.mjs` o secretos de GitHub requiere el **Smoke test post-deploy** en verde y verificación manual de login en ventana privada.
6. **Higiene técnica:** prohibido crear `wrangler.toml` / `wrangler.json` / `wrangler.jsonc`; prohibido añadir dependencias en `package.json` sin aprobación explícita; en Windows PowerShell 5 ejecutar comandos en líneas separadas o con `;` (nunca `&&`).
7. **Mejora continua:** todo ticket o historia a partir del Epic 3 incluye esta Definition of Done; cada incidente nuevo en producción se convierte en una regla nueva en `scripts/check-invariants.mjs` o en esta sección.
