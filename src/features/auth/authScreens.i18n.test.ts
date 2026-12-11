import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DICTS, type Lang } from '../../i18n/i18n';
import { LangContext } from '../../i18n/langContext';
import BlockedScreen from './BlockedScreen';
import MembershipBlockedScreen from './MembershipBlockedScreen';
import PendingScreen from './PendingScreen';
import ResetPasswordScreen from './ResetPasswordScreen';

const noop = () => {};
const render = (lang: Lang, el: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(LangContext.Provider, { value: { lang, t: DICTS[lang], toggleLang: noop } }, el));
const other = (l: Lang): Lang => (l === 'es' ? 'en' : 'es');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

/** Comprueba que el HTML contiene todos los textos del idioma activo y ninguno exclusivo del otro. */
function check(lang: Lang, html: string, pick: (t: (typeof DICTS)['es']) => string[]) {
  for (const s of pick(DICTS[lang])) expect(html, `${lang}: ${s}`).toContain(esc(s));
  const mine = new Set(pick(DICTS[lang]));
  for (const s of pick(DICTS[other(lang)])) {
    if (!mine.has(s)) expect(html, `${lang} no debe mezclar: ${s}`).not.toContain(esc(s));
  }
}

describe.each(['es', 'en'] as const)('pantallas de acceso en %s', (lang) => {
  it.each(['offline_expired', 'clock_back', 'no_pass'] as const)('BlockedScreen %s', (reason) => {
    const html = render(lang, createElement(BlockedScreen, { reason, email: null, onRetry: noop }));
    check(lang, html, (t) => [t.auth.blocked.title, t.auth.blocked[reason], t.auth.common.retry, t.auth.common.signOut]);
  });
  it('PendingScreen', () => {
    const html = render(lang, createElement(PendingScreen, { email: null, onRefresh: noop }));
    check(lang, html, (t) => [t.auth.pending.title, t.auth.pending.body, t.auth.pending.check, t.auth.common.signOut]);
  });
  it.each(['expired', 'suspended'] as const)('MembershipBlockedScreen %s (con WhatsApp)', (variant) => {
    const html = render(lang, createElement(MembershipBlockedScreen, { variant, email: null, adminWhatsapp: '573001112233', onRetry: noop }));
    check(lang, html, (t) => {
      const m = t.auth.membership;
      return variant === 'expired' ? [m.expiredTitle, m.expiredBody, m.whatsapp, m.renewed] : [m.suspendedTitle, m.suspendedBody, m.whatsapp, m.renewed];
    });
  });
  it('MembershipBlockedScreen sin número muestra el aviso offline', () => {
    const html = render(lang, createElement(MembershipBlockedScreen, { variant: 'expired', email: null, adminWhatsapp: '', onRetry: noop }));
    check(lang, html, (t) => [t.auth.membership.offlineContact]);
  });
  it('ResetPasswordScreen', () => {
    const html = render(lang, createElement(ResetPasswordScreen, { onDone: noop }));
    check(lang, html, (t) => [t.auth.reset.title, t.auth.reset.placeholder, t.auth.reset.save]);
  });
});
