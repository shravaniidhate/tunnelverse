import { bindDemoUsersGrid, renderDemoUsersGrid } from '../components/DemoUsersGrid.js';
import { renderPageHeader } from '../components/PageHeader.js';
import { t } from '../i18n.js';
import { navigate, sanitizeNext } from '../router.js';
import { acceptInvite, getState, loginWithPassword, requestMagicLink, requestPhoneOtp, verifyMagicLink, verifyPhoneOtp } from '../store.js';
import { escapeHtml } from '../utils/dom.js';

export function renderLoginPage(ctx) {
  const nextUrl = sanitizeNext(ctx.query.get('next'));
  return {
    title: t('login.title'),
    html: `
      <div class="mx-auto max-w-3xl space-y-8">
        ${renderPageHeader({
          title: t('login.title'),
          subtitle: t('login.intro'),
        })}

        <div class="tv-card">
          <div class="mb-5 flex gap-2 border-b border-line pb-3" role="tablist">
            <button type="button" data-login-tab="password" aria-selected="true" class="rounded-full px-3.5 py-1.5 text-sm font-medium bg-accent text-bg">${escapeHtml(t('login.tab.password'))}</button>
            <button type="button" data-login-tab="link" aria-selected="false" class="rounded-full px-3.5 py-1.5 text-sm font-medium text-muted hover:text-fg">${escapeHtml(t('login.tab.link'))}</button>
            <button type="button" data-login-tab="phone" aria-selected="false" class="rounded-full px-3.5 py-1.5 text-sm font-medium text-muted hover:text-fg">${escapeHtml(t('login.tab.phone'))}</button>
          </div>

          <form id="login-form-password" class="space-y-4">
            <div>
              <label class="mb-1.5 block text-sm font-medium" for="lp-email">${escapeHtml(t('login.email'))}</label>
              <input id="lp-email" type="email" required placeholder="ravi@demo-contractor.example" class="tv-input" />
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium" for="lp-pass">${escapeHtml(t('login.password'))}</label>
              <input id="lp-pass" type="password" required placeholder="Any password for demo accounts" class="tv-input" />
            </div>
            <button type="submit" class="tv-btn-primary">${escapeHtml(t('login.submit'))}</button>
          </form>

          <form id="login-form-link" class="hidden space-y-4">
            <div>
              <label class="mb-1.5 block text-sm font-medium" for="ll-email">${escapeHtml(t('login.email'))}</label>
              <input id="ll-email" type="email" required placeholder="priya@demo-contractor.example" class="tv-input" />
            </div>
            <button type="submit" class="tv-btn-primary">${escapeHtml(t('login.sendLink'))}</button>
            <div id="ll-msg" class="hidden rounded-xl border border-line bg-bg p-3 text-sm text-muted"></div>
          </form>

          <form id="login-form-phone" class="hidden space-y-4">
            <div>
              <label class="mb-1.5 block text-sm font-medium" for="lph-phone">${escapeHtml(t('login.phone'))}</label>
              <input id="lph-phone" type="tel" required placeholder="+919800000001" class="tv-input" />
            </div>
            <button type="submit" class="tv-btn-primary">${escapeHtml(t('login.sendCode'))}</button>
            <div id="lph-verify" class="hidden space-y-3 border-t border-line pt-4">
              <p id="lph-sent" class="text-sm text-muted"></p>
              <input id="lph-code" type="text" maxlength="6" placeholder="${escapeHtml(t('login.code'))}" class="tv-input max-w-xs" />
              <button type="button" id="lph-code-btn" class="tv-btn-primary">${escapeHtml(t('login.submit'))}</button>
            </div>
          </form>

          <p id="login-error" role="alert" class="mt-3 hidden text-sm text-bad"></p>
          <p class="mt-4 text-xs text-muted">${escapeHtml(t('login.noAccount'))}</p>
        </div>

        <section class="space-y-4">
          <h2 class="text-xl font-bold">${escapeHtml(t('login.demoTitle'))}</h2>
          ${renderDemoUsersGrid(nextUrl)}
        </section>
      </div>
    `,
    mount: (rootEl) => {
      bindDemoUsersGrid(rootEl);
      const errEl = rootEl.querySelector('#login-error');
      const showErr = (msg) => {
        errEl.textContent = msg;
        errEl.classList.remove('hidden');
      };
      const clearErr = () => errEl.classList.add('hidden');

      const forms = {
        password: rootEl.querySelector('#login-form-password'),
        link: rootEl.querySelector('#login-form-link'),
        phone: rootEl.querySelector('#login-form-phone'),
      };
      rootEl.querySelectorAll('[data-login-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          clearErr();
          const tab = btn.getAttribute('data-login-tab');
          rootEl.querySelectorAll('[data-login-tab]').forEach((b) => {
            const active = b.getAttribute('data-login-tab') === tab;
            b.setAttribute('aria-selected', active ? 'true' : 'false');
            b.className = active
              ? 'rounded-full px-3.5 py-1.5 text-sm font-medium bg-accent text-bg'
              : 'rounded-full px-3.5 py-1.5 text-sm font-medium text-muted hover:text-fg';
          });
          Object.entries(forms).forEach(([k, f]) => f.classList.toggle('hidden', k !== tab));
        });
      });

      forms.password.addEventListener('submit', (e) => {
        e.preventDefault();
        clearErr();
        try {
          loginWithPassword(rootEl.querySelector('#lp-email').value, rootEl.querySelector('#lp-pass').value);
          navigate(nextUrl);
        } catch (err) {
          showErr(err.message);
        }
      });

      forms.link.addEventListener('submit', (e) => {
        e.preventDefault();
        clearErr();
        const email = rootEl.querySelector('#ll-email').value;
        const res = requestMagicLink(email);
        const msg = rootEl.querySelector('#ll-msg');
        msg.classList.remove('hidden');
        msg.innerHTML = `${escapeHtml(t('login.linkSent', { email }))}${
          res.demoToken
            ? `<br /><a href="/login/verify?token=${encodeURIComponent(res.demoToken)}" class="mt-2 inline-block font-semibold text-accent underline">Demo: open sign-in link →</a>`
            : ''
        }`;
      });

      forms.phone.addEventListener('submit', (e) => {
        e.preventDefault();
        clearErr();
        const phone = rootEl.querySelector('#lph-phone').value;
        const res = requestPhoneOtp(phone);
        rootEl.querySelector('#lph-verify').classList.remove('hidden');
        rootEl.querySelector('#lph-sent').innerHTML = `${escapeHtml(t('login.codeSent', { phone }))}${
          res.demoCode ? ` <strong class="text-accent">(Demo code: ${escapeHtml(res.demoCode)})</strong>` : ''
        }`;
      });

      rootEl.querySelector('#lph-code-btn')?.addEventListener('click', () => {
        clearErr();
        try {
          verifyPhoneOtp(rootEl.querySelector('#lph-phone').value, rootEl.querySelector('#lph-code').value);
          navigate(nextUrl);
        } catch (err) {
          showErr(err.message);
        }
      });
    },
  };
}

export function renderLoginVerifyPage(ctx) {
  const token = ctx.query.get('token');
  let err = null;
  if (token) {
    try {
      verifyMagicLink(token);
      setTimeout(() => navigate('/home', { replace: true }), 50);
    } catch (e) {
      err = e.message;
    }
  } else {
    err = 'Missing sign-in token.';
  }
  return {
    title: t('login.verifying'),
    html: `
      <div class="mx-auto max-w-md py-12 text-center space-y-4">
        ${
          err
            ? `<p class="text-bad">${escapeHtml(err)}</p><a href="/login" class="tv-btn-secondary">${escapeHtml(t('login.backToSignIn'))}</a>`
            : `<p class="text-muted">${escapeHtml(t('login.verifying'))}</p>`
        }
      </div>
    `,
  };
}

export function renderInvitePage(ctx) {
  const state = getState();
  const inv = state.invites.find((i) => i.token === ctx.params.token);
  if (!inv || inv.usedAt) {
    return {
      title: 'Invite invalid',
      html: `<div class="mx-auto max-w-md py-12 text-center space-y-4"><p class="text-bad">${escapeHtml(t('invite.notFound'))}</p><a href="/login" class="tv-btn-secondary">${escapeHtml(t('login.backToSignIn'))}</a></div>`,
    };
  }
  const org = state.organisations.find((o) => o.id === inv.organisationId);
  const expired = new Date(inv.expiresAt).getTime() <= Date.now();
  if (expired) {
    return {
      title: 'Invite expired',
      html: `<div class="mx-auto max-w-md py-12 text-center space-y-4"><p class="text-bad">${escapeHtml(t('invite.expired'))}</p></div>`,
    };
  }
  return {
    title: t('invite.title', { organisation: org?.name ?? 'TunnelVerse' }),
    html: `
      <div class="mx-auto max-w-lg space-y-6">
        ${renderPageHeader({
          title: t('invite.title', { organisation: org?.name ?? 'TunnelVerse' }),
          subtitle: t('invite.hello', { name: inv.name }),
        })}
        <form id="invite-accept-form" class="tv-card space-y-4">
          <div>
            <label class="mb-1.5 block text-sm font-medium" for="inv-pass">${escapeHtml(t('invite.password'))}</label>
            <input id="inv-pass" type="password" required minlength="10" class="tv-input" />
            <p class="mt-1 text-xs text-muted">${escapeHtml(t('invite.passwordHint'))}</p>
          </div>
          <label class="flex items-start gap-3 text-sm text-muted">
            <input id="inv-consent" type="checkbox" required class="mt-1 accent-[var(--color-accent)]" />
            <span>${escapeHtml(t('invite.consent', { organisation: org?.name ?? 'TunnelVerse' }))}</span>
          </label>
          <p id="inv-err" class="hidden text-sm text-bad"></p>
          <button type="submit" class="tv-btn-primary">${escapeHtml(t('invite.accept'))}</button>
        </form>
      </div>
    `,
    mount: (rootEl) => {
      rootEl.querySelector('#invite-accept-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const pass = rootEl.querySelector('#inv-pass').value;
        const err = rootEl.querySelector('#inv-err');
        if (pass.length < 10 || !/[a-zA-Z]/.test(pass) || !/\d/.test(pass)) {
          err.textContent = t('invite.passwordHint');
          err.classList.remove('hidden');
          return;
        }
        acceptInvite(inv.token, pass);
        navigate('/home');
      });
    },
  };
}
