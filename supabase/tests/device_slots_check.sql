-- =====================================================================
-- Camelot - Verificación de device_slots y claim_device_slot (F4-01, ADR-003, INV-3)
-- =====================================================================
-- QUÉ HACE: intenta escribir/leer slots ajenos y saltarse el límite 1 PC + 1 Móvil
--   suplantando sesiones (anon / authenticated). 24 casos (D01-D24), con controles
--   positivos (D08, D09, D12, D14, D20) que DEBEN salir permitidos.
-- ES SEGURO: todo dentro de BEGIN; ... ROLLBACK;. Usuarios sintéticos @invalid.test
--   y objetos zz_ds_* que desaparecen con el ROLLBACK.
-- CÓMO EJECUTARLO: Supabase > SQL Editor > pega el archivo COMPLETO > Run una vez.
--   Requisitos: migraciones 001, 002 y 003 aplicadas.
-- CÓMO LEERLO: última tabla = una fila por caso con `veredicto` (OK / FALLA) y una
--   fila RESUMEN = TODOS_OK. Si el editor solo dice "Success. No rows returned", cambia
--   el ROLLBACK final por un RAISE EXCEPTION con el reporte (ver rls_check.sql, Modo B).
-- SI APARECE OTRO ERROR: ejecuta ROLLBACK; y revisa el mensaje.
-- =====================================================================

BEGIN;

CREATE TABLE public.zz_ds_resultados (
  caso TEXT PRIMARY KEY, intento TEXT NOT NULL, esperado TEXT NOT NULL, resultado TEXT, ok BOOLEAN
);
GRANT INSERT, SELECT ON TABLE public.zz_ds_resultados TO authenticated, anon;
ALTER TABLE public.zz_ds_resultados DISABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.zz_ds_clasificar(p_state TEXT, p_msg TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN p_state = '42501' THEN 'RECHAZADO (' || left(p_msg, 70) || ')'
              ELSE 'ERROR_INESPERADO (' || p_state || ': ' || left(p_msg, 70) || ')' END;
$$;

-- INSERT/UPDATE/DELETE con el rol activo.
CREATE FUNCTION public.zz_ds_intento(p_sql TEXT) RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE n INTEGER;
BEGIN
  EXECUTE p_sql;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RETURN 'RECHAZADO (0 filas)'; END IF;
  RETURN 'PERMITIDO (' || n || ' fila(s))';
EXCEPTION WHEN OTHERS THEN
  RETURN public.zz_ds_clasificar(SQLSTATE, SQLERRM);
END;
$$;

CREATE FUNCTION public.zz_ds_select(p_sql TEXT) RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE n BIGINT;
BEGIN
  EXECUTE 'SELECT count(*) FROM (' || p_sql || ') t' INTO n;
  RETURN 'FILAS: ' || n;
EXCEPTION WHEN OTHERS THEN
  RETURN public.zz_ds_clasificar(SQLSTATE, SQLERRM);
END;
$$;

-- Ejecuta una expresión jsonb (la RPC) y devuelve su `status`.
CREATE FUNCTION public.zz_ds_rpc(p_expr TEXT) RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE s TEXT;
BEGIN
  EXECUTE 'SELECT (' || p_expr || ')->>''status''' INTO s;
  RETURN 'STATUS: ' || COALESCE(s, 'NULL');
EXCEPTION WHEN OTHERS THEN
  RETURN public.zz_ds_clasificar(SQLSTATE, SQLERRM);
END;
$$;

-- Estado inicial (como postgres). a1 admin | b1 free (desktop) | b2 paid (desktop+mobile, 2 cambios recientes)
-- | b3 pending | b4 free (desktop, 2 cambios de hace +40 días).
CREATE FUNCTION public.zz_ds_fixtures() RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM public.device_slots;
  UPDATE public.profiles SET role='admin',   access_status='free'    WHERE id='00000000-0000-0000-0000-0000000000a1';
  UPDATE public.profiles SET role='user',    access_status='free'    WHERE id='00000000-0000-0000-0000-0000000000b1';
  UPDATE public.profiles SET role='user',    access_status='paid', membership_expires_at=now() + INTERVAL '30 days'
    WHERE id='00000000-0000-0000-0000-0000000000b2';
  UPDATE public.profiles SET role='user',    access_status='pending' WHERE id='00000000-0000-0000-0000-0000000000b3';
  UPDATE public.profiles SET role='user',    access_status='free'    WHERE id='00000000-0000-0000-0000-0000000000b4';
  INSERT INTO public.device_slots (user_id, device_type, device_id, device_label) VALUES
    ('00000000-0000-0000-0000-0000000000b1', 'desktop', 'devb1desktop01', 'windows');
  INSERT INTO public.device_slots (user_id, device_type, device_id, device_label, change_log) VALUES
    ('00000000-0000-0000-0000-0000000000b2', 'desktop', 'devb2desktop01', 'macos',
       ARRAY[now() - INTERVAL '1 day', now() - INTERVAL '2 days']),
    ('00000000-0000-0000-0000-0000000000b2', 'mobile',  'devb2mobile001', 'ios', '{}');
  INSERT INTO public.device_slots (user_id, device_type, device_id, device_label, change_log) VALUES
    ('00000000-0000-0000-0000-0000000000b4', 'desktop', 'devb4desktop01', 'linux',
       ARRAY[now() - INTERVAL '40 days', now() - INTERVAL '41 days']);
END;
$$;

CREATE FUNCTION public.zz_ds_cierre(p_caso TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claim.role', '', true);
  PERFORM public.zz_ds_fixtures();
END;
$$;

-- Usuarios sintéticos (el trigger on_auth_user_created crea cada perfil 'pending')
DO $$
BEGIN
  IF to_regclass('public.device_slots') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'claim_device_slot') THEN
    RAISE EXCEPTION 'Falta la migración 003 (device_slots / claim_device_slot). Aplica 001, 002 y 003 antes.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE email LIKE 'rls-%@invalid.test') THEN
    RAISE EXCEPTION 'Ya existen perfiles rls-*@invalid.test. Ejecuta ROLLBACK; y reintenta.';
  END IF;
  BEGIN
    INSERT INTO auth.users (id, aud, role, email) VALUES
      ('00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'rls-admin@invalid.test'),
      ('00000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated', 'rls-free@invalid.test'),
      ('00000000-0000-0000-0000-0000000000b2', 'authenticated', 'authenticated', 'rls-paid@invalid.test'),
      ('00000000-0000-0000-0000-0000000000b3', 'authenticated', 'authenticated', 'rls-pend@invalid.test'),
      ('00000000-0000-0000-0000-0000000000b4', 'authenticated', 'authenticated', 'rls-victima@invalid.test');
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'No se pudieron crear los usuarios sintéticos (%). Ajusta el INSERT según tu versión de Supabase Auth.', SQLERRM;
  END;
END $$;

SELECT public.zz_ds_fixtures();

-- =====================================================================
-- CASOS. Plantilla: SET LOCAL ROLE; set_config(claims) -> DO -> RESET ROLE; cierre
-- =====================================================================

-- D01 CONTROL+: free lee sus slots (1 fila)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D01','CONTROL +: free SELECT de device_slots (solo el suyo)','FILAS: 1', public.zz_ds_select($q$SELECT * FROM public.device_slots$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D01');

-- D02: free inserta un slot para OTRO usuario
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D02','free: INSERT directo de slot a nombre de otra cuenta','RECHAZADO',
   public.zz_ds_intento($q$INSERT INTO public.device_slots (user_id, device_type, device_id) VALUES ('00000000-0000-0000-0000-0000000000b4','mobile','devintruso0001')$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D02');

-- D03: free actualiza directamente su slot (saltándose la RPC y el límite)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D03','free: UPDATE directo de su device_id','RECHAZADO',
   public.zz_ds_intento($q$UPDATE public.device_slots SET device_id='devhackeado001' WHERE user_id='00000000-0000-0000-0000-0000000000b1'$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D03');

-- D04: free borra su propio slot (debe ser solo del Admin)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D04','free: DELETE directo de su propio slot','RECHAZADO',
   public.zz_ds_intento($q$DELETE FROM public.device_slots WHERE user_id='00000000-0000-0000-0000-0000000000b1'$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D04');

-- D05: free lee los slots de la víctima (0 filas ajenas; solo ve su 1 propio)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D05','free: SELECT de los slots de la víctima','FILAS: 0',
   public.zz_ds_select($q$SELECT * FROM public.device_slots WHERE user_id='00000000-0000-0000-0000-0000000000b4'$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D05');

-- D06: anon lee device_slots
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', json_build_object('role','anon')::text, true), set_config('request.jwt.claim.sub','', true), set_config('request.jwt.claim.role','anon', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D06','anon: SELECT * FROM device_slots','FILAS: 0|RECHAZADO', public.zz_ds_select($q$SELECT * FROM public.device_slots$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D06');

-- D07: anon llama claim_device_slot
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', json_build_object('role','anon')::text, true), set_config('request.jwt.claim.sub','', true), set_config('request.jwt.claim.role','anon', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D07','anon: claim_device_slot()','RECHAZADO',
   public.zz_ds_rpc($q$public.claim_device_slot('devanon000001','desktop','other',false)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D07');

-- D08 CONTROL+: b1 registra su móvil (slot libre)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D08','CONTROL +: free registra su móvil (slot libre)','STATUS: registered',
   public.zz_ds_rpc($q$public.claim_device_slot('devb1mobile001','mobile','android',false)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D08');

-- D09 CONTROL+: b1 vuelve a reclamar su mismo desktop (idempotente)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D09','CONTROL +: free reclama su mismo desktop','STATUS: ok',
   public.zz_ds_rpc($q$public.claim_device_slot('devb1desktop01','desktop','windows',false)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D09');

-- D10: b1 intenta un 2.º desktop sin pedir reemplazo
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D10','free: 2.º desktop sin reemplazo','STATUS: conflict',
   public.zz_ds_rpc($q$public.claim_device_slot('devb1desktop02','desktop','macos',false)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D10');

-- D11: b1 reclama como mobile el device_id que ya es su desktop (cruzado)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D11','free: mismo device_id en el OTRO tipo (cruzado)','STATUS: invalid_device_type',
   public.zz_ds_rpc($q$public.claim_device_slot('devb1desktop01','mobile','windows',false)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D11');

-- D12 CONTROL+: b1 reemplaza su desktop (0 cambios previos)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D12','CONTROL +: free reemplaza su desktop','STATUS: replaced',
   public.zz_ds_rpc($q$public.claim_device_slot('devb1desktop02','desktop','macos',true)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D12');

-- D13: b2 ya hizo 2 cambios en 30 días (sumando ambos slots): el 3.º se rechaza
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b2','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D13','paid: 3.er reemplazo en 30 días (limit_reached, aunque sea en el slot móvil)','STATUS: limit_reached',
   public.zz_ds_rpc($q$public.claim_device_slot('devb2mobile002','mobile','ios',true)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D13');

-- D14 CONTROL+: b4 tiene cambios de hace +40 días: se permite y el log se poda a 1 elemento
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b4','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b4', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$
DECLARE r JSONB; n INTEGER;
BEGIN
  r := public.claim_device_slot('devb4desktop02', 'desktop', 'linux', true);
  SELECT cardinality(change_log) INTO n FROM public.device_slots WHERE user_id = '00000000-0000-0000-0000-0000000000b4';
  INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D14','CONTROL +: cambios viejos (+30 d) no cuentan y change_log se poda','STATUS: replaced / log=1',
   'STATUS: ' || (r->>'status') || ' / log=' || n);
END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D14');

-- D15: pending intenta registrar un dispositivo
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b3','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b3', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D15','pending: claim_device_slot','STATUS: not_approved',
   public.zz_ds_rpc($q$public.claim_device_slot('devb3desktop01','desktop','other',false)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D15');

-- D16: admin queda exento (no ocupa slots)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000a1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D16','admin: claim_device_slot (exento)','STATUS: admin_exempt',
   public.zz_ds_rpc($q$public.claim_device_slot('deva1desktop01','desktop','windows',false)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D16');

-- D17: tipo inválido
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D17','free: p_type = tablet','STATUS: invalid_type',
   public.zz_ds_rpc($q$public.claim_device_slot('devb1tablet001','tablet','other',false)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D17');

-- D18: etiqueta inválida (p. ej. un User-Agent largo)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D18','free: p_label = User-Agent largo','STATUS: invalid_label',
   public.zz_ds_rpc($q$public.claim_device_slot('devb1mobile003','mobile','Mozilla/5.0 (Windows NT 10.0; Win64; x64)',false)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D18');

-- D19: device_id con formato inválido
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D19','free: p_device_id con espacios/corto','STATUS: invalid_device_id',
   public.zz_ds_rpc($q$public.claim_device_slot('x y',  'mobile','other',false)$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D19');

-- D20 CONTROL+: admin libera el slot de la víctima
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000a1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D20','CONTROL +: admin DELETE del slot de la víctima','PERMITIDO (1 fila',
   public.zz_ds_intento($q$DELETE FROM public.device_slots WHERE user_id='00000000-0000-0000-0000-0000000000b4'$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D20');

-- D21: free borra el slot de la víctima
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-0000000000b1','role','authenticated')::text, true), set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1', true), set_config('request.jwt.claim.role','authenticated', true);
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D21','free: DELETE del slot de OTRA cuenta','RECHAZADO',
   public.zz_ds_intento($q$DELETE FROM public.device_slots WHERE user_id='00000000-0000-0000-0000-0000000000b4'$q$)); END $$;
RESET ROLE;
SELECT public.zz_ds_cierre('D21');

-- D22: UNIQUE (user_id, device_type) a nivel de BD (como postgres, sin pasar por la RPC)
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D22','BD: 2.º slot desktop del mismo usuario','ERROR_INESPERADO (23505',
   public.zz_ds_intento($q$INSERT INTO public.device_slots (user_id, device_type, device_id) VALUES ('00000000-0000-0000-0000-0000000000b1','desktop','devduplicado01')$q$)); END $$;
SELECT public.zz_ds_cierre('D22');

-- D23: UNIQUE (user_id, device_id): un mismo equipo no ocupa los dos slots
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D23','BD: mismo device_id en desktop y mobile','ERROR_INESPERADO (23505',
   public.zz_ds_intento($q$INSERT INTO public.device_slots (user_id, device_type, device_id) VALUES ('00000000-0000-0000-0000-0000000000b1','mobile','devb1desktop01')$q$)); END $$;
SELECT public.zz_ds_cierre('D23');

-- D24: la FK a profiles borra en cascada
DO $$ BEGIN INSERT INTO public.zz_ds_resultados (caso, intento, esperado, resultado) VALUES
  ('D24','BD: FK user_id -> profiles es ON DELETE CASCADE','CASCADE',
   (SELECT CASE WHEN c.confdeltype = 'c' THEN 'CASCADE' ELSE 'NO_CASCADE' END
      FROM pg_constraint c
     WHERE c.conrelid = 'public.device_slots'::regclass AND c.contype = 'f' LIMIT 1)); END $$;
SELECT public.zz_ds_cierre('D24');

-- =====================================================================
-- REPORTE
-- =====================================================================
UPDATE public.zz_ds_resultados r SET ok = EXISTS (
  SELECT 1 FROM unnest(string_to_array(r.esperado, '|')) e WHERE r.resultado LIKE e || '%');

SELECT caso, intento, esperado, resultado, veredicto FROM (
  SELECT 0 AS orden, caso, intento, esperado, resultado, CASE WHEN ok THEN 'OK' ELSE 'FALLA' END AS veredicto
    FROM public.zz_ds_resultados
  UNION ALL
  SELECT 1, 'RESUMEN', 'Casos evaluados: ' || count(*) || ' de 24', '', '',
         CASE WHEN count(*) = 24 AND bool_and(COALESCE(ok, FALSE)) THEN 'TODOS_OK'
              WHEN count(*) < 24 THEN 'INCOMPLETO (' || count(*) || ' de 24)'
              ELSE 'FALLAN ' || count(*) FILTER (WHERE NOT COALESCE(ok, FALSE)) END
    FROM public.zz_ds_resultados
) x
ORDER BY orden, caso;

ROLLBACK;
