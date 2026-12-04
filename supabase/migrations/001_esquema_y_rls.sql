-- Camelot - Migración 001: esquema y RLS
-- Ejecutar SOLO en el proyecto Supabase de Camelot (SQL Editor).

-- 1. Tipos enumerados
CREATE TYPE user_role AS ENUM ('user', 'admin');
CREATE TYPE access_status_type AS ENUM ('pending', 'free', 'paid', 'suspended');

-- 2. Perfiles (mínimo operativo, sin datos sensibles)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  role user_role NOT NULL DEFAULT 'user',
  access_status access_status_type NOT NULL DEFAULT 'pending',
  device_id TEXT,
  device_label TEXT,
  payment_activated_at TIMESTAMPTZ,
  membership_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Configuración global (fila única, editable por Admin)
CREATE TABLE public.app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  admin_whatsapp TEXT NOT NULL DEFAULT '+573000000000',
  renewal_notice_days INTEGER NOT NULL DEFAULT 5,
  offline_max_hours INTEGER NOT NULL DEFAULT 8,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_settings (id) VALUES (1) ON CONFLICT DO NOTHING;

-- 4. Trigger: perfil 'pending' al registrarse
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. ¿El usuario autenticado es Admin?
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- 6. Protección de columnas: un usuario normal solo puede tocar
--    device_id y device_label (y solo si aún no tiene dispositivo y está aprobado).
--    Sin sesión (SQL Editor / service role) y Admin quedan exentos.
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

CREATE TRIGGER profiles_protect_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();

-- 7. Activar RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Políticas profiles
CREATE POLICY "Usuario lee su propio perfil"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Usuario actualiza su propio perfil (columnas limitadas por trigger)"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admin tiene control total sobre profiles"
  ON public.profiles FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Políticas app_settings
CREATE POLICY "Usuarios autenticados leen configuracion"
  ON public.app_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Solo Admin edita configuracion"
  ON public.app_settings FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
