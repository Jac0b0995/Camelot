import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  updateSW: vi.fn(),
  registerSW: vi.fn(),
  forzador: vi.fn(),
  crearForzadorUpdate: vi.fn(),
  programarChequeos: vi.fn(),
  opts: null as null | {
    onNeedRefresh: () => void;
    onRegisteredSW: (url: string, reg?: unknown) => void;
  },
}));

vi.mock('virtual:pwa-register', () => ({ registerSW: h.registerSW }));
vi.mock('./updateThrottle', () => ({
  crearForzadorUpdate: h.crearForzadorUpdate,
  programarChequeos: h.programarChequeos,
}));

const storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() };

function sinLlamadasAStorage() {
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(storage.removeItem).not.toHaveBeenCalled();
  expect(storage.clear).not.toHaveBeenCalled();
}

async function cargar() {
  return import('./pwaService');
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  h.opts = null;
  h.updateSW.mockReset().mockResolvedValue(undefined);
  h.registerSW.mockReset().mockImplementation((o: typeof h.opts) => {
    h.opts = o;
    return h.updateSW;
  });
  h.forzador.mockReset().mockResolvedValue(undefined);
  h.crearForzadorUpdate.mockReset().mockReturnValue(h.forzador);
  h.programarChequeos.mockReset();
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('navigator', { storage: { persist: vi.fn().mockResolvedValue(true) } });
});

describe('pwaService.apply (INV-3)', () => {
  it('tras initPwa llama a updateSW(true) una vez y no toca localStorage', async () => {
    const { initPwa, pwaUpdate } = await cargar();
    initPwa();
    await pwaUpdate.apply();
    expect(h.updateSW).toHaveBeenCalledTimes(1);
    expect(h.updateSW).toHaveBeenCalledWith(true);
    sinLlamadasAStorage();
  });

  it('antes de initPwa no lanza, no llama a updateSW y no toca localStorage', async () => {
    const { pwaUpdate } = await cargar();
    await expect(pwaUpdate.apply()).resolves.toBeUndefined();
    expect(h.updateSW).not.toHaveBeenCalled();
    sinLlamadasAStorage();
  });

  it('es idempotente en concurrencia y libera applying tras rechazo', async () => {
    const { initPwa, pwaUpdate } = await cargar();
    initPwa();
    let fallar!: (e: Error) => void;
    h.updateSW.mockImplementationOnce(() => new Promise<void>((_, rej) => (fallar = rej)));
    const a = pwaUpdate.apply();
    const b = pwaUpdate.apply();
    expect(h.updateSW).toHaveBeenCalledTimes(1);
    fallar(new Error('fallo'));
    await expect(a).rejects.toThrow('fallo');
    await expect(b).resolves.toBeUndefined();
    await pwaUpdate.apply();
    expect(h.updateSW).toHaveBeenCalledTimes(2);
    sinLlamadasAStorage();
  });
});

describe('pwaService store reactivo', () => {
  it('sin actualización pendiente: snapshot false y sin notificaciones', async () => {
    const { initPwa, pwaUpdate } = await cargar();
    const cb = vi.fn();
    pwaUpdate.subscribe(cb);
    initPwa();
    expect(pwaUpdate.getSnapshot()).toBe(false);
    expect(cb).not.toHaveBeenCalled();
  });

  it('onNeedRefresh pone snapshot true, notifica y respeta unsubscribe', async () => {
    const { initPwa, pwaUpdate } = await cargar();
    const cb = vi.fn();
    const off = pwaUpdate.subscribe(cb);
    initPwa();
    h.opts!.onNeedRefresh();
    expect(pwaUpdate.getSnapshot()).toBe(true);
    expect(cb).toHaveBeenCalledTimes(1);
    off();
    h.opts!.onNeedRefresh();
    expect(cb).toHaveBeenCalledTimes(1);
  });
});

describe('pwaService registro y chequeos', () => {
  it('forzarChequeo antes de registrar no lanza y se dispara al registrarse', async () => {
    const { initPwa, forzarChequeo } = await cargar();
    expect(() => forzarChequeo()).not.toThrow();
    expect(h.forzador).not.toHaveBeenCalled();
    initPwa();
    h.opts!.onRegisteredSW('/sw.js', { update: vi.fn() });
    expect(h.forzador).toHaveBeenCalledTimes(1);
    expect(h.programarChequeos).toHaveBeenCalledTimes(1);
  });

  it('initPwa no lanza si registerSW lanza ni si falta navigator.storage', async () => {
    const { initPwa } = await cargar();
    h.registerSW.mockImplementation(() => {
      throw new Error('sin SW');
    });
    expect(() => initPwa()).not.toThrow();
    h.registerSW.mockImplementation((o: typeof h.opts) => {
      h.opts = o;
      return h.updateSW;
    });
    vi.stubGlobal('navigator', {});
    expect(() => initPwa()).not.toThrow();
  });

  it('initPwa y onRegisteredSW no tocan localStorage', async () => {
    const { initPwa } = await cargar();
    initPwa();
    h.opts!.onRegisteredSW('/sw.js', { update: vi.fn() });
    h.opts!.onRegisteredSW('/sw.js', undefined);
    sinLlamadasAStorage();
  });
});
