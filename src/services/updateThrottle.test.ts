import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearControladorUpdate, crearForzadorUpdate, MIN_GAP_FORZADO_MS, MIN_GAP_MS, puedeComprobar } from './updateThrottle';

describe('crearControladorUpdate', () => {
  let online = true;
  const crear = (update: () => Promise<unknown>) =>
    crearControladorUpdate(update, { now: () => Date.now(), isOnline: () => online });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T12:00:00Z'));
    online = true;
  });
  afterEach(() => vi.useRealTimers());

  it('permite el primer chequeo', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    await crear(update)();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('bloquea antes de 30 s', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const comprobar = crear(update);
    await comprobar();
    vi.advanceTimersByTime(MIN_GAP_MS - 1);
    await comprobar();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('permite de nuevo tras 30 s', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const comprobar = crear(update);
    await comprobar();
    vi.advanceTimersByTime(MIN_GAP_MS);
    await comprobar();
    expect(update).toHaveBeenCalledTimes(2);
  });

  it('bloquea mientras hay un chequeo en vuelo', async () => {
    let fin!: () => void;
    const update = vi
      .fn<() => Promise<void>>()
      .mockImplementationOnce(() => new Promise<void>((r) => (fin = r)))
      .mockResolvedValue(undefined);
    const comprobar = crear(update);
    const primero = comprobar();
    vi.advanceTimersByTime(MIN_GAP_MS * 2);
    await comprobar();
    expect(update).toHaveBeenCalledTimes(1);
    fin();
    await primero;
    await comprobar();
    expect(update).toHaveBeenCalledTimes(2);
  });

  it('salta en silencio sin conexión', async () => {
    online = false;
    const update = vi.fn().mockResolvedValue(undefined);
    await crear(update)();
    expect(update).not.toHaveBeenCalled();
  });

  it('falla en silencio si update() rechaza', async () => {
    const update = vi.fn().mockRejectedValue(new Error('red'));
    await expect(crear(update)()).resolves.toBeUndefined();
    expect(update).toHaveBeenCalledTimes(1);
  });
});

describe('puedeComprobar', () => {
  it('reloj retrocedido → permitido', () => {
    expect(puedeComprobar(10_000, 5_000, MIN_GAP_MS)).toBe(true);
  });
});

describe('crearForzadorUpdate', () => {
  let waiting: unknown = null;
  const onWaiting = vi.fn();
  const crear = (update: () => Promise<unknown>) =>
    crearForzadorUpdate({ update, getWaiting: () => waiting, onWaiting, now: () => Date.now() });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T12:00:00Z'));
    waiting = null;
    onWaiting.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('con waiting avisa de inmediato y no llama a update (sin red)', async () => {
    waiting = {};
    const update = vi.fn().mockResolvedValue(undefined);
    const forzar = crear(update);
    await forzar();
    await forzar();
    expect(onWaiting).toHaveBeenCalledTimes(2);
    expect(update).not.toHaveBeenCalled();
  });

  it('primer chequeo llama a update; antes de 10 s no repite; a los 10 s sí', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const forzar = crear(update);
    await forzar();
    vi.advanceTimersByTime(MIN_GAP_FORZADO_MS - 1);
    await forzar();
    expect(update).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    await forzar();
    expect(update).toHaveBeenCalledTimes(2);
  });

  it('vuelo único: no lanza otro update mientras hay uno en curso', async () => {
    let fin!: () => void;
    const update = vi.fn<() => Promise<void>>().mockImplementationOnce(() => new Promise<void>((r) => (fin = r)));
    const forzar = crear(update);
    const primero = forzar();
    vi.advanceTimersByTime(MIN_GAP_FORZADO_MS * 2);
    await forzar();
    expect(update).toHaveBeenCalledTimes(1);
    fin();
    await primero;
  });

  it('si update rechaza: no propaga y el throttle de 10 s sigue vigente', async () => {
    const update = vi.fn().mockRejectedValue(new Error('red'));
    const forzar = crear(update);
    await expect(forzar()).resolves.toBeUndefined();
    await forzar();
    expect(update).toHaveBeenCalledTimes(1);
    expect(onWaiting).not.toHaveBeenCalled();
  });
});
