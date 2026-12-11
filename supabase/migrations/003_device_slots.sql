-- Camelot - Migración 003: device_slots (1 PC + 1 Móvil por usuario) - F4-01, ADR-003
-- Ejecutar en el proyecto Supabase de Camelot (SQL Editor). 100 % idempotente: se puede repetir.
-- Requiere 001 y 002. NO toca profiles.device_id / device_label (legado, sin migración).
-- Compatible con INV-3: solo devuelve un veredicto; nunca cierra sesiones ni invalida JWT.

-- 1. Tabla (device_id = UUID aleatorio de la app, sin PII; label = familia gruesa del sistema)
CREATE TABLE IF NOT EXISTS public.device_slots (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_type   TEXT NOT NULL CHECK (device_type IN ('desktop', 'mobile')),
  device_id     TEXT NOT NULL CHECK (device_id ~ '^[A-Za-z0-9_-]{8,64}$'),
  device_label  TEXT CHECK (device_label IN ('windows', 'macos', 'linux', 'ios', 'android', 'other')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  change_log    TIMESTAMPTZ[] NOT NULL DEFAULT '{}' CHECK (cardinality(change_log) <= 10),
  CONSTRAINT device_slots_user_type_key UNIQUE (user_id, device_type),    -- 1 PC + 1 Móvil
  CONSTRAINT device_slots_user_device_key UNIQUE (user_id, device_id)     -- un equipo no ocupa 2 slots
);

-- 2. RLS estricta: el usuario solo LEE lo suyo; toda escritura pasa por la RPC.
ALTER TABLE public.device_slots ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.device_slots FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.device_slots TO authenticated;  -- DELETE solo útil al Admin (no hay política para usuarios)

DROP POLICY IF EXISTS "Usuario lee sus propios slots" ON public.device_slots;
CREATE POLICY "Usuario lee sus propios slots"
  ON public.device_slots FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admin lee todos los slots" ON public.device_slots;
CREATE POLICY "Admin lee todos los slots"
  ON public.device_slots FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admin libera slots" ON public.device_slots;
CREATE POLICY "Admin libera slots"
  ON public.device_slots FOR DELETE
  TO authenticated
  USING (public.is_admin());
-- Sin políticas INSERT/UPDATE: ningún usuario puede escribir user_id ajeno ni saltarse el límite de cambios.

-- 3. RPC única de escritura. Devuelve jsonb {status, remaining_changes?}; nunca expulsa a nadie.
CREATE OR REPLACE FUNCTION public.claim_device_slot(
  p_device_id TEXT,
  p_type      TEXT,
  p_label     TEXT DEFAULT NULL,
  p_replace   BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid       UUID := auth.uid();
  v_now       TIMESTAMPTZ := clock_timestamp();
  v_profile   public.profiles;
  v_slot      public.device_slots;
  v_recent    INTEGER;
  v_remaining INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('status', 'unauthenticated');
  END IF;
  IF p_type IS NULL OR p_type NOT IN ('desktop', 'mobile') THEN
    RETURN jsonb_build_object('status', 'invalid_type');
  END IF;
  IF p_device_id IS NULL OR p_device_id !~ '^[A-Za-z0-9_-]{8,64}$' THEN
    RETURN jsonb_build_object('status', 'invalid_device_id');
  END IF;
  IF p_label IS NOT NULL AND p_label NOT IN ('windows', 'macos', 'linux', 'ios', 'android', 'other') THEN
    RETURN jsonb_build_object('status', 'invalid_label');
  END IF;

  -- Serializa llamadas concurrentes del mismo usuario (los UNIQUE son la red de seguridad).
  PERFORM pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_approved');
  END IF;
  IF v_profile.role = 'admin' THEN
    RETURN jsonb_build_object('status', 'admin_exempt');
  END IF;
  IF v_profile.access_status NOT IN ('free', 'paid') THEN
    RETURN jsonb_build_object('status', 'not_approved');
  END IF;

  -- ¿Este equipo ya tiene slot de este usuario?
  SELECT * INTO v_slot FROM public.device_slots
   WHERE user_id = v_uid AND device_id = p_device_id;
  IF FOUND THEN
    IF v_slot.device_type <> p_type THEN
      RETURN jsonb_build_object('status', 'invalid_device_type');
    END IF;
    UPDATE public.device_slots
       SET last_seen_at = v_now,
           device_label = COALESCE(p_label, device_label)
     WHERE id = v_slot.id;
    RETURN jsonb_build_object('status', 'ok');
  END IF;

  -- Cambios de los últimos 30 días sumando TODOS los slots del usuario (máx. 2).
  SELECT count(*) INTO v_recent
    FROM public.device_slots s, LATERAL unnest(s.change_log) AS t(ts)
   WHERE s.user_id = v_uid AND t.ts > v_now - INTERVAL '30 days';
  v_remaining := GREATEST(0, 2 - v_recent);

  SELECT * INTO v_slot FROM public.device_slots
   WHERE user_id = v_uid AND device_type = p_type
   FOR UPDATE;

  IF NOT FOUND THEN
    -- Primera ocupación de este slot: no cuenta como cambio.
    BEGIN
      INSERT INTO public.device_slots (user_id, device_type, device_id, device_label, created_at, last_seen_at)
      VALUES (v_uid, p_type, p_device_id, p_label, v_now, v_now);
    EXCEPTION WHEN unique_violation THEN
      RETURN jsonb_build_object('status', 'conflict', 'remaining_changes', v_remaining);
    END;
    RETURN jsonb_build_object('status', 'registered', 'remaining_changes', v_remaining);
  END IF;

  IF NOT p_replace THEN
    RETURN jsonb_build_object('status', 'conflict', 'remaining_changes', v_remaining);
  END IF;
  IF v_remaining <= 0 THEN
    RETURN jsonb_build_object('status', 'limit_reached', 'remaining_changes', 0);
  END IF;

  -- Reemplazo: poda los cambios de más de 30 días y añade el actual (hora del servidor).
  UPDATE public.device_slots
     SET device_id    = p_device_id,
         device_label = p_label,
         last_seen_at = v_now,
         change_log   = ARRAY(SELECT x FROM unnest(change_log) AS x WHERE x > v_now - INTERVAL '30 days') || v_now
   WHERE id = v_slot.id;
  RETURN jsonb_build_object('status', 'replaced', 'remaining_changes', v_remaining - 1);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_device_slot(TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_device_slot(TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;
