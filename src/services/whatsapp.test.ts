import { describe, expect, it } from 'vitest';
import { WHATSAPP_MARCADOR, normalizarWhatsapp, urlWhatsapp, whatsappUtilizable } from './whatsapp';

describe('normalizarWhatsapp', () => {
  it('acepta un número E.164 válido', () => {
    expect(normalizarWhatsapp('+573001112233')).toEqual({ ok: true, valor: '+573001112233' });
  });
  it('limpia espacios, guiones y paréntesis', () => {
    expect(normalizarWhatsapp(' +57 (300) 111-2233 ')).toEqual({ ok: true, valor: '+573001112233' });
  });
  it.each(['abc', '573001112233', '+0123456789', '+57300', '+5730011122334455', '++573001112233'])('rechaza inválido %s', (v) => {
    expect(normalizarWhatsapp(v).ok).toBe(false);
  });
  it('rechaza vacío y solo espacios', () => {
    expect(normalizarWhatsapp('').ok).toBe(false);
    expect(normalizarWhatsapp('   ').ok).toBe(false);
  });
});

describe('whatsappUtilizable', () => {
  it.each(['', '   ', null, undefined, WHATSAPP_MARCADOR, '+57 300 000 0000', 'abc'])('false para %s', (v) => {
    expect(whatsappUtilizable(v as string | null | undefined)).toBe(false);
  });
  it('true para un número real', () => {
    expect(whatsappUtilizable('+573001112233')).toBe(true);
  });
});

describe('urlWhatsapp', () => {
  it('construye la URL solo con dígitos', () => {
    expect(urlWhatsapp('+57 300 111 2233')).toBe('https://wa.me/573001112233');
  });
  it('codifica el texto', () => {
    expect(urlWhatsapp('+573001112233', 'Hola mundo & más')).toBe('https://wa.me/573001112233?text=Hola%20mundo%20%26%20m%C3%A1s');
  });
  it('devuelve null si vacío, inválido o marcador', () => {
    expect(urlWhatsapp('')).toBeNull();
    expect(urlWhatsapp('abc')).toBeNull();
    expect(urlWhatsapp(WHATSAPP_MARCADOR, 'hola')).toBeNull();
    expect(urlWhatsapp(null)).toBeNull();
  });
});
