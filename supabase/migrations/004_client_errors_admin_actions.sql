-- Camelot - Migración 004: client_errors + admin_actions + RPC admin auditadas - F4-02 (REQ-07)
-- Ejecutar en el proyecto Supabase de Camelot (SQL Editor). 100 % idempotente: se puede repetir.
-- Requiere 001, 002 y 003. Compatible con INV-3: reportar un error NUNCA bloquea ni cierra sesión
-- (la RPC de reporte no lanza excepciones por límite de uso; solo descarta en silencio).
-- Sin PII: nada de email, IP, userAgent crudo, query/hash de URL ni teléfono.

-- 1. client_errors (reportes del ErrorBoundary). user_id lo fija el servidor con auth.uid().
CREATE TABLE IF NOT EXISTS public.client_errors (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  message           TEXT NOT NULL CHECK (char_length(message) <= 500),
  stack_digest      TEXT CHECK (char_length(stack_digest) <= 1000),
  component         TEXT CHECK (char_length(component) <= 200),
  app_version       TEXT CHECK (char_length(app_version) <= 32),
  route             TEXT CHECK (char_length(route) <= 200 AND route !~ '[?#]'),
  device_type       TEXT CHECK (device_type IN ('desktop', 'mobile')),
  user_agent_family TEXT CHECK (user_agent_family ~ '^[A-Za-z0-9 ._-]{1,40}$')
);

CREATE INDEX IF NOT EXISTS client_errors_user_created_idx ON public.client_errors (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS client_errors_created_idx ON public.client_errors (created_at DESC);

ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.client_errors FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.client_errors TO authenticated;  -- solo Admin pasa la política

DROP POLICY IF EXISTS "Admin lee errores de cliente" ON public.client_errors;
CREATE POLICY "Admin lee errores de cliente"
  ON public.client_errors FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admin purga errores de cliente" ON public.client_errors;
CREATE POLICY "Admin purga errores de cliente"
  ON public.client_errors FOR DELETE
  TO authenticated
  USING (public.is_admin());
-- Sin políticas INSERT/UPDATE: toda escritura pasa por log_client_error.

-- 2. admin_actions (auditoría inmutable: solo lectura Admin; sin FK para sobrevivir a borrados).
CREATE TABLE IF NOT EXISTS public.admin_actions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id    UUID NOT NULL,
  action      TEXT NOT NULL CHECK (char_length(action) <= 64),
  target_id   UUID,
  details     JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS admin_actions_created_idx ON public.admin_actions (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_actions_target_idx ON public.admin_actions (target_id, created_at DESC);

ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_actions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_actions TO authenticated;

DROP POLICY IF EXISTS "Admin lee auditoria" ON public.admin_actions;
CREATE POLICY "Admin lee auditoria"
  ON public.admin_actions FOR SELECT
  TO authenticated
  USING (public.is_admin());
-- Sin políticas ni GRANT de INSERT/UPDATE/DELETE: solo las RPC SECURITY DEFINER escriben.

-- 3. log_client_error: sanea, trunca y aplica límite silencioso. user_id = auth.uid() (no es argumento).
--    Límite: 10/hora por usuario autenticado; 60/hora globales para anónimos (user_id NULL).
CREATE OR REPLACE FUNCTION public.log_client_error(
  p_message           TEXT,
  p_stack_digest      TEXT DEFAULT NULL,
  p_component         TEXT DEFAULT NULL,
  p_app_version       TEXT DEFAULT NULL,
  p_route             TEXT DEFAULT NULL,
  p_device_type       TEXT DEFAULT NULL,
  p_user_agent_family TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid     UUID := auth.uid();
  v_message TEXT := left(btrim(COALESCE(p_message, '')), 500);
  v_recent  INTEGER;
  v_route   TEXT;
  v_ua      TEXT;
BEGIN
  IF v_message = '' THEN
    RETURN;
  END IF;

  -- Serializa el conteo (usuario propio o cubo global anónimo).
  PERFORM pg_advisory_xact_lock(hashtextextended(COALESCE(v_uid::text, 'anon-client-errors'), 1));

  IF v_uid IS NULL THEN
    SELECT count(*) INTO v_recent FROM public.client_errors
     WHERE user_id IS NULL AND created_at > clock_timestamp() - INTERVAL '1 hour';
    IF v_recent >= 60 THEN RETURN; END IF;
  ELSE
    SELECT count(*) INTO v_recent FROM public.client_errors
     WHERE user_id = v_uid AND created_at > clock_timestamp() - INTERVAL '1 hour';
    IF v_recent >= 10 THEN RETURN; END IF;
  END IF;

  -- Solo pathname: se descarta query y hash.
  v_route := NULLIF(left(split_part(split_part(COALESCE(p_route, ''), '#', 1), '?', 1), 200), '');
  -- Solo familia de navegador/SO; cualquier cosa con forma de userAgent crudo se descarta.
  v_ua := CASE WHEN p_user_agent_family ~ '^[A-Za-z0-9 ._-]{1,40}$' THEN p_user_agent_family END;

  INSERT INTO public.client_errors
    (user_id, message, stack_digest, component, app_version, route, device_type, user_agent_family)
  VALUES (
    v_uid,
    v_message,
    NULLIF(left(COALESCE(p_stack_digest, ''), 1000), ''),
    NULLIF(left(COALESCE(p_component, ''), 200), ''),
    NULLIF(left(COALESCE(p_app_version, ''), 32), ''),
    v_route,
    CASE WHEN p_device_type IN ('desktop', 'mobile') THEN p_device_type END,
    v_ua
  );
END;
$$;

REVOKE ALL ON FUNCTION public.log_client_error(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_client_error(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- 4. admin_credit_30_days: misma lógica que 002 + fila en admin_actions (misma transacción).
CREATE OR REPLACE FUNCTION public.admin_credit_30_days(target_id UUID)
RETURNS public.profiles
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := clock_timestamp();
  v_row public.profiles;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'No tienes permiso para acreditar membresías' USING ERRCODE = '42501';
  END IF;

  UPDATE public.profiles
  SET access_status = 'paid',
      membership_expires_at =
        CASE WHEN access_status = 'paid' AND membership_expires_at > v_now
             THEN membership_expires_at
             ELSE v_now
        END + INTERVAL '720 hours',
      last_renewed_at = v_now
  WHERE id = target_id AND role <> 'admin'
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cuenta no encontrada o es la cuenta Admin' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.admin_actions (admin_id, action, target_id, details)
  VALUES (auth.uid(), 'credit_30_days', target_id, jsonb_build_object('days', 30));
  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_credit_30_days(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_credit_30_days(UUID) TO authenticated;

-- 5. admin_set_access: pasa una cuenta a 'free' (sin vencimiento) o 'suspended'.
CREATE OR REPLACE FUNCTION public.admin_set_access(target_id UUID, p_status TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar el acceso' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('free', 'suspended') THEN
    RAISE EXCEPTION 'Estado no válido' USING ERRCODE = '22023';
  END IF;

  UPDATE public.profiles
  SET access_status = p_status::public.access_status_type,
      membership_expires_at = CASE WHEN p_status = 'free' THEN NULL ELSE membership_expires_at END
  WHERE id = target_id AND role <> 'admin';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cuenta no encontrada o es la cuenta Admin' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.admin_actions (admin_id, action, target_id, details)
  VALUES (auth.uid(), 'set_access', target_id, jsonb_build_object('status', p_status));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_access(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_access(UUID, TEXT) TO authenticated;

-- 6. admin_reset_devices: libera slots y limpia el legado profiles.device_id/device_label.
CREATE OR REPLACE FUNCTION public.admin_reset_devices(target_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_removed INTEGER;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'No tienes permiso para liberar dispositivos' USING ERRCODE = '42501';
  END IF;

  PERFORM 1 FROM public.profiles WHERE id = target_id AND role <> 'admin' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cuenta no encontrada o es la cuenta Admin' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.device_slots WHERE user_id = target_id;
  GET DIAGNOSTICS v_removed = ROW_COUNT;

  UPDATE public.profiles SET device_id = NULL, device_label = NULL WHERE id = target_id;

  INSERT INTO public.admin_actions (admin_id, action, target_id, details)
  VALUES (auth.uid(), 'reset_devices', target_id, jsonb_build_object('slots_removed', v_removed));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reset_devices(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_devices(UUID) TO authenticated;

-- 7. admin_set_whatsapp: actualiza app_settings; la auditoría NO guarda el teléfono, solo si hay uno.
CREATE OR REPLACE FUNCTION public.admin_set_whatsapp(p_value TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_value TEXT := btrim(COALESCE(p_value, ''));
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar el WhatsApp' USING ERRCODE = '42501';
  END IF;

  UPDATE public.app_settings SET admin_whatsapp = v_value, updated_at = NOW() WHERE id = 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Configuración no encontrada' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.admin_actions (admin_id, action, target_id, details)
  VALUES (auth.uid(), 'set_whatsapp', NULL, jsonb_build_object('configured', v_value <> ''));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_whatsapp(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_whatsapp(TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
