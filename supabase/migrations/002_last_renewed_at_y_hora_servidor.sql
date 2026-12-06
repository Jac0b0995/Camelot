-- Camelot - Migración 002: última acreditación, hora del servidor y acreditación atómica
-- Ejecutar SOLO en el proyecto Supabase de Camelot (SQL Editor). Es idempotente.
-- Antes de ejecutar, revisa que no haya cuentas "paid" sin vencimiento (quedarían bloqueadas):
--   select id, email from public.profiles where access_status = 'paid' and membership_expires_at is null;

-- 1. Columna nueva (nullable: las cuentas existentes quedan en NULL)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_renewed_at TIMESTAMPTZ;

-- 2. Trigger de protección: igual que 001 + last_renewed_at protegida.
--    Las reglas de device_id / device_label NO cambian.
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
             THEN membership_expires_at   -- vigente: suma sobre el vencimiento actual
             ELSE v_now                   -- cualquier otro caso: desde ahora
        END + INTERVAL '720 hours',       -- 30 x 24 h exactas
      last_renewed_at = v_now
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
