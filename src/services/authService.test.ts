import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, fromResult, rpc, state, fakeSupabase } = vi.hoisted(() => {
  const auth = {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
  };
  const fromResult: { value: { data: unknown; error: unknown } } = { value: { data: null, error: null } };
  const cadena = { eq: () => cadena, maybeSingle: () => Promise.resolve(fromResult.value) };
  const rpc = vi.fn();
  const fakeSupabase = { auth, rpc, from: () => ({ select: () => cadena }) };
  // `client` permite simular el cliente Supabase nulo (sin configuración).
  const state: { client: unknown } = { client: fakeSupabase };
  return { auth, fromResult, rpc, state, fakeSupabase };
});

vi.mock('./supabase', () => ({
  get supabase() {
    return state.client;
  },
}));

import { authService } from './authService';

beforeEach(() => {
  vi.clearAllMocks();
  state.client = fakeSupabase;
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: vi.fn() });
});

describe('authService.signIn', () => {
  it('normaliza el correo (trim + minúsculas) antes de llamar a Supabase', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    const r = await authService.signIn('  Foo@Example.COM ', 'clave123');
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'foo@example.com', password: 'clave123' });
    expect(r.error).toBeNull();
  });

  it('401 Invalid API key → mensaje de configuración', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid API key', status: 401 } });
    expect((await authService.signIn('a@b.co', 'x')).error).toContain('mal configurada');
  });

  it('credenciales incorrectas (400) → mensaje de credenciales', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials', status: 400, code: 'invalid_credentials' } });
    expect((await authService.signIn('a@b.co', 'x')).error).toBe('Correo o contraseña incorrectos.');
  });

  it('si la llamada lanza una excepción, devuelve error sin propagar', async () => {
    auth.signInWithPassword.mockRejectedValue(new TypeError('Failed to fetch'));
    expect((await authService.signIn('a@b.co', 'x')).error).toBe('Sin conexión. Revisa tu internet.');
  });
});

describe('authService otros flujos de auth', () => {
  it('signUp y reset normalizan el correo', async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    vi.stubGlobal('window', { location: { origin: 'https://x.test' } });
    expect((await authService.signUp(' A@B.Co ', 'clave123')).needsConfirm).toBe(true);
    expect(auth.signUp).toHaveBeenCalledWith({ email: 'a@b.co', password: 'clave123' });
    await authService.sendPasswordReset(' A@B.Co ');
    expect(auth.resetPasswordForEmail.mock.calls[0][0]).toBe('a@b.co');
  });

  it('updatePassword con excepción devuelve error', async () => {
    auth.updateUser.mockRejectedValue(new Error('Load failed'));
    expect((await authService.updatePassword('nueva123')).error).toContain('Sin conexión');
  });

  it('signOut limpia el pase y cierra solo la sesión local, aunque falle', async () => {
    auth.signOut.mockRejectedValue(new Error('Failed to fetch'));
    await expect(authService.signOut()).resolves.toBeUndefined();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(localStorage.removeItem).toHaveBeenCalledWith('camelot:offline_pass');
  });
});

describe('authService.getProfile', () => {
  it('perfil inexistente: sin error ni offline', async () => {
    fromResult.value = { data: null, error: null };
    expect(await authService.getProfile('u1')).toEqual({ profile: null, offline: false, error: false });
  });

  it('401 JWT expired / 5xx: error=true (NO equivale a «sin perfil»)', async () => {
    fromResult.value = { data: null, error: { message: 'JWT expired', status: 401 } };
    expect(await authService.getProfile('u1')).toEqual({ profile: null, offline: false, error: true });
  });

  it('fallo de red: offline=true', async () => {
    fromResult.value = { data: null, error: { message: 'Failed to fetch' } };
    expect(await authService.getProfile('u1')).toEqual({ profile: null, offline: true, error: false });
  });
});

describe('RPC admin auditadas (F4-02, Ola 3)', () => {
  const casos = [
    {
      nombre: 'adminSetAccess',
      llamar: () => authService.adminSetAccess('u2', 'suspended'),
      rpc: 'admin_set_access',
      args: { target_id: 'u2', p_status: 'suspended' },
    },
    {
      nombre: 'adminResetDevice',
      llamar: () => authService.adminResetDevice('u2'),
      rpc: 'admin_reset_devices',
      args: { target_id: 'u2' },
    },
    {
      nombre: 'adminSetWhatsapp',
      llamar: () => authService.adminSetWhatsapp('+573001112233'),
      rpc: 'admin_set_whatsapp',
      args: { p_value: '+573001112233' },
    },
  ];

  describe.each(casos)('$nombre', ({ llamar, rpc: nombreRpc, args }) => {
    it('éxito: llama a la RPC con los parámetros exactos y devuelve { error: null }', async () => {
      rpc.mockResolvedValue({ data: null, error: null });
      expect(await llamar()).toEqual({ error: null });
      expect(rpc).toHaveBeenCalledWith(nombreRpc, args);
    });

    it('42501 (sin permiso) → mensaje de permiso, sin detalles internos', async () => {
      rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'No tienes permiso para algo interno' } });
      expect(await llamar()).toEqual({ error: 'No tienes permiso para hacer esto.' });
    });

    it('error de red (error devuelto o excepción) → mensaje de sin conexión', async () => {
      rpc.mockResolvedValueOnce({ data: null, error: { message: 'Failed to fetch' } });
      expect((await llamar()).error).toBe('Sin conexión. Revisa tu internet.');
      rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'));
      expect((await llamar()).error).toBe('Sin conexión. Revisa tu internet.');
    });

    it('cliente Supabase nulo → error de configuración sin llamar a la RPC', async () => {
      state.client = null;
      expect(await llamar()).toEqual({ error: 'Supabase no está configurado.' });
      expect(rpc).not.toHaveBeenCalled();
    });

    it('error desconocido de la base de datos no filtra su texto interno', async () => {
      rpc.mockResolvedValue({ data: null, error: { code: 'XX000', message: 'relation "public.secret_tbl" exploded', status: 400 } });
      const r = await llamar();
      expect(r.error).toBe('No se pudo completar la operación. Intenta de nuevo.');
      expect(r.error).not.toContain('secret_tbl');
    });
  });

  it('P0002 (cuenta no encontrada / Admin) y RPC inexistente PGRST202 tienen mensajes propios', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'P0002', message: 'x' } });
    expect((await authService.adminResetDevice('u2')).error).toContain('la cuenta no existe');
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.admin_set_access' } });
    const r = await authService.adminSetAccess('u2', 'free');
    expect(r.error).toContain('aún no está disponible');
    expect(r.error).not.toContain('public.');
  });
});

describe('authService.getSettingsResult', () => {
  it('distingue fallo de lectura de fila inexistente', async () => {
    fromResult.value = { data: null, error: { message: 'boom', status: 500 } };
    expect(await authService.getSettingsResult()).toEqual({ settings: null, error: true });
    fromResult.value = { data: null, error: null };
    expect(await authService.getSettingsResult()).toEqual({ settings: null, error: false });
  });
});
