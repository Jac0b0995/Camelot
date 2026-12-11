-- =====================================================================
-- Camelot - Verificación de client_errors, admin_actions y RPC admin auditadas (F4-02, REQ-07)
-- =====================================================================
-- QUÉ HACE: intenta leer/escribir las tablas de errores y auditoría con sesiones anon / free / admin,
--   comprueba el límite silencioso de reportes, el saneado (sin PII) y que cada RPC admin deje su fila
--   en admin_actions. 38 casos (A01-A38) con controles positivos (CONTROL +) que DEBEN salir permitidos.
-- ES SEGURO: todo dentro de BEGIN; ... ROLLBACK;. Usuarios sintéticos @invalid.test y objetos zz_aa_*
--   que desaparecen con el ROLLBACK.
-- CÓMO EJECUTARLO: Supabase > SQL Editor > pega el archivo COMPLETO > Run una vez.
--   Requisitos: migraciones 001, 002, 003 y 004 aplicadas.
-- CÓMO LEERLO: última tabla = una fila por caso con `veredicto` (OK / FALLA) y una fila RESUMEN = TODOS_OK.
--   Si el editor solo dice "Success. No rows returned", cambia el ROLLBACK final por un RAISE EXCEPTION
--   con el reporte (ver rls_check.sql, Modo B).
-- SI APARECE OTRO ERROR: ejecuta ROLLBACK; y revisa el mensaje.
-- =====================================================================

BEGIN;

CREATE TABLE public.zz_aa_resultados (
  caso TEXT PRIMARY KEY, intento TEXT NOT NULL, esperado TEXT NOT NULL, resultado TEXT, ok BOOLEAN
);
GRANT INSERT, SELECT ON TABLE public.zz_aa_resultados TO authenticated, anon;
ALTER TABLE public.zz_aa_resultados DISABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.zz_aa_clasificar(p_state TEXT, p_msg TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN p_state = '42501' THEN 'RECHAZADO (' || left(p_msg, 70) || ')'
              ELSE 'ERROR_INESPERADO (' || p_state || ': ' || left(p_msg, 70) || ')' END;
$$;

-- INSERT/UPDATE/DELETE/SELECT-función con el rol activo.
CREATE FUNCTION public.zz_aa_intento(p_sql TEXT) RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE n INTEGER;
BEGIN
  EXECUTE p_sql;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RETURN 'RECHAZADO (0 filas)'; END IF;
  RETURN 'PERMITIDO (' || n || ' fila(s))';
EXCEPTION WHEN OTHERS THEN
  RETURN public.zz_aa_clasificar(SQLSTATE, SQLERRM);
END;
$$;

CREATE FUNCTION public.zz_aa_select(p_sql TEXT) RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE n BIGINT;
BEGIN
  EXECUTE 'SELECT count(*) FROM (' || p_sql || ') t' INTO n;
  RETURN 'FILAS: ' || n;
EXCEPTION WHEN OTHERS THEN
  RETURN public.zz_aa_clasificar(SQLSTATE, SQLERRM);
END;
$$;

-- Estado inicial (como postgres). a1 admin | b1 free | b2 paid con 2 slots y device_id legado.
-- Semillas: 1 fila en client_errors (de b2) y 1 en admin_actions.
CREATE FUNCTION public.zz_aa_fixtures() RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM public.client_errors;
  DELETE FROM public.admin_actions;
  DELETE FROM public.device_slots;
  UPDATE public.profiles SET role='admin', access_status='free' WHERE id='00000000-0000-0000-0000-0000000000a1';
  UPDATE public.profiles SET role='user',  access_status='free' WHERE id='00000000-0000-0000-0000-0000000000b1';
  UPDATE public.profiles SET role='user',  access_status='paid', membership_expires_at=now() + INTERVAL '30 days',
         device_id='legacydevice01', device_label='windows' WHERE id='00000000-0000-0000-0000-0000000000b2';
  INSERT INTO public.device_slots (user_id, device_type, device_id, device_label) VALUES
    ('00000000-0000-0000-0000-0000000000b2', 'desktop', 'devb2desktop01', 'macos'),
    ('00000000-0000-0000-0000-0000000000b2', 'mobile',  'devb2mobile001', 'ios');
  INSERT INTO public.client_errors (user_id, message) VALUES ('00000000-0000-0000-0000-0000000000b2', 'semilla');
  INSERT INTO public.admin_actions (admin_id, action) VALUES ('00000000-0000-0000-0000-0000000000a1', 'semilla');
END;
$$;

-- Ejecuta un caso: (pre como postgres) -> rol/sesión -> intento -> RESET ROLE -> (post como postgres) -> registra -> fixtures.
CREATE FUNCTION public.zz_aa_caso(
  p_caso TEXT, p_intento TEXT, p_esperado TEXT, p_uid TEXT, p_rol TEXT, p_modo TEXT,
  p_sql TEXT, p_pre TEXT, p_post TEXT
) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE r TEXT; extra TEXT;
BEGIN
  IF p_pre IS NOT NULL THEN EXECUTE p_pre; END IF;
  IF p_rol IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims',
      CASE WHEN p_uid IS NULL THEN json_build_object('role', p_rol)::text
           ELSE json_build_object('sub', p_uid, 'role', p_rol)::text END, true);
    PERFORM set_config('request.jwt.claim.sub', COALESCE(p_uid, ''), true);
    PERFORM set_config('request.jwt.claim.role', p_rol, true);
    EXECUTE 'SET LOCAL ROLE ' || quote_ident(p_rol);
  END IF;
  IF p_modo = 'select' THEN r := public.zz_aa_select(p_sql); ELSE r := public.zz_aa_intento(p_sql); END IF;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claim.role', '', true);
  IF p_post IS NOT NULL THEN
    EXECUTE p_post INTO extra;
    r := r || ' | ' || COALESCE(extra, 'NULL');
  END IF;
  INSERT INTO public.zz_aa_resultados (caso, intento, esperado, resultado) VALUES (p_caso, p_intento, p_esperado, r);
  PERFORM public.zz_aa_fixtures();
END;
$$;

-- Usuarios sintéticos (el trigger on_auth_user_created crea cada perfil 'pending')
DO $$
BEGIN
  IF to_regclass('public.client_errors') IS NULL OR to_regclass('public.admin_actions') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'log_client_error') THEN
    RAISE EXCEPTION 'Falta la migración 004 (client_errors / admin_actions). Aplica 001, 002, 003 y 004 antes.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE email LIKE 'rls-%@invalid.test') THEN
    RAISE EXCEPTION 'Ya existen perfiles rls-*@invalid.test. Ejecuta ROLLBACK; y reintenta.';
  END IF;
  BEGIN
    INSERT INTO auth.users (id, aud, role, email) VALUES
      ('00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'rls-admin@invalid.test'),
      ('00000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated', 'rls-free@invalid.test'),
      ('00000000-0000-0000-0000-0000000000b2', 'authenticated', 'authenticated', 'rls-paid@invalid.test');
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'No se pudieron crear los usuarios sintéticos (%). Ajusta el INSERT según tu versión de Supabase Auth.', SQLERRM;
  END;
END $$;

SELECT public.zz_aa_fixtures();

-- =====================================================================
-- CASOS: zz_aa_caso(caso, intento, esperado, uid, rol, modo, sql, pre, post)
-- =====================================================================
SELECT public.zz_aa_caso('A01', $q$CONTROL +: anon reporta un error$q$, $q$PERMITIDO (1 fila(s)) | null_rows=1$q$, NULL, $q$anon$q$, 'intento', $q$SELECT public.log_client_error('a01')$q$, NULL, $q$SELECT 'null_rows=' || count(*) FROM public.client_errors WHERE user_id IS NULL$q$);
SELECT public.zz_aa_caso('A02', $q$CONTROL +: free reporta; user_id lo fija el servidor$q$, $q$PERMITIDO (1 fila(s)) | own=1$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.log_client_error('a02')$q$, NULL, $q$SELECT 'own=' || count(*) FROM public.client_errors WHERE user_id='00000000-0000-0000-0000-0000000000b1'$q$);
SELECT public.zz_aa_caso('A03', $q$anon: SELECT client_errors$q$, $q$RECHAZADO$q$, NULL, $q$anon$q$, 'select', $q$SELECT * FROM public.client_errors$q$, NULL, NULL);
SELECT public.zz_aa_caso('A04', $q$free: SELECT client_errors (ajenos)$q$, $q$FILAS: 0$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'select', $q$SELECT * FROM public.client_errors$q$, NULL, NULL);
SELECT public.zz_aa_caso('A05', $q$free: INSERT directo en client_errors$q$, $q$RECHAZADO$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$INSERT INTO public.client_errors (message) VALUES ('directo')$q$, NULL, NULL);
SELECT public.zz_aa_caso('A06', $q$free: DELETE en client_errors$q$, $q$RECHAZADO$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$DELETE FROM public.client_errors$q$, NULL, NULL);
SELECT public.zz_aa_caso('A07', $q$CONTROL +: admin lee client_errors$q$, $q$FILAS: 1$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'select', $q$SELECT * FROM public.client_errors$q$, NULL, NULL);
SELECT public.zz_aa_caso('A08', $q$CONTROL +: admin purga client_errors$q$, $q$PERMITIDO (1 fila(s))$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$DELETE FROM public.client_errors$q$, NULL, NULL);
SELECT public.zz_aa_caso('A09', $q$free: 12 reportes seguidos (límite 10/hora, silencioso)$q$, $q$PERMITIDO (12 fila(s)) | rows=10$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.log_client_error('a09-' || g) FROM generate_series(1,12) g$q$, NULL, $q$SELECT 'rows=' || count(*) FROM public.client_errors WHERE user_id='00000000-0000-0000-0000-0000000000b1'$q$);
SELECT public.zz_aa_caso('A10', $q$anon: reporte con 60 anónimos ya en la hora (límite global, silencioso)$q$, $q$PERMITIDO (1 fila(s)) | null_rows=60$q$, NULL, $q$anon$q$, 'intento', $q$SELECT public.log_client_error('a10')$q$, $q$INSERT INTO public.client_errors (message) SELECT 'previo-' || g FROM generate_series(1,60) g$q$, $q$SELECT 'null_rows=' || count(*) FROM public.client_errors WHERE user_id IS NULL$q$);
SELECT public.zz_aa_caso('A11', $q$free: sanea (500/1000 chars, route sin query/hash, UA crudo y tipo inválido)$q$, $q$PERMITIDO (1 fila(s)) | msg=500 stack=1000 route=/a/b ua=NULL dev=NULL$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.log_client_error(repeat('m',2000), repeat('s',5000), 'a11', 'v1', '/a/b?token=x#h', 'tablet', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit')$q$, NULL, $q$SELECT format('msg=%s stack=%s route=%s ua=%s dev=%s', char_length(message), char_length(stack_digest), route, COALESCE(user_agent_family,'NULL'), COALESCE(device_type,'NULL')) FROM public.client_errors WHERE component='a11'$q$);
SELECT public.zz_aa_caso('A12', $q$free: intenta pasar user_id como argumento$q$, $q$ERROR_INESPERADO (42883$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.log_client_error('x', p_user_id => '00000000-0000-0000-0000-0000000000b2'::uuid)$q$, NULL, NULL);
SELECT public.zz_aa_caso('A13', $q$free: mensaje NULL (se ignora en silencio)$q$, $q$PERMITIDO (1 fila(s)) | rows=0$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.log_client_error(NULL)$q$, NULL, $q$SELECT 'rows=' || count(*) FROM public.client_errors WHERE user_id='00000000-0000-0000-0000-0000000000b1'$q$);
SELECT public.zz_aa_caso('A14', $q$free: SELECT admin_actions$q$, $q$FILAS: 0$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'select', $q$SELECT * FROM public.admin_actions$q$, NULL, NULL);
SELECT public.zz_aa_caso('A15', $q$anon: SELECT admin_actions$q$, $q$RECHAZADO$q$, NULL, $q$anon$q$, 'select', $q$SELECT * FROM public.admin_actions$q$, NULL, NULL);
SELECT public.zz_aa_caso('A16', $q$free: INSERT directo en admin_actions$q$, $q$RECHAZADO$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$INSERT INTO public.admin_actions (admin_id, action) VALUES ('00000000-0000-0000-0000-0000000000b1','falso')$q$, NULL, NULL);
SELECT public.zz_aa_caso('A17', $q$admin: INSERT directo en admin_actions$q$, $q$RECHAZADO$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$INSERT INTO public.admin_actions (admin_id, action) VALUES ('00000000-0000-0000-0000-0000000000a1','falso')$q$, NULL, NULL);
SELECT public.zz_aa_caso('A18', $q$admin: UPDATE de admin_actions (inmutable)$q$, $q$RECHAZADO$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$UPDATE public.admin_actions SET action='editado'$q$, NULL, NULL);
SELECT public.zz_aa_caso('A19', $q$admin: DELETE de admin_actions (inmutable)$q$, $q$RECHAZADO$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$DELETE FROM public.admin_actions$q$, NULL, NULL);
SELECT public.zz_aa_caso('A20', $q$CONTROL +: admin lee admin_actions$q$, $q$FILAS: 1$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'select', $q$SELECT * FROM public.admin_actions$q$, NULL, NULL);
SELECT public.zz_aa_caso('A21', $q$CONTROL +: admin acredita 30 días y queda auditado$q$, $q$PERMITIDO (1 fila(s)) | action=credit_30_days n=1$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_credit_30_days('00000000-0000-0000-0000-0000000000b1')$q$, NULL, $q$SELECT format('action=%s n=%s', max(action), count(*)) FROM public.admin_actions WHERE target_id='00000000-0000-0000-0000-0000000000b1'$q$);
SELECT public.zz_aa_caso('A22', $q$free: admin_credit_30_days sobre sí mismo$q$, $q$RECHAZADO | n=0$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_credit_30_days('00000000-0000-0000-0000-0000000000b1')$q$, NULL, $q$SELECT 'n=' || count(*) FROM public.admin_actions WHERE target_id='00000000-0000-0000-0000-0000000000b1'$q$);
SELECT public.zz_aa_caso('A23', $q$anon: admin_credit_30_days$q$, $q$RECHAZADO | n=0$q$, NULL, $q$anon$q$, 'intento', $q$SELECT public.admin_credit_30_days('00000000-0000-0000-0000-0000000000b1')$q$, NULL, $q$SELECT 'n=' || count(*) FROM public.admin_actions WHERE target_id='00000000-0000-0000-0000-0000000000b1'$q$);
SELECT public.zz_aa_caso('A24', $q$free: admin_set_access sobre otra cuenta$q$, $q$RECHAZADO | status=paid$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_set_access('00000000-0000-0000-0000-0000000000b2','suspended')$q$, NULL, $q$SELECT 'status=' || access_status FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b2'$q$);
SELECT public.zz_aa_caso('A25', $q$anon: admin_set_access$q$, $q$RECHAZADO$q$, NULL, $q$anon$q$, 'intento', $q$SELECT public.admin_set_access('00000000-0000-0000-0000-0000000000b2','suspended')$q$, NULL, NULL);
SELECT public.zz_aa_caso('A26', $q$CONTROL +: admin suspende y queda auditado$q$, $q$PERMITIDO (1 fila(s)) | status=suspended n=1 d=suspended$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_set_access('00000000-0000-0000-0000-0000000000b1','suspended')$q$, NULL, $q$SELECT format('status=%s n=%s d=%s', (SELECT access_status FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b1'), count(*), max(details->>'status')) FROM public.admin_actions WHERE action='set_access' AND target_id='00000000-0000-0000-0000-0000000000b1'$q$);
SELECT public.zz_aa_caso('A27', $q$admin: admin_set_access sobre la cuenta Admin$q$, $q$ERROR_INESPERADO (P0002$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_set_access('00000000-0000-0000-0000-0000000000a1','free')$q$, NULL, NULL);
SELECT public.zz_aa_caso('A28', $q$admin: admin_set_access con estado inválido (paid)$q$, $q$ERROR_INESPERADO (22023$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_set_access('00000000-0000-0000-0000-0000000000b1','paid')$q$, NULL, NULL);
SELECT public.zz_aa_caso('A29', $q$CONTROL +: admin libera dispositivos (slots + legado) y queda auditado$q$, $q$PERMITIDO (1 fila(s)) | slots=0 dev=NULL n=1 d=2$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_reset_devices('00000000-0000-0000-0000-0000000000b2')$q$, NULL, $q$SELECT format('slots=%s dev=%s n=%s d=%s', (SELECT count(*) FROM public.device_slots WHERE user_id='00000000-0000-0000-0000-0000000000b2'), (SELECT COALESCE(device_id,'NULL') FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b2'), count(*), max(details->>'slots_removed')) FROM public.admin_actions WHERE action='reset_devices' AND target_id='00000000-0000-0000-0000-0000000000b2'$q$);
SELECT public.zz_aa_caso('A30', $q$free: admin_reset_devices sobre otra cuenta$q$, $q$RECHAZADO | slots=2$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_reset_devices('00000000-0000-0000-0000-0000000000b2')$q$, NULL, $q$SELECT 'slots=' || count(*) FROM public.device_slots WHERE user_id='00000000-0000-0000-0000-0000000000b2'$q$);
SELECT public.zz_aa_caso('A31', $q$CONTROL +: admin cambia WhatsApp; la auditoría no guarda el teléfono$q$, $q$PERMITIDO (1 fila(s)) | configured=true leak=false$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_set_whatsapp('+57' || '3009998877')$q$, NULL, $q$SELECT format('configured=%s leak=%s', max(details->>'configured'), COALESCE(bool_or(details::text LIKE '%3009998877%'), false)) FROM public.admin_actions WHERE action='set_whatsapp'$q$);
SELECT public.zz_aa_caso('A32', $q$admin: WhatsApp vacío se audita como configured=false$q$, $q$PERMITIDO (1 fila(s)) | configured=false$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_set_whatsapp('')$q$, NULL, $q$SELECT 'configured=' || max(details->>'configured') FROM public.admin_actions WHERE action='set_whatsapp'$q$);
SELECT public.zz_aa_caso('A33', $q$free: admin_set_whatsapp$q$, $q$RECHAZADO$q$, $q$00000000-0000-0000-0000-0000000000b1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_set_whatsapp('+570000000000')$q$, NULL, NULL);
SELECT public.zz_aa_caso('A34', $q$anon: admin_reset_devices$q$, $q$RECHAZADO$q$, NULL, $q$anon$q$, 'intento', $q$SELECT public.admin_reset_devices('00000000-0000-0000-0000-0000000000b2')$q$, NULL, NULL);
SELECT public.zz_aa_caso('A35', $q$BD: RLS activa en client_errors y admin_actions$q$, $q$FILAS: 2$q$, NULL, NULL, 'select', $q$SELECT 1 FROM pg_class WHERE oid IN ('public.client_errors'::regclass,'public.admin_actions'::regclass) AND relrowsecurity$q$, NULL, NULL);
SELECT public.zz_aa_caso('A36', $q$BD: las 5 RPC son SECURITY DEFINER con search_path=public$q$, $q$FILAS: 5$q$, NULL, NULL, 'select', $q$SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('log_client_error','admin_credit_30_days','admin_set_access','admin_reset_devices','admin_set_whatsapp') AND prosecdef AND proconfig::text LIKE '%search_path=public%'$q$, NULL, NULL);
SELECT public.zz_aa_caso('A37', $q$BD: anon solo ejecuta log_client_error; authenticated ejecuta las admin$q$, $q$FILAS: 1$q$, NULL, NULL, 'select', $q$SELECT 1 WHERE has_function_privilege('anon','public.log_client_error(text,text,text,text,text,text,text)','EXECUTE') AND NOT has_function_privilege('anon','public.admin_credit_30_days(uuid)','EXECUTE') AND NOT has_function_privilege('anon','public.admin_set_access(uuid,text)','EXECUTE') AND NOT has_function_privilege('anon','public.admin_reset_devices(uuid)','EXECUTE') AND NOT has_function_privilege('anon','public.admin_set_whatsapp(text)','EXECUTE') AND has_function_privilege('authenticated','public.admin_credit_30_days(uuid)','EXECUTE') AND has_function_privilege('authenticated','public.admin_set_access(uuid,text)','EXECUTE') AND has_function_privilege('authenticated','public.admin_reset_devices(uuid)','EXECUTE') AND has_function_privilege('authenticated','public.admin_set_whatsapp(text)','EXECUTE')$q$, NULL, NULL);
SELECT public.zz_aa_caso('A38', $q$CONTROL +: admin baja paid -> free; borra vencimiento y queda auditado$q$, $q$PERMITIDO (1 fila(s)) | status=free exp=NULL n=1 d=free$q$, $q$00000000-0000-0000-0000-0000000000a1$q$, $q$authenticated$q$, 'intento', $q$SELECT public.admin_set_access('00000000-0000-0000-0000-0000000000b2','free')$q$, NULL, $q$SELECT format('status=%s exp=%s n=%s d=%s', (SELECT access_status FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b2'), (SELECT COALESCE(membership_expires_at::text,'NULL') FROM public.profiles WHERE id='00000000-0000-0000-0000-0000000000b2'), count(*), max(details->>'status')) FROM public.admin_actions WHERE action='set_access' AND target_id='00000000-0000-0000-0000-0000000000b2'$q$);

-- =====================================================================
-- REPORTE
-- =====================================================================
-- Parte 1 (antes de ' | '): el resultado debe EMPEZAR con lo esperado. Parte 2 (verificación posterior): igualdad exacta.
UPDATE public.zz_aa_resultados r SET ok =
  split_part(r.resultado, ' | ', 1) LIKE split_part(r.esperado, ' | ', 1) || '%'
  AND CASE WHEN strpos(r.resultado, ' | ') > 0 THEN substr(r.resultado, strpos(r.resultado, ' | ') + 3) ELSE '' END
    = CASE WHEN strpos(r.esperado, ' | ') > 0 THEN substr(r.esperado, strpos(r.esperado, ' | ') + 3) ELSE '' END;

SELECT caso, intento, esperado, resultado, veredicto FROM (
  SELECT 0 AS orden, caso, intento, esperado, resultado, CASE WHEN ok THEN 'OK' ELSE 'FALLA' END AS veredicto
    FROM public.zz_aa_resultados
  UNION ALL
  SELECT 1, 'RESUMEN', 'Casos evaluados: ' || count(*) || ' de 38', '', '',
         CASE WHEN count(*) = 38 AND bool_and(COALESCE(ok, FALSE)) THEN 'TODOS_OK'
              WHEN count(*) < 38 THEN 'INCOMPLETO (' || count(*) || ' de 38)'
              ELSE 'FALLAN ' || count(*) FILTER (WHERE NOT COALESCE(ok, FALSE)) END
    FROM public.zz_aa_resultados
) x
ORDER BY orden, caso;

ROLLBACK;
