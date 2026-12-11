import { estadoVencimiento } from '../../services/renewal';
import type { Profile } from '../../types';

export type Categoria = 'admin' | 'free' | 'paid' | 'expired' | 'pending' | 'suspended';
export type Filtro = 'todos' | 'pending' | 'paid' | 'expired' | 'free' | 'suspended';

export const FILTROS: { id: Filtro; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'paid', label: 'Pagos activos' },
  { id: 'expired', label: 'Vencidos' },
  { id: 'free', label: 'Free' },
  { id: 'suspended', label: 'Suspendidos' },
];

export const ETIQUETA: Record<Categoria, string> = {
  admin: 'Admin',
  free: 'Free',
  paid: 'Pago',
  expired: 'Vencido',
  pending: 'Pendiente',
  suspended: 'Suspendido',
};

/** Tipo de cuenta. `paid` sin fecha válida o ya vencida cuenta como Vencido (igual que S1). */
export function categoria(p: Profile, nowMs: number): Categoria {
  if (p.role === 'admin') return 'admin';
  if (p.access_status === 'paid') {
    const e = estadoVencimiento(p.membership_expires_at, nowMs);
    return e && e.tipo !== 'vencida' ? 'paid' : 'expired';
  }
  return p.access_status;
}

/** Texto de días solo para Pago/Vencido; null para el resto. */
export function textoDias(p: Profile, nowMs: number): string | null {
  const c = categoria(p, nowMs);
  if (c !== 'paid' && c !== 'expired') return null;
  const e = estadoVencimiento(p.membership_expires_at, nowMs);
  if (!e) return 'Sin fecha de vencimiento';
  if (e.tipo === 'hoy') return 'Vence hoy';
  if (e.tipo === 'vigente') return e.dias === 1 ? '1 día restante' : `${e.dias} días restantes`;
  return e.dias === 0 ? 'Vencido hoy' : `Vencido hace ${e.dias} ${e.dias === 1 ? 'día' : 'días'}`;
}

const PRIORIDAD: Record<Categoria, number> = { pending: 0, expired: 1, paid: 2, free: 3, suspended: 4, admin: 5 };

export function filtrarYOrdenar(lista: Profile[], filtro: Filtro, busqueda: string, nowMs: number): Profile[] {
  const q = busqueda.trim().toLowerCase();
  return lista
    .filter((p) => {
      const c = categoria(p, nowMs);
      if (filtro !== 'todos' && c !== filtro) return false;
      return !q || p.email.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      const ca = categoria(a, nowMs);
      const cb = categoria(b, nowMs);
      if (ca !== cb) return PRIORIDAD[ca] - PRIORIDAD[cb];
      if (ca === 'paid') {
        const d = Date.parse(a.membership_expires_at ?? '') - Date.parse(b.membership_expires_at ?? '');
        if (d) return d;
      }
      return a.email.localeCompare(b.email);
    });
}

export type Accion = 'free' | 'credit' | 'suspend' | 'reset';

/** Acciones visibles por fila. Admin: ninguna (solo lectura). `reset` solo con dispositivo vinculado. */
export function accionesDisponibles(cat: Categoria, tieneDispositivo = false): Accion[] {
  let acciones: Accion[];
  switch (cat) {
    case 'admin':
      return [];
    case 'free':
      acciones = ['credit', 'suspend'];
      break;
    case 'suspended':
      acciones = ['free', 'credit'];
      break;
    default:
      acciones = ['free', 'credit', 'suspend'];
  }
  return tieneDispositivo ? [...acciones, 'reset'] : acciones;
}

/** Bajar a Free borra el vencimiento (irrecuperable): paid/expired exigen confirmación. */
export function requiereConfirmarFree(cat: Categoria): boolean {
  return cat === 'paid' || cat === 'expired';
}

const MS_30_DIAS = 30 * 24 * 60 * 60 * 1000;

/** Nuevo vencimiento (ms) tras acreditar: mismo cálculo que la RPC `admin_credit_30_days`. */
export function vencimientoTrasAcreditar(p: Profile, nowMs: number): number {
  const actual = p.membership_expires_at ? Date.parse(p.membership_expires_at) : NaN;
  const base = p.access_status === 'paid' && Number.isFinite(actual) && actual > nowMs ? actual : nowMs;
  return base + MS_30_DIAS;
}

export function formatoFecha(iso: string | null | undefined): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return 'Sin acreditación registrada';
  return new Date(t).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
}
