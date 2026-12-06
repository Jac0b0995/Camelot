# Plan de Acción Técnico y Contexto de Ingeniería (Para Claude en VS Code)

> **INSTRUCCIÓN PARA CLAUDE:** Lee este documento completo antes de escribir código. Eres el ingeniero ejecutor de este proyecto. Sigue estrictamente la arquitectura, las reglas de negocio, el esquema SQL y el orden por Olas definido aquí. **No agregues librerías innecesarias ni modifiques reglas de negocio sin confirmación explícita del usuario.**

---

## 1. Stack Tecnológico Aprobado (Costo $0/mes)
* **Frontend & PWA:** React 18+ + Vite + TypeScript (strict) + Tailwind CSS + `vite-plugin-pwa`.
* **Backend (BaaS):** Supabase (PostgreSQL + Auth con Google OAuth y Correo/Contraseña + Row Level Security).
* **Hosting:** Cloudflare Pages (HTTPS automático, conectado a la rama `main` de GitHub).
* **Escalabilidad Futura:** El código debe mantenerse 100% compatible con **Capacitor** para empaquetado nativo posterior (Android/iOS).

---

## 2. Reglas Inquebrantables de Arquitectura
1. **Almacenamiento abstraído:** PROHIBIDO usar `localStorage` o `IndexedDB` directamente en componentes React. Toda lectura/escritura local debe pasar exclusivamente por `src/services/storageService.ts`.
2. **UI 100% táctil (*App-First*):** Cero interacciones que dependan de `:hover`. Respetar *safe areas* (`env(safe-area-inset-*)`). En móvil: barra inferior fija (*Bottom Tab Bar*). En escritorio/tablet (`lg:`): rueda a la izquierda y tarjeta única a la derecha.
3. **24 Tonalidades Exactas:** Toda la app (Rueda, Tarjeta y Progresiones) consume una única fuente de verdad en `src/data/keys24.ts` (`1A` a `12A` y `1B` a `12B`). Sin duplicados enarmónicos.
4. **Cero Datos Sensibles:** Nunca almacenar contraseñas visibles, datos bancarios ni identificadores de hardware. El `device_id` es un UUID aleatorio generado por la propia app y guardado vía `storageService.ts`.
5. **Seguridad en Servidor:** Toda autorización de roles (`admin` vs `user`) y estado de cuenta se protege con **RLS en PostgreSQL**, nunca solo con ocultamiento en el frontend.

---

## 3. Estructura de Carpetas del Repositorio

```text
proyecto-dj-armonia/
├── docs/
│   ├── 01_CASO_DE_NEGOCIO_Y_ARQUITECTURA.md
│   └── 02_PLAN_DE_ACCION_CLAUDE.md
├── public/                    # Iconos PWA (192x192, 512x512, apple-touch-icon)
├── src/
│   ├── data/
│   │   ├── keys24.ts          # 24 tonalidades unificadas, nomenclaturas, mood, 4 caminos y tips EQ
│   │   └── progressions.ts    # 8 progresiones emocionales referenciando IDs de keys24.ts
│   ├── services/
│   │   ├── supabase.ts        # Cliente Supabase (lee VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY)
│   │   ├── storageService.ts  # Abstracción única de almacenamiento local (preparado para Capacitor)
│   │   └── offlineGuard.ts    # Lógica de device_id, ventana offline de 8h y anti-retroceso de reloj
│   ├── features/
│   │   ├── auth/              # Login (Google + Correo/Clave), Registro, Recuperar clave, Pantallas de bloqueo
│   │   ├── wheel/             # Rueda SVG 24 segmentos, Selector de Nomenclatura y Tarjeta Única
│   │   ├── progressions/      # Catálogo de 8 progresiones, filtros y gráfico curva SVG
│   │   ├── profile/           # Vista Perfil del DJ (plan, vencimiento, dispositivo, WhatsApp)
│   │   └── admin/             # Panel Admin (listas separadas: Pendientes, Pagos, Free + app_settings)
│   ├── components/            # BottomTabBar, TopHeader, ThemeToggle, RenewalBanner (5 días)
│   ├── types/                 # Tipos TypeScript compartidos (KeyData, UserProfile, NotationMode)
│   ├── App.tsx
│   └── main.tsx
├── .env.example               # Plantilla de variables (nunca subir .env.local a GitHub)
├── .gitignore
└── README.md
```

---

## 4. Esquema SQL y Políticas RLS para Supabase (Ejecutar en Ola 1)

```sql
-- 1. Tipos enumerados
CREATE TYPE user_role AS ENUM ('user', 'admin');
CREATE TYPE access_status_type AS ENUM ('pending', 'free', 'paid', 'suspended');

-- 2. Tabla de perfiles (mínimo operativo, cero datos sensibles)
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

-- 3. Tabla de configuración global editable por el Admin
CREATE TABLE public.app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  admin_whatsapp TEXT NOT NULL DEFAULT '+573000000000',
  renewal_notice_days INTEGER NOT NULL DEFAULT 5,
  offline_max_hours INTEGER NOT NULL DEFAULT 8,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_settings (id) VALUES (1) ON CONFLICT DO NOTHING;

-- 4. Trigger: crear perfil automáticamente en estado 'pending' al registrarse
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. Función auxiliar para verificar si el usuario autenticado es Admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 6. Activar Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Políticas para profiles
CREATE POLICY "Usuario lee su propio perfil"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Usuario vincula su primer device_id si es NULL"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id AND device_id IS NULL)
  WITH CHECK (
    auth.uid() = id
    AND role = 'user'
    AND access_status IN ('free', 'paid')
  );

CREATE POLICY "Admin tiene control total sobre profiles"
  ON public.profiles FOR ALL
  USING (public.is_admin());

-- Políticas para app_settings
CREATE POLICY "Usuarios autenticados leen configuracion"
  ON public.app_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Solo Admin edita configuracion"
  ON public.app_settings FOR UPDATE
  USING (public.is_admin());
```

---

## 5. Flujo de Trabajo en VS Code + GitHub

1. Crear repositorio privado en GitHub (ej. `dj-harmony-pwa`).
2. Mantener la rama `main` siempre estable y desplegable en Cloudflare Pages.
3. Trabajar cada Ola en su propia rama:
   * `feat/ola-1-base-y-datos`
   * `feat/ola-2-rueda-interactiva`
   * `feat/ola-3-auth-y-offline`
   * `feat/ola-4-admin-y-progresiones`
4. Verificar que `.env.local` esté en `.gitignore` antes del primer `git push`.

---

## 6. Checklist de Ejecución por Olas (Guía paso a paso para Claude)

### Ola 1: Fundación, Seguridad y Base Musical
- [x] Inicializar proyecto con Vite (`react-ts`), instalar Tailwind CSS, `lucide-react`, `@supabase/supabase-js` y `vite-plugin-pwa`.
- [x] Configurar variables de entorno en `.env.local` y `.env.example`.
- [x] Ejecutar el script SQL de la Sección 4 en Supabase y promover manualmente la cuenta del dueño a `role = 'admin'`. (ejecutado en v1.0.0)
- [x] Crear `src/services/storageService.ts` (interfaz limpia `get`, `set`, `remove`).
- [x] Crear `src/data/keys24.ts` con las **24 tonalidades exactas** (Camelot `1A–12B`, Clásica EN/ES, Open Key, alteraciones, *mood*, 4 caminos armónicos verificados sin contradicciones y tips de mezcla/EQ).
- [x] Crear `src/data/progressions.ts` con las **8 progresiones** usando exclusivamente IDs válidos de `keys24.ts`.

### Ola 2: Núcleo Musical Interactivo
- [x] Construir componente **Rueda SVG interactiva** de 24 segmentos con **Vista Doble** por defecto y confirmación grande en el centro.
- [x] Construir **Tarjeta Única Activa** debajo de la rueda (en móvil) o al lado derecho (en PC/tablet), con navegación en cadena al tocar cualquier badge de los 4 caminos (`↑ Energía +`, `↔ Continuar`, `↓ Energía -`, `⚡ Salto`).
- [x] Implementar **Selector de Nomenclatura/Software** en el header superior (Vista Doble, Camelot Rekordbox/Serato/VDJ, Open Key Traktor, Teoría Clásica).
- [x] Implementar **Modo Oscuro / Modo Claro** persistente vía `storageService.ts`.

### Ola 3: Identidad, Dispositivo Único y Offline (8 horas)
- [x] Construir pantallas de Auth: Login/Registro (Google OAuth + Correo/Contraseña), recuperación de clave y pantalla **`Pendiente de activación`**. (Correo/Contraseña hecho; Google OAuth → Epic 3, RF-01)
- [x] Implementar `src/services/offlineGuard.ts`:
  * Generación y validación estricta de `device_id` (Opción A: si no coincide con Supabase, bloquear y mostrar WhatsApp del Admin).
  * Pase local offline válido por **8 horas exactas** (`offline_max_hours`) + verificación anti-retroceso de reloj (`now >= last_seen_at`).
- [x] Implementar **Banner de Renovación (≤ 5 días)** para cuentas `Pago` con cuenta regresiva y enlace `https://wa.me/{admin_whatsapp}?text=...` prellenado con el correo del DJ.
- [x] Configurar `vite-plugin-pwa` (Manifest + Service Worker) para precachear toda la app y funcionar sin red.

### Ola 4: Panel Admin, Progresiones y Despliegue Web
- [x] Construir **Panel Admin** (pestaña visible solo si `role === 'admin'`) con 3 listas separadas:
  1. **`Pendientes`:** Botones `Activar Pago (1 mes)` y `Asignar Free`.
  2. **`Pagos`:** Ordenados por vencimiento próximo, con semáforo visual, botón `Renovar +1 mes`, `Resetear dispositivo` y `Suspender`.
  3. **`Free`:** Lista independiente con `Resetear dispositivo`, `Pasar a Pago` y `Suspender`.
- [x] Añadir sección editable de `admin_whatsapp` en Panel Admin.
- [x] Construir módulo de **8 Progresiones** con filtros, curva de energía SVG (Dark/Light) y salto directo a la Rueda.
- [x] Construir vista **Perfil del DJ** (plan, vencimiento, dispositivo vinculado, botón WhatsApp y Cerrar sesión).
- [x] Conectar repositorio de GitHub a **Cloudflare Pages**, probar en Android/iOS en modo avión y documentar `README.md`. (Workers + GitHub Actions, ver `docs/release-v1.0.0-cicd.md`; offline validado en iOS)