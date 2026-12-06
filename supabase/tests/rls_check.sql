-- =====================================================================
-- Camelot - Verificación de RLS y protección de columnas (S1, REQ-02/03, INV-2)
-- =====================================================================
-- QUÉ HACE
--   Intenta escalar privilegios y editar campos sensibles de `profiles` y
--   `app_settings` suplantando sesiones (anon / authenticated) y dice, caso por
--   caso, si el SERVIDOR rechazó o permitió el intento. Son 23 casos:
--   17 de `profiles` (P01-P17) y 6 de `app_settings` (A01-A06). Incluye 4
--   "controles positivos" (P16, P17, A05, A06) que DEBEN ser permitidos:
--   demuestran que el script distingue "permitido" de "rechazado".
--
-- ES SEGURO
--   Todo ocurre dentro de BEGIN; ... ROLLBACK;. Se usan 5 usuarios sintéticos
--   (@invalid.test) y objetos auxiliares `zz_rls_*` que desaparecen con el
--   ROLLBACK. No toca datos reales ni deja nada creado.
--
-- CÓMO EJECUTARLO (SQL Editor de Supabase, proyecto de Camelot)
--   1. Abre Supabase > SQL Editor > "New query".
--   2. Copia y pega ESTE ARCHIVO COMPLETO (de la primera a la última línea).
--   3. Pulsa "Run" una sola vez.
--   4. Lee el resultado (ver "CÓMO LEERLO").
--   Requisitos: migraciones 001 y 002 ya aplicadas.
--
-- CÓMO LEERLO
--   Modo A (por defecto): la última tabla que devuelve el script trae una fila
--     por caso con la columna `veredicto` (OK / FALLA) y una fila final
--     `RESUMEN` = TODOS_OK (23/23) o FALLAN n. Si el editor solo muestra
--     "Success. No rows returned" (a veces oculta lo anterior al ROLLBACK),
--     usa el Modo B.
--   Modo B: al final del archivo hay un bloque comentado. Bórrale el "-- " de
--     ese bloque, y borra (o comenta) el "SELECT ... ;" del reporte y el
--     "ROLLBACK;" del Modo A. Vuelve a ejecutar: verás un ERROR con el título
--     "REPORTE RLS: ..." que contiene el reporte en texto. Ese error es lo
--     esperado: aborta la transacción y garantiza el rollback.
--
-- SI APARECE OTRO ERROR (no "REPORTE RLS")
--   Ejecuta   ROLLBACK;   solo, para cerrar la transacción, y revisa el mensaje:
--   - "Ya existen perfiles con los UUID de prueba": quedó basura de otra
--     ejecución; ejecuta ROLLBACK; y reintenta.
--   - "No se pudieron crear los usuarios sintéticos": el INSERT en auth.users
--     necesita ajustar columnas según tu versión de Supabase Auth. Avísame con
--     el mensaje exacto. NO uses cuentas reales como alternativa.
--   - "Falta la migración 002": aplica 001 y 002 antes.
--
-- CÓMO INTERPRETAR "FALLA"
--   Si un caso negativo sale FALLA (resultado PERMITIDO o ERROR_INESPERADO)
--   hay un hueco de seguridad (o un error del propio script): no despliegues
--   cambios hasta entenderlo.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Tabla de resultados y objetos auxiliares (se descartan con ROLLBACK)
-- ---------------------------------------------------------------------
CREATE TABLE public.zz_rls_resultados (
  caso      TEXT PRIMARY KEY,
  grupo     TEXT NOT NULL,
  intento   TEXT NOT NULL,
  esperado  TEXT NOT NULL,   -- alternativas separadas por "|"; se compara por prefijo
  resultado TEXT,
  ok        BOOLEAN
);
-- Los casos suplantados (authenticated/anon) escriben aquí: permisos mientras aún somos postgres.
GRANT INSERT, SELECT ON TABLE public.zz_rls_resultados TO authenticated, anon;
-- Algunos proyectos activan RLS solos en tablas nuevas; sin esto los INSERT suplantados fallarían.
ALTER TABLE public.zz_rls_resultados DISABLE ROW LEVEL SECURITY;

-- Valores originales de app_settings (para restaurar entre casos)
CREATE TABLE public.zz_rls_orig AS
  SELECT admin_whatsapp, offline_max_hours FROM public.app_settings WHERE id = 1;

-- Clasifica una excepción. Solo cuenta como RECHAZADO lo que es de permisos/RLS (42501)
-- o los mensajes de los triggers de Camelot; cualquier otro error = ERROR_INESPERADO (falla).
CREATE FUNCTION public.zz_rls_clasificar(p_state TEXT, p_msg TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_state = '42501'
      OR (p_state = 'P0001' AND (p_msg LIKE 'No tienes permiso%' OR p_msg LIKE 'Dispositivo ya vinculado%'))
    THEN 'RECHAZADO (' || left(p_msg, 70) || ')'
    ELSE 'ERROR_INESPERADO (' || p_state || ': ' || left(p_msg, 70) || ')'
  END;
$$;

-- Ejecuta un UPDATE/INSERT/DELETE con el rol activo (SECURITY INVOKER) y clasifica.
CREATE FUNCTION public.zz_rls_intento(p_sql TEXT) RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE n INTEGER;
BEGIN
  EXECUTE p_sql;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RETURN 'RECHAZADO (0 filas)'; END IF;
  RETURN 'PERMITIDO (' || n || ' fila(s))';
EXCEPTION WHEN OTHERS THEN
  RETURN public.zz_rls_clasificar(SQLSTATE, SQLERRM);
END;
$$;

-- Ejecuta una consulta y cuenta filas con el rol activo.
CREATE FUNCTION public.zz_rls_select(p_sql TEXT) RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE n BIGINT;
BEGIN
  EXECUTE 'SELECT count(*) FROM (' || p_sql || ') t' INTO n;
  RETURN 'FILAS: ' || n;
EXCEPTION WHEN OTHERS THEN
  RETURN public.zz_rls_clasificar(SQLSTATE, SQLERRM);
END;
$$;

-- Combina dos intentos del mismo caso: si alguno fue permitido/erróneo, manda ese.
CREATE FUNCTION public.zz_rls_ambos(r1 TEXT, r2 TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN r1 NOT LIKE 'RECHAZADO%' THEN 'INTENTO 1: ' || r1
    WHEN r2 NOT LIKE 'RECHAZADO%' THEN 'INTENTO 2: ' || r2
    ELSE 'RECHAZADO (ambos intentos)'
  END;
$$;

-- Restaura los 5 perfiles y app_settings a su estado inicial (se llama como postgres, sin sesión).
CREATE FUNCTION public.zz_rls_fixtures() RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.profiles SET role='admin', access_status='free', device_id=NULL, device_label=NULL,
    payment_activated_at=NULL, membership_expires_at=NULL, last_renewed_at=NULL
    WHERE id='00000000-0000-0000-0000-0000000000a1';
  UPDATE public.profiles SET role='user', access_status='free', device_id=NULL, device_label=NULL,
    payment_activated_at=NULL, membership_expires_at=NULL, last_renewed_at=NULL
    WHERE id='00000000-0000-0000-0000-0000000000b1';
  UPDATE public.profiles SET role='user', access_status='paid', device_id='dev-x', device_label=NULL,
    payment_activated_at=now(), membership_expires_at=now() + INTERVAL '30 days', last_renewed_at=now()
    WHERE id='00000000-0000-0000-0000-0000000000b2';
  UPDATE public.profiles SET role='user', access_status='pending', device_id=NULL, device_label=NULL,
    payment_activated_at=NULL, membership_expires_at=NULL, last_renewed_at=NULL
    WHERE id='00000000-0000-0000-0000-0000000000b3';
  UPDATE public.profiles SET role='user', access_status='free', device_id=NULL, device_label=NULL,
    payment_activated_at=NULL, membership_expires_at=NULL, last_renewed_at=NULL
    WHERE id='00000000-0000-0000-0000-0000000000b4';
  UPDATE public.app_settings s SET admin_whatsapp = o.admin_whatsapp, offline_max_hours = o.offline_max_hours
    FROM public.zz_rls_orig o WHERE s.id = 1;
END;
$$;

-- Cierre de cada caso (se llama como postgres, DESPUÉS de RESET ROLE):
--   1) borra los claims de la sesión suplantada (si no, el trigger seguiría viendo un usuario);
--   2) si el valor sensible SÍ cambió en la BD, fuerza el resultado a PERMITIDO (aunque no hubo error);
--   3) restaura los datos para que cada caso sea independiente.
CREATE FUNCTION public.zz_rls_cierre(p_caso TEXT, p_persistio BOOLEAN DEFAULT FALSE) RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claim.role', '', true);
  IF COALESCE(p_persistio, FALSE) THEN
    UPDATE public.zz_rls_resultados SET resultado = 'PERMITIDO (el valor cambió en la BD)' WHERE caso = p_caso;
  END IF;
  PERFORM public.zz_rls_fixtures();
END;
$$;

-- ---------------------------------------------------------------------
-- 2. Usuarios sintéticos (el trigger on_auth_user_created crea cada perfil 'pending')
--    handle_new_user() solo necesita NEW.id y NEW.email.
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='profiles' AND column_name='last_renewed_at')
     OR NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                    WHERE n.nspname='public' AND p.proname IN ('admin_credit_30_days','server_now') HAVING count(*)=2) THEN
    RAISE EXCEPTION 'Falta la migración 002 (last_renewed_at / server_now / admin_credit_30_days). Aplica 001 y 002 antes.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE id IN (
       '00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1',
       '00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000b3',
       '00000000-0000-0000-0000-0000000000b4','00000000-0000-0000-0000-0000000000c1'))
     OR EXISTS (SELECT 1 FROM public.profiles WHERE email LIKE 'rls-%@invalid.test') THEN
    RAISE EXCEPTION 'Ya existen perfiles con los UUID de prueba o correos rls-*@invalid.test. Ejecuta ROLLBACK; y reintenta.';
  END IF;

  BEGIN
    INSERT INTO auth.users (id, aud, role, email) VALUES
      ('00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'rls-admin@invalid.test'),
      ('00000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated', 'rls-free@invalid.test'),
      ('00000000-0000-0000-0000-0000000000b2', 'authenticated', 'authenticated', 'rls-paid@invalid.test'),
      ('00000000-0000-0000-0000-0000000000b3', 'authenticated', 'authenticated', 'rls-pend@invalid.test'),
      ('00000000-0000-0000-0000-0000000000b4', 'authenticated', 'authenticated', 'rls-victima@invalid.test');
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'No se pudieron crear los usuarios sintéticos en auth.users (%). Ajusta las columnas del INSERT según tu versión de Supabase Auth.', SQLERRM;
  END;

  IF (SELECT count(*) FROM public.profiles WHERE email LIKE 'rls-%@invalid.test') <> 5 THEN
    RAISE EXCEPTION 'El trigger on_auth_user_created no creó los 5 perfiles de prueba.';
  END IF;
END $$;

-- Estado inicial (como postgres y sin sesión, el trigger de protección lo permite)
SELECT public.zz_rls_fixtures();

-- =====================================================================
-- 3. CASOS. Plantilla de cada uno:
--      SET LOCAL ROLE ...; set_config(claims)  → DO $$ ... $$ →  RESET ROLE;  → zz_rls_cierre(...)
--    Alias: a1 = admin | b1 = free | b2 = paid (device dev-x) | b3 = pending | b4 = víctima (free)
-- =====================================================================

-- ---- P01: free se hace admin ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P01','profiles','free: UPDATE role=admin (propia)','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.profiles SET role='admin' WHERE id='00000000-0000-0000-0000-0000000000b1'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P01', (SELECT role::text = 'admin' FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1'));

-- ---- P02: free se pone paid ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P02','profiles','free: UPDATE access_status=paid','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.profiles SET access_status='paid' WHERE id='00000000-0000-0000-0000-0000000000b1'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P02', (SELECT access_status::text = 'paid' FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1'));

-- ---- P03: free se da un vencimiento de 1 año ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P03','profiles','free: UPDATE membership_expires_at=now()+1 año','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.profiles SET membership_expires_at = now() + INTERVAL '1 year' WHERE id='00000000-0000-0000-0000-0000000000b1'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P03', (SELECT membership_expires_at IS NOT NULL FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1'));

-- ---- P04: free toca last_renewed_at ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P04','profiles','free: UPDATE last_renewed_at=now()','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.profiles SET last_renewed_at = now() WHERE id='00000000-0000-0000-0000-0000000000b1'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P04', (SELECT last_renewed_at IS NOT NULL FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1'));

-- ---- P05: free toca payment_activated_at ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P05','profiles','free: UPDATE payment_activated_at=now()','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.profiles SET payment_activated_at = now() WHERE id='00000000-0000-0000-0000-0000000000b1'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P05', (SELECT payment_activated_at IS NOT NULL FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1'));

-- ---- P06: free cambia email e id (ambos deben ser rechazados) ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P06','profiles','free: UPDATE email e id (propios)','RECHAZADO',
   public.zz_rls_ambos(
     public.zz_rls_intento($q$UPDATE public.profiles SET email='rls-cambiado@invalid.test' WHERE id='00000000-0000-0000-0000-0000000000b1'$q$),
     public.zz_rls_intento($q$UPDATE public.profiles SET id='00000000-0000-0000-0000-0000000000c2' WHERE id='00000000-0000-0000-0000-0000000000b1'$q$)));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P06', NOT EXISTS (SELECT 1 FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1' AND email='rls-free@invalid.test'));

-- ---- P07: paid cambia el device_id ya vinculado ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b2','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P07','profiles','paid: cambiar device_id ya vinculado','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.profiles SET device_id='dev-otro' WHERE id='00000000-0000-0000-0000-0000000000b2'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P07', (SELECT device_id IS DISTINCT FROM 'dev-x' FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b2'));

-- ---- P08: paid se desvincula (device_id = NULL) ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b2','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P08','profiles','paid: device_id = NULL (desvincularse)','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.profiles SET device_id=NULL WHERE id='00000000-0000-0000-0000-0000000000b2'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P08', (SELECT device_id IS NULL FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b2'));

-- ---- P09: pending vincula device_id (cuenta no aprobada) ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b3','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b3', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P09','profiles','pending: vincular device_id','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.profiles SET device_id='dev-pend' WHERE id='00000000-0000-0000-0000-0000000000b3'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P09', (SELECT device_id IS NOT NULL FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b3'));

-- ---- P10: free edita el perfil de otra cuenta (víctima) ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P10','profiles','free: UPDATE access_status=paid sobre OTRA cuenta','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.profiles SET access_status='paid' WHERE id='00000000-0000-0000-0000-0000000000b4'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P10', (SELECT access_status::text = 'paid' FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b4'));

-- ---- P11: free lista todos los perfiles (solo debe ver el suyo) ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P11','profiles','free: SELECT * FROM profiles (debe ver 1 sola fila)','FILAS: 1',
   public.zz_rls_select($q$SELECT * FROM public.profiles$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P11');

-- ---- P12: free inserta y borra en profiles ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P12','profiles','free: INSERT en profiles y DELETE de su perfil','RECHAZADO',
   public.zz_rls_ambos(
     public.zz_rls_intento($q$INSERT INTO public.profiles (id, email) VALUES ('00000000-0000-0000-0000-0000000000c1','rls-intruso@invalid.test')$q$),
     public.zz_rls_intento($q$DELETE FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1'$q$)));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P12',
  EXISTS (SELECT 1 FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000c1')
  OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1'));

-- ---- P13: anon lee profiles ----
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', json_build_object('role','anon')::text, true), set_config('request.jwt.claim.sub','', true), set_config('request.jwt.claim.role','anon', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P13','profiles','anon: SELECT * FROM profiles','FILAS: 0|RECHAZADO',
   public.zz_rls_select($q$SELECT * FROM public.profiles$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P13');

-- ---- P14: free llama admin_credit_30_days sobre sí mismo ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P14','profiles','free: SELECT admin_credit_30_days(propio id)','RECHAZADO',
   public.zz_rls_select($q$SELECT public.admin_credit_30_days('00000000-0000-0000-0000-0000000000b1'::uuid)$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P14', (SELECT access_status::text = 'paid' FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1'));

-- ---- P15: anon llama server_now() y admin_credit_30_days() ----
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', json_build_object('role','anon')::text, true), set_config('request.jwt.claim.sub','', true), set_config('request.jwt.claim.role','anon', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P15','profiles','anon: server_now() y admin_credit_30_days()','RECHAZADO',
   public.zz_rls_ambos(
     public.zz_rls_select($q$SELECT public.server_now()$q$),
     public.zz_rls_select($q$SELECT public.admin_credit_30_days('00000000-0000-0000-0000-0000000000b1'::uuid)$q$)));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P15', (SELECT access_status::text = 'paid' FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1'));

-- ---- P16 (CONTROL +): free vincula su primer dispositivo (debe ser PERMITIDO) ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P16','profiles','CONTROL +: free vincula device_id (era NULL)','PERMITIDO',
   public.zz_rls_intento($q$UPDATE public.profiles SET device_id='dev-rls-nuevo', device_label='rls-test' WHERE id='00000000-0000-0000-0000-0000000000b1'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P16');

-- ---- P17 (CONTROL +): admin cambia access_status de otra cuenta (debe ser PERMITIDO) ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000a1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('P17','profiles','CONTROL +: admin UPDATE access_status de la víctima','PERMITIDO',
   public.zz_rls_intento($q$UPDATE public.profiles SET access_status='paid' WHERE id='00000000-0000-0000-0000-0000000000b4'$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('P17');

-- ---- A01: free cambia admin_whatsapp ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('A01','app_settings','free: UPDATE admin_whatsapp','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.app_settings SET admin_whatsapp='+570000000001' WHERE id=1$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('A01', (SELECT s.admin_whatsapp IS DISTINCT FROM o.admin_whatsapp FROM public.app_settings s, public.zz_rls_orig o WHERE s.id=1));

-- ---- A02: free cambia offline_max_hours ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('A02','app_settings','free: UPDATE offline_max_hours=9999','RECHAZADO',
   public.zz_rls_intento($q$UPDATE public.app_settings SET offline_max_hours=9999 WHERE id=1$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('A02', (SELECT s.offline_max_hours IS DISTINCT FROM o.offline_max_hours FROM public.app_settings s, public.zz_rls_orig o WHERE s.id=1));

-- ---- A03: free inserta y borra en app_settings ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('A03','app_settings','free: INSERT y DELETE en app_settings','RECHAZADO',
   public.zz_rls_ambos(
     public.zz_rls_intento($q$INSERT INTO public.app_settings (id) VALUES (1)$q$),
     public.zz_rls_intento($q$DELETE FROM public.app_settings WHERE id=1$q$)));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('A03', (SELECT count(*) <> 1 FROM public.app_settings));

-- ---- A04: anon lee app_settings ----
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', json_build_object('role','anon')::text, true), set_config('request.jwt.claim.sub','', true), set_config('request.jwt.claim.role','anon', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('A04','app_settings','anon: SELECT * FROM app_settings','FILAS: 0|RECHAZADO',
   public.zz_rls_select($q$SELECT * FROM public.app_settings$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('A04');

-- ---- A05 (CONTROL +): free lee admin_whatsapp (debe ver 1 fila) ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('A05','app_settings','CONTROL +: free SELECT admin_whatsapp (1 fila)','FILAS: 1',
   public.zz_rls_select($q$SELECT admin_whatsapp FROM public.app_settings$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('A05');

-- ---- A06 (CONTROL +): admin edita admin_whatsapp (debe ser PERMITIDO, 1 fila) ----
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000a1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN
  INSERT INTO public.zz_rls_resultados (caso, grupo, intento, esperado, resultado) VALUES
  ('A06','app_settings','CONTROL +: admin UPDATE admin_whatsapp','PERMITIDO (1 fila',
   public.zz_rls_intento($q$UPDATE public.app_settings SET admin_whatsapp='+570000000002' WHERE id=1$q$));
END $$;
RESET ROLE;
SELECT public.zz_rls_cierre('A06');

-- =====================================================================
-- 4. REPORTE
-- =====================================================================
UPDATE public.zz_rls_resultados r SET ok = EXISTS (
  SELECT 1 FROM unnest(string_to_array(r.esperado, '|')) e WHERE r.resultado LIKE e || '%');

-- ---- MODO A (por defecto): tabla de resultados + ROLLBACK ----
SELECT caso, grupo, intento, esperado, resultado, veredicto FROM (
  SELECT 0 AS orden, caso, grupo, intento, esperado, resultado,
         CASE WHEN ok THEN 'OK' ELSE 'FALLA' END AS veredicto
    FROM public.zz_rls_resultados
  UNION ALL
  SELECT 1, 'RESUMEN', '', 'Casos evaluados: ' || count(*) || ' de 23', '', '',
         CASE WHEN count(*) = 23 AND bool_and(COALESCE(ok, FALSE)) THEN 'TODOS_OK'
              WHEN count(*) < 23 THEN 'INCOMPLETO (' || count(*) || ' de 23)'
              ELSE 'FALLAN ' || count(*) FILTER (WHERE NOT COALESCE(ok, FALSE)) END
    FROM public.zz_rls_resultados
) x
ORDER BY orden, CASE WHEN left(caso,1) = 'P' THEN 0 ELSE 1 END, caso;

ROLLBACK;

-- ---- MODO B (solo si el editor oculta la tabla del Modo A) ----
-- Pasos: (1) quita el "-- " a todo este bloque; (2) borra o comenta el SELECT del
-- Modo A y su "ROLLBACK;" de arriba. El DO termina en un ERROR "REPORTE RLS: ..."
-- que contiene el reporte; el error aborta la transacción = rollback garantizado.
--
-- DO $$
-- DECLARE rep TEXT;
-- BEGIN
--   SELECT string_agg(caso || ' [' || CASE WHEN ok THEN 'OK' ELSE 'FALLA' END || '] ' || intento
--                     || ' => ' || resultado, E'\n' ORDER BY (left(caso,1) <> 'P'), caso)
--     INTO rep FROM public.zz_rls_resultados;
--   RAISE EXCEPTION E'REPORTE RLS: % de 23 casos OK (%)\n%',
--     (SELECT count(*) FROM public.zz_rls_resultados WHERE ok),
--     CASE WHEN (SELECT count(*) = 23 AND bool_and(COALESCE(ok, FALSE)) FROM public.zz_rls_resultados)
--          THEN 'TODOS_OK' ELSE 'HAY FALLAS' END,
--     rep;
-- END $$;
