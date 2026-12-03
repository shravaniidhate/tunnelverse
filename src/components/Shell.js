import { APP_CONFIG } from '../config.js';
import { t } from '../i18n.js';
import { formatRoles, hasPermission, menuForRoles } from '../permissions.js';
import { navigate } from '../router.js';
import { getCurrentUser, getDataSaver, logout, resetAllData, setDataSaver } from '../store.js';
import { escapeHtml, getInitials } from '../utils/dom.js';

export function renderShell({ contentHtml, currentPath = '/' }) {
  const user = getCurrentUser();
  const saver = getDataSaver();
  const menuLinks = user ? menuForRoles(user.roles) : [];
  const canEdit = user ? hasPermission(user.roles, 'edit_content') : false;

  return `
    <div class="min-h-dvh flex flex-col">
      <header class="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md no-print">
        <div class="tv-container flex h-16 items-center justify-between gap-3">
          <div class="flex items-center gap-6 min-w-0">
            <a href="/" class="flex items-center gap-2.5 font-bold tracking-tight text-fg hover:text-accent transition">
              <span class="grid h-8 w-8 place-items-center rounded-lg bg-accent text-bg font-black text-sm shadow-sm">TV</span>
              <span class="truncate">${escapeHtml(APP_CONFIG.appName)}</span>
            </a>
            <nav aria-label="${escapeHtml(t('nav.primary'))}" class="hidden md:flex items-center gap-1 text-sm">
              <a href="${user ? '/home' : '/'}" class="rounded-lg px-3 py-1.5 transition ${currentPath === '/home' || currentPath === '/' ? 'text-accent font-medium bg-surface' : 'text-muted hover:text-fg'}">${escapeHtml(user ? t('menu.home') : t('nav.home'))}</a>
              <a href="/paths" class="rounded-lg px-3 py-1.5 transition ${currentPath.startsWith('/paths') ? 'text-accent font-medium bg-surface' : 'text-muted hover:text-fg'}">${escapeHtml(t('menu.paths'))}</a>
              <a href="/scenarios" class="rounded-lg px-3 py-1.5 transition ${currentPath.startsWith('/scenarios') ? 'text-accent font-medium bg-surface' : 'text-muted hover:text-fg'}">${escapeHtml(t('nav.scenarios') === 'nav.scenarios' ? t('menu.scenarios') : t('nav.scenarios'))}</a>
              <a href="/library" class="rounded-lg px-3 py-1.5 transition ${currentPath.startsWith('/library') ? 'text-accent font-medium bg-surface' : 'text-muted hover:text-fg'}">${escapeHtml(t('nav.library'))}</a>
              ${
                canEdit
                  ? `<a href="/studio" class="rounded-lg px-3 py-1.5 transition ${currentPath.startsWith('/studio') ? 'text-accent font-medium bg-surface' : 'text-muted hover:text-fg'}">${escapeHtml(t('menu.studio'))}</a>`
                  : `<a href="/studio" class="rounded-lg px-3 py-1.5 transition ${currentPath.startsWith('/studio') ? 'text-accent font-medium bg-surface' : 'text-muted hover:text-fg'}" title="Live Content Studio">${escapeHtml(t('menu.studio'))}</a>`
              }
            </nav>
          </div>

          <div class="flex items-center gap-3">
            <label class="group inline-flex cursor-pointer select-none items-center gap-2 text-sm text-muted">
              <span class="relative inline-flex">
                <input id="tv-data-saver-toggle" type="checkbox" class="peer sr-only" ${saver ? 'checked' : ''} data-testid="data-saver" />
                <span class="h-5 w-9 rounded-full bg-line ring-1 ring-line-strong transition-colors peer-checked:bg-accent"></span>
                <span class="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-fg shadow transition-transform duration-200 peer-checked:translate-x-4 peer-checked:bg-bg"></span>
              </span>
              <span class="hidden sm:inline group-hover:text-fg transition-colors">${escapeHtml(t('settings.dataSaver'))}</span>
            </label>

            ${
              user
                ? `
              <div class="relative" id="tv-user-menu-wrap">
                <button type="button" id="tv-user-menu-btn" aria-expanded="false" aria-haspopup="menu"
                  data-testid="user-menu"
                  class="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 text-sm transition hover:border-line-strong">
                  <span class="grid h-7 w-7 place-items-center rounded-full bg-accent text-xs font-bold text-bg">${escapeHtml(getInitials(user.name))}</span>
                  <span class="hidden max-w-32 truncate sm:inline">${escapeHtml(user.name.split(' ')[0])}</span>
                </button>
                <div id="tv-user-menu-dropdown" role="menu" class="hidden absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl shadow-black/60">
                  <div class="border-b border-line px-4 py-3">
                    <div class="truncate font-semibold">${escapeHtml(user.name)}</div>
                    <div class="text-xs text-muted">${escapeHtml(formatRoles(user.roles))}</div>
                  </div>
                  <ul class="max-h-80 overflow-y-auto py-1">
                    ${menuLinks
                      .map(
                        (link) => `
                      <li>
                        <a role="menuitem" href="${escapeHtml(link.href)}"
                          class="block px-4 py-2 text-sm transition-colors ${currentPath === link.href ? 'text-accent bg-raised/60 font-medium' : 'text-muted hover:bg-raised hover:text-fg'}">
                          ${escapeHtml(link.label)}
                        </a>
                      </li>
                    `
                      )
                      .join('')}
                  </ul>
                  <div class="border-t border-line py-1">
                    <button type="button" id="tv-reset-demo-btn" class="block w-full px-4 py-2 text-left text-xs text-warn hover:bg-raised">
                      Reset demo data & edits
                    </button>
                    <button role="menuitem" type="button" id="tv-logout-btn" class="block w-full px-4 py-2 text-left text-sm text-muted hover:bg-raised hover:text-fg">
                      ${escapeHtml(t('menu.signOut'))}
                    </button>
                  </div>
                </div>
              </div>
            `
                : `
              <a href="/login" data-testid="sign-in-link"
                class="rounded-lg border border-line-strong px-3 py-1.5 text-sm font-medium transition hover:border-accent hover:text-accent">
                ${escapeHtml(t('menu.signIn'))}
              </a>
            `
            }
          </div>
        </div>
      </header>

      <main class="tv-container flex-1 py-6 sm:py-8">
        ${contentHtml}
      </main>

      <footer class="border-t border-line py-5 text-xs text-muted no-print">
        <div class="tv-container flex flex-wrap items-center justify-between gap-3">
          <span data-testid="build-version">${escapeHtml(t('footer.version', { version: APP_CONFIG.version }))}</span>
          <span class="inline-flex items-center gap-2 rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300 ring-1 ring-inset ring-emerald-400/30" data-testid="api-status">
            <span class="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true"></span>
            Local editable engine ready
          </span>
          <span>${escapeHtml(t('footer.placeholder'))}</span>
          <div class="flex items-center gap-4">
            <a href="/verify" class="hover:text-fg">${escapeHtml(t('verify.title'))}</a>
            <a href="/credits" class="hover:text-fg">${escapeHtml(t('credits.title'))}</a>
          </div>
        </div>
      </footer>
    </div>
  `;
}

export function bindShellEvents(rootEl) {
  const saverToggle = rootEl.querySelector('#tv-data-saver-toggle');
  if (saverToggle) {
    saverToggle.addEventListener('change', (e) => {
      setDataSaver(e.target.checked);
    });
  }

  const wrap = rootEl.querySelector('#tv-user-menu-wrap');
  const btn = rootEl.querySelector('#tv-user-menu-btn');
  const menu = rootEl.querySelector('#tv-user-menu-dropdown');
  if (wrap && btn && menu) {
    const closeMenu = () => {
      menu.classList.add('hidden');
      btn.setAttribute('aria-expanded', 'false');
    };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = menu.classList.contains('hidden');
      menu.classList.toggle('hidden', !open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    const onDocClick = (e) => {
      if (!wrap.contains(e.target)) closeMenu();
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeMenu();
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
  }

  const logoutBtn = rootEl.querySelector('#tv-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      logout();
      navigate('/');
    });
  }

  const resetBtn = rootEl.querySelector('#tv-reset-demo-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (window.confirm('Reset all local progress, demo accounts, and Content Studio edits back to the source defaults?')) {
        resetAllData();
        navigate('/');
      }
    });
  }
}
