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
