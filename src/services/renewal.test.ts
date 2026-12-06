import { describe, expect, it } from 'vitest';
import { estadoVencimiento, urlRenovacion } from './renewal';

const DIA = 24 * 60 * 60 * 1000;
const AHORA = Date.parse('2026-12-06T12:00:00.000Z');
const en = (ms: number) => new Date(AHORA + ms).toISOString();

describe('estadoVencimiento', () => {
  it('vigente: 30 días restantes', () => {
    expect(estadoVencimiento(en(30 * DIA), AHORA)).toEqual({ tipo: 'vigente', dias: 30 });
  });

  it('exactamente 24 h → vigente, 1 día', () => {
    expect(estadoVencimiento(en(DIA), AHORA)).toEqual({ tipo: 'vigente', dias: 1 });
  });

  it('vigente redondea hacia arriba (24 h + 1 ms → 2 días)', () => {
    expect(estadoVencimiento(en(DIA + 1), AHORA)).toEqual({ tipo: 'vigente', dias: 2 });
  });

  it('0 < r < 24 h → hoy', () => {
    expect(estadoVencimiento(en(DIA - 1), AHORA)).toEqual({ tipo: 'hoy', dias: 0 });
    expect(estadoVencimiento(en(1), AHORA)).toEqual({ tipo: 'hoy', dias: 0 });
  });

  it('r = 0 → vencida (0 días)', () => {
    const r = estadoVencimiento(en(0), AHORA);
    expect(r?.tipo).toBe('vencida');
    expect(Math.abs(r?.dias ?? NaN)).toBe(0); // el código devuelve -0 (Math.floor(-0)); equivale a 0
  });

  it('vencida hace 3 días', () => {
    expect(estadoVencimiento(en(-3 * DIA), AHORA)).toEqual({ tipo: 'vencida', dias: 3 });
  });

  it('vencida hace menos de un día → 0 días completos', () => {
    expect(estadoVencimiento(en(-1000), AHORA)).toEqual({ tipo: 'vencida', dias: 0 });
    expect(estadoVencimiento(en(-DIA), AHORA)).toEqual({ tipo: 'vencida', dias: 1 });
  });

  it('fecha null, vacía o inválida → null', () => {
    expect(estadoVencimiento(null, AHORA)).toBeNull();
    expect(estadoVencimiento('', AHORA)).toBeNull();
    expect(estadoVencimiento('no-es-fecha', AHORA)).toBeNull();
  });
});

describe('urlRenovacion', () => {
  it('deja solo dígitos en el número y codifica el texto', () => {
    const url = urlRenovacion('+57 (300) 111-2233', 'dj@invalid.test');
    expect(url.startsWith('https://wa.me/573001112233?text=')).toBe(true);
    const texto = decodeURIComponent(url.split('?text=')[1]);
    expect(texto).toContain('dj@invalid.test');
    expect(url).not.toContain(' ');
    expect(url).not.toContain('+');
  });
});
