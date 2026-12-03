import { t } from '../i18n.js';
import { navigate, sanitizeNext } from '../router.js';
import { getDemoUsers, loginDemo } from '../store.js';
import { escapeHtml, getInitials } from '../utils/dom.js';

const ORG_GROUPS = ['contractor', 'university', 'internal'];
const ORG_GRADIENTS = {
  contractor: 'from-accent/25',
  university: 'from-info/25',
  internal: 'from-ok/20',
};

export function renderDemoUsersGrid(nextUrl = '/home') {
  const users = getDemoUsers();
  if (!users.length) {
    return `<p class="text-muted">${escapeHtml(t('landing.demo.unavailable'))}</p>`;
  }

  return `
    <div class="space-y-8" data-demo-grid data-next="${escapeHtml(nextUrl)}">
      ${ORG_GROUPS.map((kind) => {
        const list = users.filter((u) => u.organisationKind === kind);
        if (!list.length) return '';
        return `
          <div>
            <h3 class="mb-3 flex items-baseline gap-2 text-sm font-semibold">
              <span>${escapeHtml(list[0].organisation)}</span>
              <span class="text-xs font-normal text-muted">${escapeHtml(t(`demo.org.${kind}`))}</span>
            </h3>
            <ul class="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              ${list
                .map(
                  (u) => `
                <li>
                  <button type="button" data-demo-user="${escapeHtml(u.id)}"
                    aria-label="${escapeHtml(t('landing.demo.signInAs', { name: u.name }))}"
                    data-testid="demo-${escapeHtml(u.id)}"
                    class="group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border border-line bg-gradient-to-br ${ORG_GRADIENTS[kind]} to-surface to-60% p-4 text-left transition hover:-translate-y-0.5 hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                    <span class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-raised text-sm font-bold ring-1 ring-line-strong">${escapeHtml(getInitials(u.name))}</span>
                    <span class="min-w-0 flex-1">
                      <span class="block truncate font-semibold text-fg">${escapeHtml(u.name)}</span>
                      <span class="block truncate text-sm text-muted">${escapeHtml(u.jobTitle)}</span>
                      <span class="mt-1 block text-[11px] uppercase tracking-wider text-muted">${escapeHtml(u.roles.map((r) => t(`role.${r}`)).join(' · '))}</span>
                    </span>
                    <span aria-hidden="true" class="text-muted transition group-hover:translate-x-0.5 group-hover:text-accent">→</span>
                  </button>
                </li>
              `
                )
                .join('')}
            </ul>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

export function bindDemoUsersGrid(container) {
  const grid = container.querySelector('[data-demo-grid]');
  if (!grid) return;
  const nextUrl = sanitizeNext(grid.getAttribute('data-next'));
  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-demo-user]');
    if (!btn) return;
    const userId = btn.getAttribute('data-demo-user');
    loginDemo(userId);
    navigate(nextUrl);
  });
}
