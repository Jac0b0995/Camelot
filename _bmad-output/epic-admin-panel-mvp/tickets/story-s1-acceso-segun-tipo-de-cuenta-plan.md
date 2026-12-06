---
title: 'S1 — Acceso según tipo de cuenta'
type: feature
ticket: 'story-s1-acceso-segun-tipo-de-cuenta'
created: '2026-12-05'
status: in-review
baseline_revision: '3c4acea8b28fde4ad4db17109b0b61f1fb967f4c'
route: full
route_source: auto
risk: high
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [src/features/auth/AuthGate.tsx, src/features/auth/useAuth.ts, src/features/auth/BlockedScreen.tsx, src/features/auth/PendingScreen.tsx, src/services/authService.ts, src/services/offlineGuard.ts, src/services/renewal.ts, src/components/RenewalBanner.tsx, src/types/index.ts, supabase/migrations/001_esquema_y_rls.sql, _bmad-output/epic-admin-panel-mvp/arch-epic-admin-panel-mvp/arch-epic-admin-panel-mvp.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01..REQ-16, REQ-36, INV-1, INV-2, INV-5, S1-M1..M3

**Problem:** `AuthGate` no deja entrar a un admin `pending`, nada bloquea `paid` vencida, `suspended` no tiene WhatsApp, y no hay hora del servidor ni vencimiento/rol en el pase offline.

**Approach:** Migración `002` (columna, trigger, `server_now`, `admin_credit_30_days`) + función pura `evaluateAccess` + pase offline ampliado + latido de 60 s sin escrituras a `profiles` + pantallas de bloqueo + `estadoVencimiento`, según el diseño técnico (§1–§3).

## Boundaries & Constraints

**Always:** INV-1 (sin correos/teléfonos reales en `src/`), INV-2 (servidor decide), INV-5 (sin tablas de pagos). Decisiones del dueño: `paid` sin vencimiento válido se bloquea; el latido renueva el pase (8 h desde última validación en línea) y NUNCA escribe en `profiles`; `002` incluye `last_renewed_at`, trigger, `server_now()` (GRANT solo `authenticated`) y `admin_credit_30_days(uuid)` (NOW, +720 h, solo admin, rechaza admin). `estadoVencimiento`: `r<=0` vencida (`floor(-r/DIA)`), `0<r<DIA` hoy, `r>=DIA` vigente `ceil`. Vinculación con `.is('device_id', null)` y parche de 2 columnas.

**Never:** UI/pestaña del Panel Admin (S2), acciones (S3/S4); tocar `CLAUDE.md`, `docs/`, `_bmad/`; ejecutar comandos contra Supabase/Cloudflare; commit; cambiar login/registro/recuperación; cambiar reglas de `device_id` de `001`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01/04 | Admin cualquier estado | role admin, `pending`/`suspended`/`paid` vencido | Entra, sin banner ni bloqueo, sin tocar `device_id` | — |
| REQ-36/03 | Admin offline | pase admin del mismo userId | Entra sin 8 h ni reloj | Sin pase → `no_pass` |
| REQ-05/06 | Free | fecha pasada | Entra, sin banner | — |
| REQ-07 | Free/paid límites | otro equipo / >8 h / reloj atrás | `BlockedScreen` | — |
| REQ-08 | Pending | — | `PendingScreen` | — |
| REQ-09/10 | Paid vigente | 30 d / 3 d | Entra; banner solo ≤5 d | — |
| REQ-11/12 | Paid vencida o sin fecha | `t<=ahora` o null | «Suscripción vencida» + WhatsApp | número vacío → botón deshabilitado |
| REQ-13 | Suspended | — | «Cuenta suspendida» + WhatsApp | idem |
| REQ-14 | Vence en sesión | latido + timer | Bloqueo <60 s sin recargar | — |
| REQ-15 | Offline paid | `Date.now()+offset` ≥ vencimiento | Bloqueo | — |
| REQ-16 | RPC `server_now` | en línea | offset servidor−cliente | falla → último offset o 0, no bloquea |
| INV-2 | No-admin edita `last_renewed_at` | UPDATE | Trigger rechaza | error |

</frozen-after-approval>

## Code Map

- `supabase/migrations/001_esquema_y_rls.sql` -- trigger original a ampliar; no se edita.
- `src/services/offlineGuard.ts` -- `validateOnline/validateOffline/touch`; pase sin rol/vencimiento.
- `src/features/auth/useAuth.ts` -- `PERFIL_OFFLINE` role user; latido solo offline.
- `src/features/auth/AuthGate.tsx`, `PendingScreen.tsx` (suspended hoy aquí), `BlockedScreen.tsx` (estilo a reutilizar).
- `src/services/renewal.ts`, `src/components/RenewalBanner.tsx` -- `diasRestantes`.
- `src/types/index.ts` -- `Profile`.

## Tasks & Acceptance

**Execution:**
- [ ] `supabase/migrations/002_last_renewed_at_y_hora_servidor.sql` -- SQL del diseño §1 -- S1-M1..M3, REQ-16
- [ ] `src/types/index.ts` -- `last_renewed_at?` en `Profile`
- [ ] `src/services/accessPolicy.ts` -- `evaluateAccess` pura
- [ ] `src/services/renewal.ts` -- `estadoVencimiento`
- [ ] `src/services/authService.ts` -- `getServerOffsetMs`, `getProfile` con `last_renewed_at`
- [ ] `src/services/offlineGuard.ts` -- pase ampliado, `savePass`, admin exento, `.is('device_id', null)`, `getPassProfile/getPassOffsetMs`, `renewPass`
- [ ] `src/features/auth/useAuth.ts` -- flujo §2.4, latido, timer de vencimiento
- [ ] `src/features/auth/MembershipBlockedScreen.tsx` -- variantes expired/suspended; `PendingScreen` solo pending
- [ ] `src/features/auth/AuthGate.tsx`, `src/components/RenewalBanner.tsx` -- orden §2.5

**Acceptance Criteria:**
- REQ-01..16, REQ-36 según matriz; `npx tsc --noEmit` y `npm run build` sin errores; búsqueda en `src/` sin correos/teléfonos reales (INV-1).

## Implementation Notes

Sin subagente (no autorizado en esta sesión): se implementa directamente. No hay framework de pruebas (non-goal del epic); verificación = compilación + guion manual.

## Plan Change Log

## Review Triage Log

## Verification

**Commands:**
- `npx tsc --noEmit` -- expected: sin errores
- `npm run build` -- expected: build correcto
