import { describe, expect, it } from 'vitest';
import { parseAppMode, themeClasses, wakeLockAction } from './appMode';

describe('parseAppMode', () => {
  it('acepta cabina y cae a estudio en cualquier otro valor', () => {
    expect(parseAppMode('cabina')).toBe('cabina');
    expect(parseAppMode('estudio')).toBe('estudio');
    expect(parseAppMode(null)).toBe('estudio');
    expect(parseAppMode('otro')).toBe('estudio');
  });
});

describe('themeClasses', () => {
  it('cabina fuerza OLED aunque el tema sea claro', () => {
    expect(themeClasses('cabina', 'light')).toEqual({ light: false, dark: true, oled: true });
    expect(themeClasses('cabina', 'dark')).toEqual({ light: false, dark: true, oled: true });
  });
  it('estudio respeta el tema', () => {
    expect(themeClasses('estudio', 'light')).toEqual({ light: true, dark: false, oled: false });
    expect(themeClasses('estudio', 'dark')).toEqual({ light: false, dark: true, oled: false });
  });
});

describe('wakeLockAction', () => {
  it('habilitado y visible sin bloqueo: solicita', () => {
    expect(wakeLockAction(true, 'visible', false)).toBe('request');
  });
  it('habilitado y visible con bloqueo: nada', () => {
    expect(wakeLockAction(true, 'visible', true)).toBe('none');
  });
  it('oculto: nada (el navegador lo libera solo)', () => {
    expect(wakeLockAction(true, 'hidden', false)).toBe('none');
    expect(wakeLockAction(true, 'hidden', true)).toBe('none');
  });
  it('deshabilitado: libera si lo tiene, si no nada', () => {
    expect(wakeLockAction(false, 'visible', true)).toBe('release');
    expect(wakeLockAction(false, 'visible', false)).toBe('none');
    expect(wakeLockAction(false, 'hidden', true)).toBe('release');
  });
});
