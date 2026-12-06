---
type: arch-epic
title: "Diseño técnico — Panel Admin MVP y reglas de acceso por tipo de cuenta"
epic: epic-admin-panel-mvp
author: Winston (System Architect)
date: 2026-12-05
status: implementado — v1.0.0 en producción (2026-12-06)
sources:
  - _bmad-output/epic-admin-panel-mvp/epic-admin-panel-mvp.md
  - _bmad-output/epic-admin-panel-mvp/tickets/story-s1..s4
  - supabase/migrations/001_esquema_y_rls.sql
  - src/features/auth/{AuthGate.tsx,useAuth.ts}, src/services/{authService,offlineGuard,renewal}.ts, src/App.tsx
---

# Diseño técnico — Panel Admin MVP

Alcance: solo decisiones que dos constructores podrían tomar de forma incompatible. Todo lo demás (estilos, textos menores, estructura de componentes) queda libre en cada story. **No se tocó código ni `docs/`.** Hechos de código verificados leyendo los archivos; lo marcado *(de memoria)* no se verificó con herramientas.

## 0. Hallazgos que cambian el diseño

1. **Solo hay 2 puntos del cliente que tocan `profiles`**: `getProfile` (SELECT) y `offlineGuard.validateOnline` (UPDATE de `device_id`+`device_label`). Comprobado con búsqueda en `src/`. No existe ningún `.rpc(` todavía.
2. **Trampa de vinculación (S4):** si el latido de 60 s volviera a llamar `validateOnline`, un equipo viejo con sesión abierta **se re-vincularía solo** justo después de un reseteo y le robaría el cupo al equipo nuevo. Regla: *el latido nunca escribe en `profiles`*.
3. **El pase offline actual no sirve para admin ni vencimiento:** guarda `status` pero no `role` ni vencimiento, y `PERFIL_OFFLINE` fija `role:'user'`.
4. **El pase solo se renueva al cargar** (`validateOnline`); con sesión larga en línea, al irse offline un usuario ya tendría el pase caducado. Como el pase ahora debe llevar el vencimiento fresco, el latido en línea también lo renueva (cambio deliberado, ver §2.5).
5. **`diasRestantes` nunca llega a «Vence hoy»** (con <24 h da 1) y `RenewalBanner` hereda esa incoherencia.
6. Una cuenta `paid` con `membership_expires_at = NULL` hoy entra sin límite; con las reglas nuevas quedaría bloqueada (§2.6, chequeo previo obligatorio).

## 1. Hora del servidor (REQ-16) y Migración 002

### Decisión
- **Se descarta el encabezado HTTP `Date`**: no es un encabezado expuesto por defecto a JavaScript en peticiones cross-origin y depende de cómo configure CORS el gateway de Supabase *(de memoria)*; no vale probar y descubrir tarde.
- **Se usa una RPC `server_now()`** (lectura) para S1 y **una RPC `admin_credit_30_days(uuid)`** para S3. Sin tablas nuevas (INV-5 intacto).
- **Acreditar por RPC sí conviene**: (a) usa `clock_timestamp()` de Postgres, sin depender del reloj del navegador del Admin; (b) es atómica (sin leer-calcular-escribir desde el cliente, sin carreras); (c) escribe en una sola sentencia `access_status`, `membership_expires_at` y `last_renewed_at`, así ninguna acreditación puede quedar a medias; (d) 30 días = `720 hours` exactas, sin variación por zona horaria/DST (supuesto de S3).
- Las otras acciones (Asignar Free, Suspender, Resetear dispositivo) **no** necesitan RPC: son `UPDATE` parciales permitidos al admin por la política «Admin tiene control total» y no dependen del tiempo.
- **Ajuste de alcance a documentar:** el PRD limitaba `002` a `last_renewed_at`. Se amplía a 2 funciones (cero columnas/tablas más), de modo que S1-M1 y S1-M3 siguen verdaderos. Beneficio: la persona dueña ejecuta **una sola migración** (un solo paso `hitl`) en vez de dos.

### SQL recomendado — `supabase/migrations/002_last_renewed_at_y_hora_servidor.sql`

```sql
-- Camelot - Migración 002: última acreditación, hora del servidor y acreditación atómica
-- Ejecutar SOLO en el proyecto Supabase de Camelot (SQL Editor). Es idempotente.

-- 1. Columna nueva (nullable: las cuentas existentes quedan en NULL)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_renewed_at TIMESTAMPTZ;

-- 2. Trigger de protección: igual que 001 + last_renewed_at protegida.
--    Las reglas de device_id / device_label NO cambian (S1-M3).
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.role IS DISTINCT FROM OLD.role
     OR NEW.access_status IS DISTINCT FROM OLD.access_status
     OR NEW.payment_activated_at IS DISTINCT FROM OLD.payment_activated_at
     OR NEW.membership_expires_at IS DISTINCT FROM OLD.membership_expires_at
     OR NEW.last_renewed_at IS DISTINCT FROM OLD.last_renewed_at
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'No tienes permiso para modificar esos campos del perfil';
  END IF;

  IF (NEW.device_id IS DISTINCT FROM OLD.device_id
      OR NEW.device_label IS DISTINCT FROM OLD.device_label) THEN
    IF OLD.device_id IS NOT NULL OR OLD.access_status NOT IN ('free', 'paid') THEN
      RAISE EXCEPTION 'Dispositivo ya vinculado o cuenta no aprobada; contacta al administrador';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
-- El trigger profiles_protect_columns de 001 ya apunta a esta función: no se recrea.

-- 3. Hora del servidor (lectura, sin datos de usuarios)
CREATE OR REPLACE FUNCTION public.server_now()
RETURNS TIMESTAMPTZ
LANGUAGE sql VOLATILE SET search_path = public
AS $$ SELECT clock_timestamp(); $$;

REVOKE ALL ON FUNCTION public.server_now() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.server_now() TO authenticated;

-- 4. Acreditar +30 días (solo admin, atómica, hora del servidor)
CREATE OR REPLACE FUNCTION public.admin_credit_30_days(target_id UUID)
RETURNS public.profiles
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := clock_timestamp();
  v_row public.profiles;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'No tienes permiso para acreditar membresías';
  END IF;

  UPDATE public.profiles
  SET access_status = 'paid',
      membership_expires_at =
        CASE WHEN access_status = 'paid' AND membership_expires_at > v_now
             THEN membership_expires_at   -- vigente: suma sobre el vencimiento actual (REQ-27)
             ELSE v_now                   -- cualquier otro caso: desde ahora (REQ-28)
        END + INTERVAL '720 hours',       -- 30 x 24 h exactas
      last_renewed_at = v_now             -- REQ-29
  WHERE id = target_id AND role <> 'admin'
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cuenta no encontrada o es la cuenta Admin';
  END IF;
  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_credit_30_days(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_credit_30_days(UUID) TO authenticated;
```

Notas de verificación del SQL:
- En `UPDATE … SET`, las referencias a `access_status`/`membership_expires_at` dentro del `CASE` leen el valor **anterior** de la fila (comportamiento estándar de Postgres), que es lo que REQ-27/28 necesitan.
- `admin_credit_30_days` es `SECURITY DEFINER` pero se protege con `is_admin()` explícito; un no-admin recibe error, no efecto. `anon` queda revocado (en Supabase, las funciones nuevas suelen heredar EXECUTE para `anon` por defecto *(de memoria)*; por eso el `REVOKE` explícito).
- `role <> 'admin'` en el `WHERE` refuerza REQ-25 también del lado servidor.
- Checklist extra para S1 (paso `hitl`), antes de ejecutar: `select id,email from profiles where access_status='paid' and membership_expires_at is null;` — esas cuentas quedarían bloqueadas (ver §2.6).

### Uso en el cliente (nuevo `serverTime` dentro de `authService`)
```ts
// authService.getServerOffsetMs(): number | null
const t0 = Date.now();
const { data, error } = await supabase.rpc('server_now');
const t1 = Date.now();
if (error || !data) return null;
return Date.parse(data) - (t0 + t1) / 2;   // offset = servidor − cliente, compensando la latencia
```
- `nowEfectivo = Date.now() + offsetMs`. Se refresca al cargar y en cada latido.
- **Fallo del RPC estando en línea:** usar el último `offsetMs` conocido (o `0` si no hay). No bloquear: el pase de 8 h ya acota el riesgo y fallar-cerrado dejaría fuera a todos si `002` no se ejecutó. Es una degradación consciente: **el criterio de REQ-16 solo se cumple con `002` ejecutada**; por eso `002` va primero en el orden de despliegue de S1.
- S3 usa `supabase.rpc('admin_credit_30_days', { target_id })` y refresca la fila con el `profiles` devuelto.
- **Vista previa de REQ-30:** para «vigente» la vista previa es exacta (vencimiento actual + 30 días); para «no vigente» se muestra `ahora_efectivo + 30 días` redondeado al minuto con «≈». El valor guardado es el que devuelve la RPC y es el que se muestra tras guardar. *Ajuste sugerido al check de S3 («lo guardado coincide con lo mostrado»): comparar al minuto en el caso no vigente.*

## 2. Contrato de acceso y modo offline (S1)

### 2.1 Una sola función de decisión
Archivo nuevo `src/services/accessPolicy.ts` (pura, sin React ni red), usada por `AuthGate` y por el cálculo offline:

```ts
export type AccessDecision = 'allow' | 'pending' | 'suspended' | 'expired';

export function evaluateAccess(
  p: Pick<Profile, 'role' | 'access_status' | 'membership_expires_at'>,
  nowMs: number,
): AccessDecision {
  if (p.role === 'admin') return 'allow';                 // REQ-01: gana a todo
  switch (p.access_status) {
    case 'free':      return 'allow';                     // REQ-05: sin evaluar fecha
    case 'pending':   return 'pending';                   // REQ-08
    case 'suspended': return 'suspended';                 // REQ-13
    case 'paid': {
      const t = p.membership_expires_at ? Date.parse(p.membership_expires_at) : NaN;
      return Number.isFinite(t) && t > nowMs ? 'allow' : 'expired';   // REQ-11: t <= ahora ⇒ vencida
    }
  }
}
```

### 2.2 Matriz de acceso (contrato)

| Cuenta | Online | Offline | Dispositivo | Límite 8 h + reloj | Banner | Pantalla de bloqueo |
|---|---|---|---|---|---|---|
| `admin` (cualquier estado) | entra | entra si hay pase de admin del mismo `userId` | **no** se vincula ni compara | **no** aplica | nunca | nunca |
| `free` | entra | pase ≤ 8 h y reloj sin retroceso | 1 dispositivo | sí | nunca (ni contador) | `BlockedScreen` solo por dispositivo/offline |
| `paid` vigente | entra | pase ≤ 8 h, reloj sin retroceso **y** `ahora_efectivo < vencimiento` | 1 dispositivo | sí | si ≤ 5 días (incluye «vence hoy») | idem free |
| `paid` vencido o sin vencimiento | bloquea | bloquea | no se vincula | — | — | **«Suscripción vencida»** + WhatsApp |
| `suspended` | bloquea | bloquea | — | — | — | **«Cuenta suspendida»** + WhatsApp |
| `pending` | bloquea | bloquea (no hay pase) | — | — | — | `PendingScreen` (sin cambio) |

### 2.3 Forma del pase offline (`offlineGuard`)
```ts
interface OfflinePass {
  userId: string;
  email: string;                         // nuevo: para pantallas/WhatsApp offline
  role: 'user' | 'admin';                // nuevo
  status: AccessStatus;
  membershipExpiresAt: string | null;    // nuevo (ISO). Solo se evalúa si status==='paid'
  offsetMs: number;                      // nuevo: servidor − cliente al último sync
  expiresAt: number;                     // +offline_max_hours (cliente), como hoy
  lastSeenAt: number;                    // reloj cliente, solo hacia adelante, como hoy
  adminWhatsapp: string;
}
```
- Un único `savePass(profile, wa, offsetMs)` privado; lo usan `validateOnline` y el latido. Es la única forma de escribir el pase.
- **Pases antiguos** (sin `role`): tratar `role` como `'user'`; si además `status==='paid'` y no hay `membershipExpiresAt` → `no_pass` (fuerza revalidar en línea una vez).
- Solo se guarda pase para `decision === 'allow'`. Si en línea la decisión es `pending`/`suspended`/`expired` → `offlineGuard.clearPass()` (evita que un pase viejo deje entrar offline a una cuenta suspendida; cubre REQ-13/11).

`validateOffline(userId)`:
```
pase ausente o pase.userId ≠ userId                     → no_pass
si pase.role === 'admin'                                → ok           // REQ-02/03/36: sin 8 h, sin reloj, sin device
si status ∉ {free, paid}                                → no_pass
si status==='paid' y membershipExpiresAt === undefined  → no_pass      // pase antiguo
Date.now() < lastSeenAt                                 → clock_back
Date.now() > expiresAt                                  → offline_expired
ok
```
El **vencimiento offline (REQ-15)** no lo decide `offlineGuard` sino `AuthGate` vía `evaluateAccess` con el perfil reconstruido del pase y `nowMs = Date.now() + pase.offsetMs`. El reloj ya no puede ir hacia atrás (`clock_back` lo corta antes), así que el «reloj protegido» solo avanza; un reloj adelantado hace caducar antes (aceptable, en línea se corrige).
Nuevo helper `offlineGuard.getPassProfile(userId): Profile | null` (reemplaza `PERFIL_OFFLINE`; entrega `role`, `access_status`, `membership_expires_at`, `email`) y `getPassOffsetMs()`.

### 2.4 `useAuth` (contrato)
- Expone además `nowMs: number` (hora efectiva) y siempre `adminWhatsapp` (también offline, tomado del pase).
- **Carga (efecto con `userId`/`tick`):** `getProfile` → `getSettings` (siempre, para el WhatsApp de las pantallas de bloqueo) → `getServerOffsetMs` → `decision = evaluateAccess(p, now+offset)`.
  - `allow` → `offlineGuard.validateOnline(p, settings, offset)` (admin: no compara ni escribe `device_id`; guarda pase con `role:'admin'`; **nunca** devuelve bloqueo).
  - otra → `clearPass()`, `guard = null`.
  - Sin conexión (`offline`) → `validateOffline` + `getPassProfile`.
- **Latido (60 s, REQ-14/16):** corre con `userId` presente y perfil cargado, **para no-admin**, **incluso en pantallas de bloqueo**:
  1. Online: `getServerOffsetMs()` + `getProfile()` → actualizar `profile`, `offset`, `nowMs`.
  2. Si la decisión pasó de `allow` a no-`allow` → `clearPass()` (AuthGate bloquea por render).
  3. Si pasó de no-`allow` a `allow` → `refresh()` (flujo completo, el único que puede vincular dispositivo).
  4. Si `allow` y `device_id` remoto es no-nulo y distinto del local → bloqueo `device_mismatch` (comparación de solo lectura).
  5. Si `allow` → renovar pase con `savePass` (sin tocar `profiles`) y `touch()`.
  6. **Sin escrituras a `profiles`.** (Regla del §0.2.)
  - Offline: igual que hoy (`validateOffline`, `touch`) más `nowMs = Date.now() + passOffset`.
- **Menos de 60 s exactos (REQ-14):** un latido a 60 s deja el caso límite en exactamente 60 s. Se agrega un `setTimeout` único al instante `vencimiento − nowMs` (tope 2³¹−1 ms) que actualiza `nowMs`; así el bloqueo ocurre al vencer, sin recargar. El latido queda como respaldo y para suspensiones/acreditaciones hechas por el Admin.

### 2.5 `AuthGate` (orden de evaluación)
```
no configurado → children · loading → Cargando · recovery → ResetPassword · sin sesión → AuthScreen
profile.role === 'admin'               → children (sin banner, sin pantallas)          // REQ-01/04
decision = evaluateAccess(profile, nowMs)
  pending   → PendingScreen
  suspended → MembershipBlockedScreen variant="suspended"
  expired   → MembershipBlockedScreen variant="expired"
  allow     → guard && !guard.ok ? BlockedScreen : <RenewalBanner/> + children
```
- `MembershipBlockedScreen` (archivo nuevo en `features/auth/`, reutiliza estilos de `BlockedScreen`): título según variante, botón «Escribir al administrador por WhatsApp» con `https://wa.me/<admin_whatsapp>` (REQ-12/13) y «Cerrar sesión». Número tomado de `app_settings` (estado `adminWhatsapp`), nunca escrito en código (INV-1). `PendingScreen` deja de recibir `suspended`.
- El `DEFAULT_WA` de `offlineGuard` (`+573000000000`) es el mismo marcador de posición de `001`, no un número real; se mantiene como último recurso y se cubre con la búsqueda de INV-1.
- `RenewalBanner` solo para `paid` vigente (la pantalla de vencida lo reemplaza); usa `estadoVencimiento` (§3).

### 2.6 Datos existentes
Antes de ejecutar `002`: confirmar que no hay `paid` con vencimiento `NULL` (consulta del §1). Si existen, el Admin debe acreditarlas o pasarlas a `free`; a partir de S1 quedarían en «Suscripción vencida».

## 3. «Vence hoy» y días restantes (`renewal.ts`, usado por S1 banner y S2 lista)

Regla única, sin ambigüedad. `r = vencimiento − ahora` (ms), `DIA = 86 400 000`:

| Condición | Resultado | Texto fila (S2) | Texto banner (S1) |
|---|---|---|---|
| `r <= 0` | `vencida`, `dias = floor(−r / DIA)` | `dias ≥ 1`: «Vencido hace N día(s)»; `dias = 0`: «Vencido hoy» | (no se muestra: ya está bloqueada) |
| `0 < r < DIA` | `hoy` | «Vence hoy» | «Tu membresía vence hoy» |
| `r >= DIA` | `vigente`, `dias = ceil(r / DIA)` | «N días restantes» («1 día restante» si N=1) | «vence en N días» si N ≤ 5 |

Notas: «hoy» significa «en menos de 24 h», no «antes de medianoche». Con `r` exactamente 24 h → «1 día restante». Se reemplaza `diasRestantes` por una función pura `estadoVencimiento(expiraEn, ahoraMs): { tipo: 'vigente'|'hoy'|'vencida'; dias: number } | null` (null si no hay fecha válida) y `RenewalBanner` pasa a usarla con `nowMs` del servidor. Se implementa en **S1** (el banner es S1; S2 solo la consume). `DIAS_AVISO = 5` se mantiene como constante (la columna `renewal_notice_days` sigue sin usarse, fuera de alcance).

## 4. Integridad al cambiar de dispositivo (S4, INV-2/INV-3)

**Flujo verificado en el código actual** (`useAuth` → `offlineGuard.validateOnline`):
1. El Admin hace `UPDATE profiles SET device_id=NULL, device_label=NULL WHERE id=…` (parche de 2 columnas).
2. El DJ abre la app en el equipo nuevo → `getProfile` ve `device_id === null` → `validateOnline` ejecuta `update({ device_id: local, device_label: userAgent })`.
3. Ese `UPDATE` envía **solo esas dos columnas**; `access_status`, `membership_expires_at`, `last_renewed_at` y `role` no están en el `SET`, así que PostgREST no las modifica. Además el trigger (con `002`) rechaza cualquiera de ellas si viniera de una cuenta no admin, y solo permite tocar el dispositivo si `OLD.device_id IS NULL` y el estado es `free`/`paid`.
4. Equipo viejo después de la vinculación: `remoto ≠ local` → `device_mismatch`. Dos equipos nuevos a la vez: el segundo `UPDATE` ve `OLD.device_id` ya no nulo y el trigger lo rechaza (la fila se bloquea por escritura; resultado determinista).

**Reglas de blindaje (para S1, S3 y S4):**
- R1. Toda escritura del cliente a `profiles` es un **parche con solo las columnas nombradas**; prohibido `upsert`, enviar el perfil completo o hacer spread del perfil cargado (evita pisar `last_renewed_at`/vencimiento con datos viejos).
- R2. El latido y `refresh` no tienen ningún camino de escritura distinto de `validateOnline` en la carga. Vincular solo ocurre en la carga (nunca en el latido; §0.2).
- R3. Endurecimiento barato en S1 (sin cambiar reglas): la vinculación añade `.is('device_id', null)` al `UPDATE` (no puede sobrescribir un dispositivo ya vinculado ni siquiera por carrera) y las acciones del Admin se limitan a: `{access_status:'free', membership_expires_at:null}`, `{access_status:'suspended'}`, `{device_id:null, device_label:null}` y la RPC de acreditar.
- R4. Verificación de cierre de epic: búsqueda en `src/` de `.from('profiles')` y `.rpc(` — solo deben aparecer `getProfile`/listado admin (SELECT), la vinculación (2 columnas), las 3 acciones del Admin y las 2 RPC.
- Un admin no se vincula (REQ-02): su `device_id`/`device_label` permanecen `null`.
- Resultado: **S4 no necesita cambios de esquema ni de `validateOnline`** más allá de R3; solo botón + pruebas del guion (paso 9).

## 5. Orden de despliegue y construcción

1. **S1** — escribir `002` → la persona dueña la ejecuta (checklist PRD pasos 1–7 + consulta de `paid` sin vencimiento) → código de §2–§3. Probar primero con el Admin entrando siempre (riesgo alto: control de acceso de toda la app).
2. **S2** — lista con `getProfile`-style ampliado (`device_label`, `last_renewed_at`); consume `estadoVencimiento`.
3. **S3** — acciones; «Acreditar» vía RPC.
4. **S4** — «Resetear dispositivo» (parche de 2 columnas) + pruebas del §4.

## 6. Cambios a archivos por story (referencia rápida)

| Story | Archivos |
|---|---|
| S1 | `supabase/migrations/002_…sql` (nuevo), `src/services/accessPolicy.ts` (nuevo), `offlineGuard.ts`, `authService.ts` (`getServerOffsetMs`), `useAuth.ts`, `AuthGate.tsx`, `MembershipBlockedScreen.tsx` (nuevo), `renewal.ts`, `RenewalBanner.tsx`, `types/index.ts` (`last_renewed_at?`, `BlockReason` sin cambios) |
| S2 | `App.tsx` (pestaña/vista Admin), vista y lista nuevas, `authService` (listado) |
| S3 | `authService`/servicio admin (3 parches + RPC), confirmación en la vista |
| S4 | botón en la fila + parche de 2 columnas |

## 7. Decisiones abiertas para el dueño (3 puntos)
1. Aprobar la ampliación de `002` a 2 funciones (§1) — recomendado.
2. Aprobar que el latido renueve el pase en línea (§0.4/§2.4) — recomendado; cambia levemente el significado de «8 h» a «8 h desde la última validación en línea».
3. Confirmar que `paid` sin vencimiento quede bloqueada (§2.6).

## 8. Decisiones finales de producción (v1.0.0, 2026-12-06)

Las 3 decisiones abiertas de §7 se aprobaron e implementaron (002 con 2 funciones, latido que renueva el pase, `paid` sin vencimiento bloqueada).

- **Hosting — Cloudflare Workers con Static Assets**, integración Git del dashboard, rama `main`. Build `npm run build`, salida `dist`, `NODE_VERSION=22`. `public/_redirects` (`/* /index.html 200`) asegura el fallback SPA. No hay `wrangler.jsonc` en el repo: la configuración vive en el dashboard (ver `deferred-work.md`). URL: `https://camelot-pwa.andres9montero9.workers.dev`.
- **Correo — Supabase Auth con Custom SMTP (Gmail)** y plantilla en español. Configurado solo en el dashboard de Supabase (no versionado). `redirectTo` usa `window.location.origin`; el Site URL y los Redirect URLs de Supabase deben incluir la URL de producción.
- **Reloj — `server_now()` (RPC, `clock_timestamp()`)**, solo `authenticated`. Es la fuente de hora para vencimientos y acreditaciones; `admin_credit_30_days` usa su propio `clock_timestamp()` en el servidor (atómica, +720 h, valida `is_admin()`, `SET search_path = public`).
- **PWA offline** — `vite-plugin-pwa` con `registerType: 'autoUpdate'`, precache de toda la app, `navigateFallback: index.html`, Supabase siempre `NetworkOnly`. Pase offline de 8 h desde la última validación en línea; `navigator.storage.persist()` para que iOS no borre `localStorage`. Limitación conocida: sin chequeo periódico de actualización (ver deuda).
- **Versión visible** — `package.json` → `define __APP_VERSION__` → pie «Camelot vX.Y.Z» (soporte).
- **Seguridad de datos** — RLS en `profiles`/`app_settings`; trigger `protect_profile_columns` bloquea `role`, `access_status`, fechas y `last_renewed_at` para no-admins; el usuario solo vincula `device_id` una vez y si está aprobado.

### Bootstrap del primer Admin (manual, una sola vez)
Tras ejecutar `001` y `002` y registrar la cuenta del dueño en la app, en el SQL Editor de Supabase (sin sesión, el trigger de protección lo permite):

```sql
update public.profiles set role = 'admin' where email = '<correo-del-dueño>';
```

Luego revisar `app_settings.admin_whatsapp` (el valor por defecto `+573000000000` es un marcador). No se versiona como migración para no interferir con futuras migraciones.
