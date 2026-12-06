const DIA_MS = 24 * 60 * 60 * 1000;

export const DIAS_AVISO = 5;

export interface EstadoVencimiento {
  tipo: 'vigente' | 'hoy' | 'vencida';
  /** vigente: días restantes (hacia arriba). vencida: días completos desde el vencimiento. hoy: 0. */
  dias: number;
}

/**
 * r = vencimiento − ahora.
 * r <= 0 → vencida (dias = floor(−r / DIA)); 0 < r < 24 h → hoy; r >= 24 h → vigente (dias = ceil(r / DIA)).
 * Null si no hay fecha válida.
 */
export function estadoVencimiento(expiraEn: string | null, ahoraMs: number = Date.now()): EstadoVencimiento | null {
  if (!expiraEn) return null;
  const t = Date.parse(expiraEn);
  if (Number.isNaN(t)) return null;
  const r = t - ahoraMs;
  if (r <= 0) return { tipo: 'vencida', dias: Math.floor(-r / DIA_MS) };
  if (r < DIA_MS) return { tipo: 'hoy', dias: 0 };
  return { tipo: 'vigente', dias: Math.ceil(r / DIA_MS) };
}

export function urlRenovacion(adminWhatsapp: string, email: string): string {
  const numero = adminWhatsapp.replace(/\D/g, '');
  const texto = encodeURIComponent(`Hola, quiero renovar mi membresía de Camelot. Mi correo es ${email}.`);
  return `https://wa.me/${numero}?text=${texto}`;
}
