import { supabase } from './supabase';
import {
  parseSlotResponse,
  slotsFromRows,
  type DeviceLabel,
  type DeviceSlotRow,
  type DeviceType,
  type SlotClaimResponse,
} from '../features/devices/deviceSlotPolicy';

/** Si el servidor tarda más, se abandona la comprobación (fail-open, INV-3): nunca retiene al DJ. */
export const SLOT_TIMEOUT_MS = 8_000;

function conTimeout<T>(p: PromiseLike<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const id = setTimeout(() => resolve(null), ms);
    Promise.resolve(p).then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      () => {
        clearTimeout(id);
        resolve(null);
      },
    );
  });
}

export interface ClaimInput {
  deviceId: string;
  type: DeviceType;
  label: DeviceLabel;
  replace: boolean;
}

export const deviceSlotService = {
  /**
   * Registra/verifica el slot de este equipo (RPC `claim_device_slot`).
   * Devuelve null ante CUALQUIER fallo (sin red, 401, 5xx, timeout, RPC aún inexistente PGRST202/404,
   * respuesta ilegible): el llamador lo interpreta como «permitir» (fail-open).
   */
  async claimSlot(input: ClaimInput): Promise<SlotClaimResponse | null> {
    if (!supabase) return null;
    try {
      const r = await conTimeout(
        supabase.rpc('claim_device_slot', {
          p_device_id: input.deviceId,
          p_type: input.type,
          p_label: input.label,
          p_replace: input.replace,
        }),
        SLOT_TIMEOUT_MS,
      );
      if (!r || r.error) return null;
      return parseSlotResponse(r.data);
    } catch {
      return null;
    }
  },

  /** Slots del usuario actual (RLS: solo los suyos). Null si no se pudo leer. */
  async listMySlots(): Promise<DeviceSlotRow[] | null> {
    if (!supabase) return null;
    try {
      const r = await conTimeout(
        supabase.from('device_slots').select('device_type,device_id,device_label,last_seen_at,change_log'),
        SLOT_TIMEOUT_MS,
      );
      if (!r || r.error) return null;
      return slotsFromRows(r.data);
    } catch {
      return null;
    }
  },
};
