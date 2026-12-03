import { renderPageHeader } from '../components/PageHeader.js';
import { t } from '../i18n.js';
import { navigate } from '../router.js';
import { getCurrentUser, getState } from '../store.js';
import { escapeHtml, formatDate } from '../utils/dom.js';
import { renderVerifyQrSvg } from '../utils/qr.js';

export function renderCertificatesPage() {
  const user = getCurrentUser();
  if (!user) {
    return {
      title: t('certs.title'),
      html: `<div class="tv-card py-10 text-center space-y-4"><p class="text-muted">Sign in to view your certificates.</p><a href="/login?next=/certificates" class="tv-btn-primary">${escapeHtml(t('menu.signIn'))}</a></div>`,
    };
  }

  const certs = getState().certificates.filter((c) => c.userId === user.id);

  return {
    title: t('certs.title'),
    html: `
      ${renderPageHeader({
        backHref: '/home',
        backLabel: t('path.back'),
        title: t('certs.title'),
      })}
      ${
        certs.length === 0
          ? `<div class="tv-card text-sm text-muted">${escapeHtml(t('certs.none'))}</div>`
          : `<div class="grid gap-4 md:grid-cols-2">
              ${certs
                .map(
                  (c) => `
                <div class="tv-card flex flex-col justify-between gap-4">
                  <div class="flex items-start justify-between gap-4">
                    <div>
                      <span class="rounded-full border border-ok/30 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-ok">${escapeHtml(c.verifyId)}</span>
                      <h2 class="mt-2 text-lg font-bold">${escapeHtml(c.pathTitle)}</h2>
                      <p class="mt-1 text-sm text-muted">${escapeHtml(t('certs.issued', { date: formatDate(c.issuedAt), percent: String(c.percent) }))}</p>
                    </div>
                    ${renderVerifyQrSvg(c.verifyId, 76)}
                  </div>
                  <div class="flex flex-wrap gap-2 border-t border-line pt-3">
                    <a href="/verify/${encodeURIComponent(c.verifyId)}" class="tv-btn-primary text-xs">${escapeHtml(t('result.verify'))}</a>
                    <button type="button" onclick="window.print()" class="tv-btn-secondary text-xs">${escapeHtml(t('result.download'))}</button>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>`
      }
    `,
  };
}

export function renderVerifyPage(ctx) {
  const code = (ctx.params.code || ctx.query.get('code') || '').trim().toUpperCase();
  const cert = code ? getState().certificates.find((c) => c.verifyId.toUpperCase() === code) : null;

  return {
    title: t('verify.title'),
    html: `
      <div class="mx-auto max-w-2xl space-y-6">
        ${renderPageHeader({
          title: t('verify.title'),
          subtitle: t('verify.intro'),
        })}

        <form id="verify-form" class="tv-card flex flex-col gap-3 sm:flex-row">
          <input id="verify-code-input" type="text" value="${escapeHtml(code)}" placeholder="e.g. TV-DEMO-STUDENT1" required class="tv-input flex-1 uppercase" aria-label="${escapeHtml(t('verify.code'))}" />
          <button type="submit" class="tv-btn-primary shrink-0">${escapeHtml(t('verify.check'))}</button>
        </form>

        ${
          code
            ? cert
              ? `
            <div class="tv-card border-ok/40 bg-gradient-to-br from-emerald-400/10 to-surface space-y-5">
              <div class="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span class="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-ok">✓ ${escapeHtml(t('verify.valid'))}</span>
                  <h2 class="mt-3 text-2xl font-bold">${escapeHtml(cert.learnerName)}</h2>
                  <p class="text-sm text-muted">${escapeHtml(cert.organisationName)}</p>
                </div>
                ${renderVerifyQrSvg(cert.verifyId, 96)}
              </div>
              <dl class="grid gap-3 border-t border-line pt-4 sm:grid-cols-2 text-sm">
                <div>
                  <dt class="text-xs text-muted">${escapeHtml(t('verify.path'))}</dt>
                  <dd class="font-semibold">${escapeHtml(cert.pathTitle)}</dd>
                </div>
                <div>
                  <dt class="text-xs text-muted">${escapeHtml(t('verify.score'))}</dt>
                  <dd class="font-semibold">${cert.percent}%</dd>
                </div>
                <div>
                  <dt class="text-xs text-muted">${escapeHtml(t('verify.issued'))}</dt>
                  <dd class="font-semibold">${escapeHtml(formatDate(cert.issuedAt))}</dd>
                </div>
                <div>
                  <dt class="text-xs text-muted">${escapeHtml(t('verify.code'))}</dt>
                  <dd class="font-mono font-semibold text-accent">${escapeHtml(cert.verifyId)}</dd>
                </div>
              </dl>
              <p class="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                ${escapeHtml(t('verify.demo'))}
              </p>
              <div class="no-print">
                <button type="button" onclick="window.print()" class="tv-btn-secondary text-xs">${escapeHtml(t('result.download'))}</button>
              </div>
            </div>
          `
              : `<div class="tv-card border-bad/40 text-sm text-bad">${escapeHtml(t('verify.notFound'))}</div>`
            : ''
        }
      </div>
    `,
    mount: (rootEl) => {
      rootEl.querySelector('#verify-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = rootEl.querySelector('#verify-code-input').value.trim().toUpperCase();
        if (val) navigate(`/verify/${encodeURIComponent(val)}`);
      });
    },
  };
}
