import { describe, expect, it } from 'vitest';
import { KEYS_24 } from '../data/keys24';
import { MIX_MOVES } from '../data/moves';
import { safeBreaks } from '../features/crate/crateBreaks';
import { DEVICE_LABELS, DEVICE_TYPES } from '../features/devices/deviceSlotPolicy';
import { INTENT_IDS } from '../features/crate/crateIntents';
import { ERR_CODES, NOTICE_CODES, WARN_CODES, errorKey, messageKey, warningKey } from '../features/crate/crateMessages';
import { en } from './en';
import { es } from './es';
import { DICTS, fmt, otherLang, resolveLang } from './i18n';

describe('resolveLang', () => {
  it('usa el idioma guardado si es válido', () => {
    expect(resolveLang('en', 'es-CO')).toBe('en');
    expect(resolveLang('es', 'en-US')).toBe('es');
  });
  it('ignora valores guardados inválidos y usa el navegador', () => {
    expect(resolveLang('fr', 'en-US')).toBe('en');
    expect(resolveLang(null, 'es-CO')).toBe('es');
    expect(resolveLang(42, 'EN')).toBe('en');
  });
  it('por defecto es español', () => {
    expect(resolveLang(null, undefined)).toBe('es');
    expect(resolveLang(null, 'de-DE')).toBe('es');
  });
  it('otherLang alterna', () => {
    expect(otherLang('es')).toBe('en');
    expect(otherLang('en')).toBe('es');
  });
});

describe('fmt', () => {
  it('interpola parámetros', () => {
    expect(fmt('Ir a {key}', { key: '8B' })).toBe('Ir a 8B');
    expect(fmt('{a}-{a}', { a: 1 })).toBe('1-1');
  });
  it('deja el marcador si falta el parámetro', () => {
    expect(fmt('Ir a {key}')).toBe('Ir a {key}');
  });
});

function paths(o: unknown, prefix = ''): string[] {
  if (Array.isArray(o)) return [prefix + '[' + o.length + ']', ...o.flatMap((v, i) => paths(v, `${prefix}[${i}]`))];
  if (o && typeof o === 'object') {
    return Object.entries(o).flatMap(([k, v]) => paths(v, prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
}

describe('paridad ES/EN', () => {
  it('misma estructura exacta (claves y longitudes de listas)', () => {
    const pe = new Set(paths(es));
    const pn = new Set(paths(en));
    const soloEs = [...pe].filter((p) => !pn.has(p)).sort();
    const soloEn = [...pn].filter((p) => !pe.has(p)).sort();
    expect({ 'solo-en-es': soloEs, 'solo-en-en': soloEn }).toEqual({ 'solo-en-es': [], 'solo-en-en': [] });
  });
  it('ninguna cadena vacía (reporta la ruta exacta)', () => {
    for (const [lang, d] of Object.entries(DICTS)) {
      const walk = (o: unknown, path: string): void => {
        if (typeof o === 'string') expect(o.trim().length, `${lang}:${path}`).toBeGreaterThan(0);
        else if (o && typeof o === 'object') Object.entries(o).forEach(([k, v]) => walk(v, path ? `${path}.${k}` : k));
      };
      walk(d, '');
    }
  });
  it('todo string con {param} tiene los mismos marcadores en es y en', () => {
    const leaves = (o: unknown, path = ''): [string, string][] => {
      if (typeof o === 'string') return [[path, o]];
      if (o && typeof o === 'object') return Object.entries(o).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
      return [];
    };
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    const enMap = new Map(leaves(en));
    for (const [p, v] of leaves(es)) expect(ph(enMap.get(p) ?? ''), p).toBe(ph(v));
    for (const k of ['auth.membership.waExpired', 'auth.membership.waSuspended']) {
      expect(enMap.get(k)).toContain('{email}');
    }
  });
  it('cubre las 24 tonalidades y los 10 movimientos', () => {
    for (const d of [es, en]) {
      expect(Object.keys(d.mood)).toHaveLength(24);
      expect(Object.keys(d.moves)).toHaveLength(MIX_MOVES.length);
      expect(d.rescue).toHaveLength(3);
      for (const k of KEYS_24) expect(d.mood[k.id]).toBeTruthy();
    }
  });
  it('los marcadores {param} coinciden entre idiomas', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    const a = paths(es).length;
    expect(a).toBe(paths(en).length);
    for (const key of ['common.version', 'card.aria', 'card.enharmonic', 'card.goTo', 'card.movesAria', 'cabina.anchorAria', 'crate.confirmReplaceBody', 'crate.confirmClearBody', 'crate.count', 'crate.showing', 'crate.more', 'crate.trackAria', 'crate.warnItem', 'crate.filters.playlistNone', 'crate.filters.playlistOption', 'crate.cabina.anchor', 'crate.cabina.anchorBpm', 'crate.badge.morePlaylists', 'crate.edit.keyAria', 'crate.edit.roleAria', 'crate.stats.summary', 'crate.stats.total', 'crate.stats.missingKey', 'crate.stats.missingBpm', 'crate.stats.bpmRange', 'crate.stats.keyButton', 'crate.stats.keyButtonAria', 'crate.stats.saturatedButton', 'crate.intent.openActive', 'crate.breaks.target', 'crate.breaks.tracks', 'crate.breaks.noTracks', 'crate.breaks.jump', 'crate.breaks.jumpAria', 'crate.scope.backTo', 'devices.limit.conflictBody', 'devices.limit.replace', 'devices.limit.contactMsg', 'devices.profile.slot']) {
      const get = (d: object) => key.split('.').reduce<unknown>((x, p) => (x as Record<string, unknown>)[p], d) as string;
      expect(ph(get(en))).toBe(ph(get(es)));
    }
  });
});

describe('calibración direccional de mood (CHARTER: sin etiquetas rígidas)', () => {
  it('ningún mood usa triste/feliz/sad/happy', () => {
    for (const d of [es, en]) {
      for (const m of Object.values(d.mood)) expect(m).not.toMatch(/triste|feliz|\bsad\b|\bhappy\b/i);
    }
  });
});

describe('claves de crateMessages en el diccionario', () => {
  const get = (d: object, key: string) => key.split('.').reduce<unknown>((x, part) => (x as Record<string, unknown> | undefined)?.[part], d);
  it('cada clave existe en es y en con texto no vacío', () => {
    const keys = [
      ...ERR_CODES.map(errorKey),
      ...WARN_CODES.map((c) => warningKey(c) as string),
      ...NOTICE_CODES.map(messageKey),
    ];
    expect(keys.length).toBeGreaterThan(0);
    for (const d of [es, en]) {
      for (const k of keys) {
        const v = get(d, k);
        expect(typeof v, k).toBe('string');
        expect((v as string).trim().length, k).toBeGreaterThan(0);
      }
    }
  });
});

describe('F4-01: dispositivos 1 PC + 1 Móvil', () => {
  it('todos los tipos y etiquetas de la BD tienen texto en es y en', () => {
    for (const d of [es, en]) {
      for (const t of DEVICE_TYPES) expect(d.devices.type[t].trim().length, t).toBeGreaterThan(0);
      for (const l of DEVICE_LABELS) expect(d.devices.label[l].trim().length, l).toBeGreaterThan(0);
    }
  });
  it('los textos con {param} los registran y los usan en ambos idiomas', () => {
    for (const d of [es, en]) {
      expect(d.devices.limit.conflictBody).toContain('{type}');
      expect(d.devices.limit.replace).toContain('{type}');
      expect(d.devices.limit.contactMsg).toContain('{email}');
      expect(d.devices.profile.slot).toContain('{type}');
      expect(d.devices.profile.slot).toContain('{label}');
    }
  });
});

describe('F3-04: intenciones, rupturas y alcance', () => {
  it('todas las intenciones tienen label y hint en es y en', () => {
    for (const d of [es, en]) {
      for (const id of INTENT_IDS) {
        expect(d.crate.intent.items[id].label.trim().length, id).toBeGreaterThan(0);
        expect(d.crate.intent.items[id].hint.trim().length, id).toBeGreaterThan(0);
      }
    }
  });
  it('razones de ruptura traducidas', () => {
    for (const d of [es, en]) {
      for (const r of ['none', 'few', 'saturated'] as const) expect(d.crate.breaks.reason[r].trim().length, r).toBeGreaterThan(0);
    }
  });
  it('los movimientos de ruptura tienen emotion y eq en es y en', () => {
    const ids = new Set(KEYS_24.flatMap((k) => safeBreaks(k.id).map((b) => b.moveId)));
    expect(ids.size).toBeGreaterThan(0);
    for (const d of [es, en]) {
      for (const id of ids) {
        expect(d.moves[id].emotion.trim().length, id).toBeGreaterThan(0);
        expect(d.moves[id].eq.trim().length, id).toBeGreaterThan(0);
      }
    }
  });
});
