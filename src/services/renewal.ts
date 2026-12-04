const DIA_MS = 24 * 60 * 60 * 1000;

export const DIAS_AVISO = 5;

/** Días que faltan (redondeado hacia arriba). Null si no hay fecha válida. */
export function diasRestantes(expiraEn: string | null, ahora: number = Date.now()): number | null {
  if (!expiraEn) return null;
  const t = Date.parse(expiraEn);
  if (Number.isNaN(t)) return null;
  return Math.ceil((t - ahora) / DIA_MS);
}

export function urlRenovacion(adminWhatsapp: string, email: string): string {
  const numero = adminWhatsapp.replace(/\D/g, '');
  const texto = encodeURIComponent(`Hola, quiero renovar mi membresía de Camelot. Mi correo es ${email}.`);
  return `https://wa.me/${numero}?text=${texto}`;
}
