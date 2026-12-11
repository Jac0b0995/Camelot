import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, fakeSupabase } = vi.hoisted(() => {
  const rpc = vi.fn();
  return { rpc, fakeSupabase: { rpc } };
});

vi.mock('./supabase', () => ({ supabase: fakeSupabase }));

import {
  __resetForTests,
  buildReport,
  flushQueue,
  initErrorReporting,
  reportError,
  sanitizeText,
  uaFamily,
  type ReportEnv,
} from './errorReportService';

const ENV: ReportEnv = {
  pathname: '/crate',
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36',
  coarsePointer: false,
  appVersion: '2.0.0',
};

function setOnline(v: boolean) {
  vi.stubGlobal('navigator', { onLine: v, userAgent: ENV.userAgent });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  __resetForTests();
  setOnline(true);
});

describe('sanitizeText', () => {
  it('quita URLs, emails, JWT y sb_', () => {
    const s = sanitizeText(
      'fallo en https://x.supabase.co/a?k=1 de a@b.com con eyJabc.def.ghi y sb_publishable_abc123',
      500,
    );
    expect(s).not.toMatch(/https?:|@|eyJ|sb_/);
  });
  it('quita rutas de archivos de chunks', () => {
    expect(sanitizeText('at X (/assets/index-abc.js:1:2)', 200)).not.toMatch(/assets|\.js/);
  });
  it('trunca a 500/1000/200', () => {
    const r = buildReport(Object.assign(new Error('a '.repeat(600)), { stack: 'b '.repeat(900) }), 'c '.repeat(300), ENV);
    expect(r.p_message.length).toBeLessThanOrEqual(500);
    expect(r.p_stack_digest!.length).toBeLessThanOrEqual(1000);
    expect(r.p_component!.length).toBeLessThanOrEqual(200);
  });
});

describe('buildReport', () => {
  it('route solo pathname, sin query ni hash', () => {
    expect(buildReport(new Error('x'), null, { ...ENV, pathname: '/a?x=1#h' }).p_route).toBe('/a');
  });
  it('no incluye userAgent crudo y respeta el patrón del servidor', () => {
    const r = buildReport(new Error('x'), null, ENV);
    expect(r.p_user_agent_family).toBe('Chrome Windows');
    expect(JSON.stringify(r)).not.toContain('Mozilla');
  });
  it('uaFamily cae a Unknown si queda vacío', () => {
    expect(uaFamily('')).toBe('Unknown');
  });
  it('device_type mobile con puntero táctil; mensaje vacío → texto por defecto', () => {
    const r = buildReport('', null, { ...ENV, coarsePointer: true });
    expect(r.p_device_type).toBe('mobile');
    expect(r.p_message).toBe('Error desconocido');
  });
});

describe('reportError / flushQueue', () => {
  it('online: llama a la RPC log_client_error', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await reportError(new Error('boom'), 'at App');
    expect(rpc).toHaveBeenCalledWith('log_client_error', expect.objectContaining({ p_message: 'boom' }));
  });

  it('offline: encola sin llamar a la RPC; al volver la red vacía la cola', async () => {
    setOnline(false);
    await reportError(new Error('boom'));
    expect(rpc).not.toHaveBeenCalled();
    setOnline(true);
    rpc.mockResolvedValue({ data: null, error: null });
    await flushQueue();
    expect(rpc).toHaveBeenCalledTimes(1);
    await flushQueue();
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('RPC con error o que lanza: no lanza y deja el reporte en cola', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } });
    await expect(reportError(new Error('e1'))).resolves.toBeUndefined();
    rpc.mockRejectedValueOnce(new Error('red'));
    await expect(reportError(new Error('e2'))).resolves.toBeUndefined();
    rpc.mockResolvedValue({ data: null, error: null });
    await flushQueue();
    expect(rpc).toHaveBeenCalledTimes(4);
  });

  it('flushQueue concurrente no duplica envíos (isFlushing)', async () => {
    setOnline(false);
    await reportError(new Error('uno'));
    setOnline(true);
    rpc.mockImplementation(() => new Promise((r) => setTimeout(() => r({ data: null, error: null }), 5)));
    await Promise.all([flushQueue(), flushQueue()]);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('la cola se acota a 10 elementos', async () => {
    setOnline(false);
    for (let i = 0; i < 15; i++) await reportError(new Error(`err ${i}`));
    setOnline(true);
    rpc.mockResolvedValue({ data: null, error: null });
    await flushQueue();
    expect(rpc).toHaveBeenCalledTimes(10);
  });

  it('deduplica reportes idénticos en cola', async () => {
    setOnline(false);
    await reportError(new Error('igual'));
    await reportError(new Error('igual'));
    setOnline(true);
    rpc.mockResolvedValue({ data: null, error: null });
    await flushQueue();
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});

describe('cola camelot:errq (INV-3 / INV-6)', () => {
  const KEY = 'camelot:errq';
  const OK = { data: null, error: null };
  let store: Map<string, string>;

  const cola = () => (JSON.parse(store.get(KEY) ?? '[]') as { p_message: string }[]).map((x) => x.p_message);
  const enviados = () => rpc.mock.calls.map((c) => (c[1] as { p_message: string }).p_message);
  const encolar = async (n: number) => {
    setOnline(false);
    for (let i = 0; i < n; i++) await reportError(new Error(`err ${i}`));
  };

  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
    });
    setOnline(true);
  });

  it('tope MAX_QUEUE: 15 errores dejan los 10 más recientes en orden FIFO', async () => {
    await encolar(15);
    expect(cola()).toEqual(Array.from({ length: 10 }, (_, i) => `err ${i + 5}`));
  });

  it('de 10 a 11 elementos descarta solo err 0', async () => {
    await encolar(10);
    expect(cola()).toHaveLength(10);
    await reportError(new Error('err 10'));
    expect(cola()).toEqual(Array.from({ length: 10 }, (_, i) => `err ${i + 1}`));
  });

  it('flush exitoso envía en orden y vacía la cola', async () => {
    await encolar(15);
    setOnline(true);
    rpc.mockResolvedValue(OK);
    await flushQueue();
    expect(enviados()).toEqual(Array.from({ length: 10 }, (_, i) => `err ${i + 5}`));
    expect(cola()).toEqual([]);
    rpc.mockClear();
    await flushQueue();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('fallo parcial (ok, ok, error) conserva los 8 restantes en orden', async () => {
    await encolar(10);
    setOnline(true);
    rpc
      .mockResolvedValueOnce(OK)
      .mockResolvedValueOnce(OK)
      .mockResolvedValueOnce({ data: null, error: { message: 'x' } });
    await expect(flushQueue()).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledTimes(3);
    expect(cola()).toEqual(Array.from({ length: 8 }, (_, i) => `err ${i + 2}`));
  });

  it('fallo de red conserva la cola, no lanza y libera isFlushing', async () => {
    await encolar(3);
    setOnline(true);
    rpc.mockRejectedValue(new Error('red'));
    await expect(flushQueue()).resolves.toBeUndefined();
    expect(cola()).toEqual(['err 0', 'err 1', 'err 2']);
    rpc.mockReset().mockResolvedValue(OK);
    await flushQueue();
    expect(cola()).toEqual([]);
  });

  it('offline: flushQueue no llama a la RPC y deja la cola intacta', async () => {
    await encolar(3);
    await flushQueue();
    expect(rpc).not.toHaveBeenCalled();
    expect(cola()).toEqual(['err 0', 'err 1', 'err 2']);
  });

  it('al volver online el listener vacía la cola', async () => {
    const listeners: Record<string, () => void> = {};
    vi.stubGlobal('addEventListener', (ev: string, fn: () => void) => {
      listeners[ev] = fn;
    });
    setOnline(false);
    initErrorReporting();
    expect(listeners.online).toBeTypeOf('function');
    await reportError(new Error('pendiente'));
    expect(cola()).toEqual(['pendiente']);
    setOnline(true);
    rpc.mockResolvedValue(OK);
    listeners.online();
    await vi.waitFor(() => expect(cola()).toEqual([]));
    expect(enviados()).toEqual(['pendiente']);
  });

  it('no persiste ni envía PII ni secretos', async () => {
    const err = Object.assign(new Error('fallo a@b.com en https://x.supabase.co/p?t=abc eyJhbGci.carga.firma sb_secret_corto'), {
      stack: 'Error\n at f (/src/app/mod.js:1:2)',
    });
    setOnline(false);
    await reportError(err, 'at Comp (/src/app/c.js:3:4)');
    setOnline(true);
    rpc.mockResolvedValue(OK);
    const persistido = store.get(KEY) ?? '';
    await flushQueue();
    for (const texto of [persistido, JSON.stringify(rpc.mock.calls)]) {
      expect(texto).not.toMatch(/@|http|eyJ|sb_|service_role|Mozilla|\.js/);
    }
  });

  it('el payload tiene exactamente las 7 claves de ErrorPayload', async () => {
    rpc.mockResolvedValue(OK);
    await reportError(new Error('boom'), 'at App');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(Object.keys(rpc.mock.calls[0][1] as object).sort()).toEqual(
      [
        'p_app_version',
        'p_component',
        'p_device_type',
        'p_message',
        'p_route',
        'p_stack_digest',
        'p_user_agent_family',
      ].sort(),
    );
  });
});
