// Reglas puras de «1 PC + 1 Móvil» (F4-01, ADR-003). Sin red, sin DOM, sin Supabase (INV-3).
// El servidor decide (RPC `claim_device_slot`); aquí solo se clasifica el equipo y se
// interpreta la respuesta con fail-open: ante cualquier duda NO se bloquea al DJ.

export type DeviceType = 'desktop' | 'mobile'
export type DeviceLabel = 'windows' | 'macos' | 'linux' | 'ios' | 'android' | 'other'

export const DEVICE_TYPES: readonly DeviceType[] = ['desktop', 'mobile']
export const DEVICE_LABELS: readonly DeviceLabel[] = ['windows', 'macos', 'linux', 'ios', 'android', 'other']

/** Máximo de reemplazos por usuario (sumando ambos slots) dentro de la ventana. */
export const MAX_CHANGES = 2
export const CHANGE_WINDOW_DAYS = 30
export const CHANGE_WINDOW_MS = CHANGE_WINDOW_DAYS * 24 * 3_600_000

/** Señales mínimas del navegador; todas opcionales (entorno `node` / navegadores raros). */
export interface DeviceEnv {
  userAgent?: string
  platform?: string
  maxTouchPoints?: number
  coarsePointer?: boolean
}

const RE_MOBILE_UA = /android|iphone|ipod|ipad|mobile/
const RE_MAC = /macintosh|macintel|mac os x/

/** iPadOS 13+ se identifica como Mac pero con pantalla táctil múltiple. */
function esIpadComoMac(ua: string, platform: string, touch: number): boolean {
  return touch > 1 && (RE_MAC.test(ua) || platform.includes('mac'))
}

function normalizar(env: DeviceEnv) {
  return {
    ua: (env.userAgent ?? '').toLowerCase(),
    platform: (env.platform ?? '').toLowerCase(),
    touch: Number.isFinite(env.maxTouchPoints) ? (env.maxTouchPoints as number) : 0,
  }
}

/** Clasificación determinista: `mobile` (teléfono/tablet) o `desktop`. */
export function classifyDevice(env: DeviceEnv): DeviceType {
  const { ua, platform, touch } = normalizar(env)
  if (RE_MOBILE_UA.test(ua)) return 'mobile'
  if (esIpadComoMac(ua, platform, touch)) return 'mobile'
  // Sin ninguna pista de sistema, un puntero táctil grueso indica móvil.
  if (!ua && !platform && env.coarsePointer === true) return 'mobile'
  return 'desktop'
}

/** Familia gruesa del sistema (nunca el User-Agent completo: sin fingerprint, INV-1). */
export function coarseLabel(env: DeviceEnv): DeviceLabel {
  const { ua, platform, touch } = normalizar(env)
  if (ua.includes('android')) return 'android'
  if (/iphone|ipod|ipad/.test(ua) || esIpadComoMac(ua, platform, touch)) return 'ios'
  if (ua.includes('windows') || platform.startsWith('win')) return 'windows'
  if (RE_MAC.test(ua) || platform.includes('mac')) return 'macos'
  if (/linux|x11/.test(ua) || platform.includes('linux')) return 'linux'
  return 'other'
}

const RE_DEVICE_ID = /^[A-Za-z0-9_-]{8,64}$/

/** Mismo formato que el CHECK de la BD: UUID aleatorio de la app (incluye el fallback `d-…`). */
export function isValidDeviceId(id: unknown): id is string {
  return typeof id === 'string' && RE_DEVICE_ID.test(id)
}

export type SlotClaimStatus =
  | 'ok'
  | 'registered'
  | 'replaced'
  | 'conflict'
  | 'limit_reached'
  | 'admin_exempt'
  | 'not_approved'
  | 'invalid_device_type'
  | 'invalid_type'
  | 'invalid_device_id'
  | 'invalid_label'
  | 'unauthenticated'

const STATUSES: readonly SlotClaimStatus[] = [
  'ok',
  'registered',
  'replaced',
  'conflict',
  'limit_reached',
  'admin_exempt',
  'not_approved',
  'invalid_device_type',
  'invalid_type',
  'invalid_device_id',
  'invalid_label',
  'unauthenticated',
]

export interface SlotClaimResponse {
  status: SlotClaimStatus
  remainingChanges: number | null
}

/** Interpreta el jsonb de la RPC. Forma o estado desconocido → null (el llamador abre, fail-open). */
export function parseSlotResponse(raw: unknown): SlotClaimResponse | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const status = STATUSES.find((s) => s === r.status)
  if (!status) return null
  const n = r.remaining_changes
  return { status, remainingChanges: typeof n === 'number' && Number.isFinite(n) ? n : null }
}

export type SlotOutcome = 'allow' | 'conflict' | 'limit'

/**
 * Único punto donde un slot puede bloquear. Solo `conflict` y `limit_reached` EXPLÍCITOS del servidor,
 * con conexión, bloquean. Offline, error, 401/5xx, timeout, RPC inexistente (null) o estado
 * desconocido → `allow` (INV-3: nunca expulsar al DJ por un fallo de la comprobación).
 */
export function decideSlotOutcome(res: SlotClaimResponse | null, online: boolean): SlotOutcome {
  if (!online || res === null) return 'allow'
  if (res.status === 'conflict') return 'conflict'
  if (res.status === 'limit_reached') return 'limit'
  return 'allow'
}

export type SlotBlockReason = 'slot_conflict' | 'slot_limit'

export function isSlotBlock(reason: string): reason is SlotBlockReason {
  return reason === 'slot_conflict' || reason === 'slot_limit'
}

export interface DeviceSlotRow {
  device_type: DeviceType
  device_id: string
  device_label: DeviceLabel | null
  last_seen_at: string | null
  change_log: string[]
}

/** Filas válidas de `device_slots`, con el PC primero. Descarta lo que no cumple el esquema. */
export function slotsFromRows(raw: unknown): DeviceSlotRow[] {
  if (!Array.isArray(raw)) return []
  const out: DeviceSlotRow[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const r = item as Record<string, unknown>
    const tipo = DEVICE_TYPES.find((t) => t === r.device_type)
    if (!tipo || !isValidDeviceId(r.device_id)) continue
    const label = DEVICE_LABELS.find((l) => l === r.device_label) ?? null
    out.push({
      device_type: tipo,
      device_id: r.device_id,
      device_label: label,
      last_seen_at: typeof r.last_seen_at === 'string' ? r.last_seen_at : null,
      change_log: Array.isArray(r.change_log) ? r.change_log.filter((x): x is string => typeof x === 'string') : [],
    })
  }
  return out.sort((a, b) => DEVICE_TYPES.indexOf(a.device_type) - DEVICE_TYPES.indexOf(b.device_type))
}

/** Reemplazos que aún quedan: máx. 2 en 30 días sumando TODOS los slots del usuario. */
export function remainingChanges(slots: readonly Pick<DeviceSlotRow, 'change_log'>[], nowMs: number): number {
  let recientes = 0
  for (const s of slots) {
    for (const iso of s.change_log) {
      const t = Date.parse(iso)
      if (Number.isFinite(t) && t > nowMs - CHANGE_WINDOW_MS) recientes += 1
    }
  }
  return Math.max(0, MAX_CHANGES - recientes)
}
