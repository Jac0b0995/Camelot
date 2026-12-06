import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearControladorUpdate, MIN_GAP_MS, puedeComprobar } from './updateThrottle';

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
