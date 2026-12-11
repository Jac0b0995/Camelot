import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decideSlotOutcome } from '../features/devices/deviceSlotPolicy';

const { rpc, select, fakeSupabase } = vi.hoisted(() => {
  const rpc = vi.fn();
  const select = vi.fn();
  const fakeSupabase = { rpc, from: () => ({ select }) };
  return { rpc, select, fakeSupabase };
});

vi.mock('./supabase', () => ({ supabase: fakeSupabase }));

import { SLOT_TIMEOUT_MS, deviceSlotService } from './deviceSlotService';

const INPUT = { deviceId: 'dev-local-0001', type: 'desktop', label: 'windows', replace: false } as const;

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('claimSlot: llamada y respuesta válida', () => {
  it('envía los 4 parámetros de la RPC y parsea el estado', async () => {
    rpc.mockResolvedValue({ data: { status: 'registered', remaining_changes: 2 }, error: null });
    const r = await deviceSlotService.claimSlot(INPUT);
    expect(rpc).toHaveBeenCalledWith('claim_device_slot', {
      p_device_id: 'dev-local-0001',
      p_type: 'desktop',
      p_label: 'windows',
      p_replace: false,
    });
    expect(r).toEqual({ status: 'registered', remainingChanges: 2 });
  });

  it('conflict y limit_reached llegan intactos (son los únicos que bloquean)', async () => {
    rpc.mockResolvedValue({ data: { status: 'conflict', remaining_changes: 1 }, error: null });
    expect(decideSlotOutcome(await deviceSlotService.claimSlot(INPUT), true)).toBe('conflict');
    rpc.mockResolvedValue({ data: { status: 'limit_reached', remaining_changes: 0 }, error: null });
    expect(decideSlotOutcome(await deviceSlotService.claimSlot(INPUT), true)).toBe('limit');
  });
});

describe('INV-3: fail-open ante cualquier fallo (despliegue gradual incluido)', () => {
  const FALLOS: [string, () => void][] = [
    ['error de red (rechaza la promesa)', () => rpc.mockRejectedValue(new TypeError('Failed to fetch'))],
    ['error de red (devuelto en error)', () => rpc.mockResolvedValue({ data: null, error: { message: 'Failed to fetch' } })],
    ['401 JWT expired', () => rpc.mockResolvedValue({ data: null, error: { message: 'JWT expired', status: 401 } })],
    ['403', () => rpc.mockResolvedValue({ data: null, error: { message: 'forbidden', status: 403 } })],
    ['500', () => rpc.mockResolvedValue({ data: null, error: { message: 'boom', status: 500 } })],
    ['503', () => rpc.mockResolvedValue({ data: null, error: { message: 'unavailable', status: 503 } })],
    [
      'RPC inexistente PGRST202 (003 aún no ejecutada en producción)',
      () => rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.claim_device_slot', status: 404 } }),
    ],
    ['404 sin código', () => rpc.mockResolvedValue({ data: null, error: { message: 'Not Found', status: 404 } })],
    ['respuesta ilegible', () => rpc.mockResolvedValue({ data: 'basura', error: null })],
    ['estado desconocido', () => rpc.mockResolvedValue({ data: { status: 'nuevo-estado' }, error: null })],
    ['excepción síncrona', () => rpc.mockImplementation(() => { throw new Error('boom'); })],
  ];

  it.each(FALLOS)('%s → null → allow', async (_n, preparar) => {
    preparar();
    const r = await deviceSlotService.claimSlot(INPUT);
    expect(r).toBeNull();
    expect(decideSlotOutcome(r, true)).toBe('allow');
  });

  it('sin cliente Supabase (modo sin nube) → null → allow', async () => {
    vi.resetModules();
    vi.doMock('./supabase', () => ({ supabase: null }));
    const { deviceSlotService: sinNube } = await import('./deviceSlotService');
    const r = await sinNube.claimSlot(INPUT);
    expect(r).toBeNull();
    expect(decideSlotOutcome(r, true)).toBe('allow');
    expect(await sinNube.listMySlots()).toBeNull();
    vi.doUnmock('./supabase');
  });

  it('latencia: la RPC colgada se abandona a los 8 s → null → allow', async () => {
    vi.useFakeTimers();
    rpc.mockReturnValue(new Promise(() => {}));
    const pendiente = deviceSlotService.claimSlot(INPUT);
    await vi.advanceTimersByTimeAsync(SLOT_TIMEOUT_MS + 1);
    const r = await pendiente;
    expect(r).toBeNull();
    expect(decideSlotOutcome(r, true)).toBe('allow');
  });
});

describe('listMySlots', () => {
  it('devuelve filas válidas ordenadas (PC primero)', async () => {
    select.mockResolvedValue({
      data: [
        { device_type: 'mobile', device_id: 'devmobile0001', device_label: 'ios', last_seen_at: null, change_log: [] },
        { device_type: 'desktop', device_id: 'devdesktop001', device_label: 'windows', last_seen_at: null, change_log: [] },
      ],
      error: null,
    });
    const r = await deviceSlotService.listMySlots();
    expect(r?.map((s) => s.device_type)).toEqual(['desktop', 'mobile']);
  });

  it.each([
    ['error devuelto', () => select.mockResolvedValue({ data: null, error: { message: 'x', status: 500 } })],
    ['red rechazada', () => select.mockRejectedValue(new TypeError('Failed to fetch'))],
    ['tabla inexistente (404)', () => select.mockResolvedValue({ data: null, error: { code: '42P01', message: 'relation does not exist', status: 404 } })],
  ])('%s → null (la UI no muestra nada, no bloquea)', async (_n, preparar) => {
    preparar();
    expect(await deviceSlotService.listMySlots()).toBeNull();
  });
});
