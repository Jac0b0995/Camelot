/** Marcador de fábrica de `app_settings.admin_whatsapp` (001). NO es un número real. */
export const WHATSAPP_MARCADOR = '+573000000000';

export type ResultadoWhatsapp = { ok: true; valor: string } | { ok: false; error: string };

/** Quita espacios, guiones y paréntesis; exige formato internacional E.164 (+ y 8 a 15 dígitos). */
export function normalizarWhatsapp(entrada: string): ResultadoWhatsapp {
  const limpio = (entrada ?? '').replace(/[\s\-()]/g, '');
  if (!limpio) return { ok: false, error: 'Escribe un número de WhatsApp.' };
  if (!/^\+[1-9]\d{7,14}$/.test(limpio)) {
    return { ok: false, error: 'Formato inválido. Usa el formato internacional, por ejemplo +57 y el número.' };
  }
  return { ok: true, valor: limpio };
}

/** true solo si hay un número válido que no sea el marcador de fábrica. */
export function whatsappUtilizable(valor: string | null | undefined): boolean {
  if (!valor || !valor.trim()) return false;
  const r = normalizarWhatsapp(valor);
  return r.ok && r.valor !== WHATSAPP_MARCADOR;
}

/** `https://wa.me/<dígitos>[?text=…]`, o null si el número no es utilizable. */
export function urlWhatsapp(numero: string | null | undefined, texto?: string): string | null {
  if (!whatsappUtilizable(numero)) return null;
  const r = normalizarWhatsapp(numero as string);
  if (!r.ok) return null;
  const base = `https://wa.me/${r.valor.replace(/\D/g, '')}`;
  return texto ? `${base}?text=${encodeURIComponent(texto)}` : base;
}
