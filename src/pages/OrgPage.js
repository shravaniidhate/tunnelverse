import { renderPageHeader } from '../components/PageHeader.js';
import { t } from '../i18n.js';
import { ALL_ROLES, formatRoles, hasPermission } from '../permissions.js';
import {
  changeUserRoles,
  createInvite,
  getCurrentUser,
  getState,
  removeUser,
  resendInvite,
  updateOrgSettings,
} from '../store.js';
import { escapeHtml, formatDate, formatDateTime } from '../utils/dom.js';

export function renderOrgUsersPage() {
  const user = getCurrentUser();
  if (!user || !hasPermission(user.roles, 'manage_users')) {
    return { title: t('people.title'), html: `<div class="tv-card text-sm text-muted">Access requires Org admin or Super admin role.</div>` };
  }
  const state = getState();
  const orgTeams = state.teams.filter((tm) => tm.organisationId === user.organisationId);

  return {
    title: t('people.title'),
    html: `
      ${renderPageHeader({
        backHref: '/home',
        backLabel: t('path.back'),
        kicker: user.organisation,
        title: t('people.title'),
        actionsHtml: `
          <a href="/employer/import" class="tv-btn-secondary text-xs">${escapeHtml(t('people.importLink'))}</a>
          <a href="/org/audit" class="tv-btn-secondary text-xs">${escapeHtml(t('people.auditLink'))}</a>
        `,
      })}

      <div class="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <form id="org-invite-form" class="tv-card space-y-3 self-start">
          <h2 class="font-bold text-lg">${escapeHtml(t('people.invite.title'))}</h2>
          <div>
            <label class="mb-1 block text-xs font-medium">${escapeHtml(t('people.invite.name'))}</label>
            <input id="oi-name" type="text" required class="tv-input" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium">${escapeHtml(t('people.invite.contact'))}</label>
            <input id="oi-contact" type="text" required class="tv-input" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium">${escapeHtml(t('people.invite.role'))}</label>
            <select id="oi-role" class="tv-select">
              ${['learner', 'manager', 'org_admin', 'faculty'].map((r) => `<option value="${r}">${escapeHtml(t(`role.${r}`))}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium">${escapeHtml(t('people.invite.team'))}</label>
            <select id="oi-team" class="tv-select">
              <option value="">${escapeHtml(t('people.invite.noTeam'))}</option>
              ${orgTeams.map((tm) => `<option value="${escapeHtml(tm.id)}">${escapeHtml(tm.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium">${escapeHtml(t('people.invite.job'))}</label>
            <input id="oi-job" type="text" class="tv-input" />
          </div>
          <button type="submit" class="tv-btn-primary w-full">${escapeHtml(t('people.invite.send'))}</button>
          <div id="oi-msg" class="hidden rounded-xl border border-ok/30 bg-emerald-400/10 p-3 text-xs space-y-1"></div>
        </form>

        <div class="space-y-6">
          <section class="tv-card space-y-3">
            <h2 class="font-bold text-lg">${escapeHtml(t('people.pending'))}</h2>
            <div id="oi-pending-list" class="space-y-2"></div>
          </section>

          <section class="tv-card space-y-3">
            <h2 class="font-bold text-lg">${escapeHtml(t('people.list', { org: user.organisation }))}</h2>
            <div id="oi-users-list" class="space-y-2"></div>
          </section>
        </div>
      </div>
    `,
    mount: (rootEl) => {
      const pendingEl = rootEl.querySelector('#oi-pending-list');
      const usersEl = rootEl.querySelector('#oi-users-list');
      const msgEl = rootEl.querySelector('#oi-msg');

      const draw = () => {
        const invites = state.invites.filter((i) => i.organisationId === user.organisationId && !i.usedAt);
        pendingEl.innerHTML = invites.length
          ? invites
              .map(
                (i) => `
              <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-bg/60 p-3 text-sm">
                <div>
                  <strong>${escapeHtml(i.name)}</strong> · <span class="text-muted">${escapeHtml(i.contact)}</span>
                  <div class="text-xs text-muted">${escapeHtml(t('people.expires', { date: formatDate(i.expiresAt) }))} · <a href="/invite/${encodeURIComponent(i.token)}" class="text-accent underline">Invite link</a></div>
                </div>
                <button type="button" data-resend="${escapeHtml(i.id)}" class="tv-btn-secondary text-xs py-1 px-2.5">${escapeHtml(t('people.resend'))}</button>
              </div>
            `
              )
              .join('')
          : `<p class="text-sm text-muted">${escapeHtml(t('people.pending.none'))}</p>`;

        const orgUsers = state.users.filter((u) => u.organisationId === user.organisationId && !u.deactivatedAt);
        usersEl.innerHTML = orgUsers
          .map(
            (u) => `
          <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-bg/60 p-3 text-sm">
            <div>
              <strong>${escapeHtml(u.name)}</strong> ${u.id === user.id ? `<span class="text-xs text-accent">(${escapeHtml(t('people.you'))})</span>` : ''}
              <div class="text-xs text-muted">${escapeHtml(u.email || u.phone || '')} · ${escapeHtml(formatRoles(u.roles))}</div>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" data-toggle-role="${escapeHtml(u.id)}" class="tv-btn-secondary text-xs py-1 px-2.5">${escapeHtml(t('people.edit'))}</button>
              ${u.id !== user.id ? `<button type="button" data-remove-user="${escapeHtml(u.id)}" class="rounded-lg border border-bad/40 px-2.5 py-1 text-xs text-bad hover:bg-red-400/10">${escapeHtml(t('people.remove'))}</button>` : ''}
            </div>
          </div>
        `
          )
          .join('');
      };

      pendingEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-resend]');
        if (!b) return;
        resendInvite(user, b.getAttribute('data-resend'));
        draw();
      });

      usersEl.addEventListener('click', (e) => {
        const roleBtn = e.target.closest('[data-toggle-role]');
        if (roleBtn) {
          const uid = roleBtn.getAttribute('data-toggle-role');
          const target = state.users.find((x) => x.id === uid);
          if (!target) return;
          const next = window.prompt(`Enter comma-separated roles (${ALL_ROLES.join(', ')}):`, target.roles.join(', '));
          if (next !== null) {
            const parsed = next
              .split(',')
              .map((s) => s.trim())
              .filter((r) => ALL_ROLES.includes(r));
            if (parsed.length) changeUserRoles(user, uid, parsed);
            draw();
          }
          return;
        }
        const remBtn = e.target.closest('[data-remove-user]');
        if (remBtn) {
          const uid = remBtn.getAttribute('data-remove-user');
          const target = state.users.find((x) => x.id === uid);
          if (target && window.confirm(t('people.confirmRemove', { name: target.name }))) {
            removeUser(user, uid);
            draw();
          }
        }
      });

      rootEl.querySelector('#org-invite-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const inv = createInvite(user, {
          name: rootEl.querySelector('#oi-name').value,
          contact: rootEl.querySelector('#oi-contact').value,
          role: rootEl.querySelector('#oi-role').value,
          teamId: rootEl.querySelector('#oi-team').value,
          jobTitle: rootEl.querySelector('#oi-job').value,
        });
        msgEl.classList.remove('hidden');
        msgEl.innerHTML = `${escapeHtml(t('people.invite.sent', { to: inv.contact }))}<br /><a href="/invite/${encodeURIComponent(inv.token)}" class="text-accent underline font-semibold">Demo invite link →</a>`;
        e.target.reset();
        draw();
      });

      draw();
    },
  };
}

export function renderOrgSettingsPage() {
  const user = getCurrentUser();
  if (!user || !hasPermission(user.roles, 'manage_users')) {
    return { title: t('menu.settings'), html: `<div class="tv-card text-sm text-muted">Access requires Org admin role.</div>` };
  }
  const org = getState().organisations.find((o) => o.id === user.organisationId);

  return {
    title: t('menu.settings'),
    html: `
      ${renderPageHeader({
        backHref: '/home',
        backLabel: t('path.back'),
        kicker: org?.name,
        title: t('menu.settings'),
        subtitle: t('settings.intro'),
      })}
      <form id="org-settings-form" class="tv-card max-w-xl space-y-5">
        <label class="flex items-start justify-between gap-4 cursor-pointer">
          <div>
            <div class="font-semibold">${escapeHtml(t('settings.gamification'))}</div>
            <p class="text-xs text-muted mt-0.5">${escapeHtml(t('settings.gamificationBody'))}</p>
          </div>
          <input id="os-gam" type="checkbox" ${org?.gamificationEnabled !== false ? 'checked' : ''} class="mt-1 h-4 w-4 accent-[var(--color-accent)]" />
        </label>
        <label class="flex items-start justify-between gap-4 border-t border-line pt-4 cursor-pointer">
          <div>
            <div class="font-semibold">${escapeHtml(t('settings.leaderboards'))}</div>
            <p class="text-xs text-muted mt-0.5">${escapeHtml(t('settings.leaderboardsBody'))}</p>
          </div>
          <input id="os-lb" type="checkbox" ${org?.leaderboardsEnabled ? 'checked' : ''} class="mt-1 h-4 w-4 accent-[var(--color-accent)]" />
        </label>
        <div class="flex items-center gap-3 pt-2">
          <button type="submit" class="tv-btn-primary">${escapeHtml(t('people.save'))}</button>
          <span id="os-saved" class="hidden text-sm text-ok">${escapeHtml(t('settings.saved'))}</span>
        </div>
      </form>
    `,
    mount: (rootEl) => {
      rootEl.querySelector('#org-settings-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        updateOrgSettings(org.id, {
          gamificationEnabled: rootEl.querySelector('#os-gam').checked,
          leaderboardsEnabled: rootEl.querySelector('#os-lb').checked,
        });
        rootEl.querySelector('#os-saved').classList.remove('hidden');
      });
    },
  };
}

export function renderOrgAuditPage() {
  const user = getCurrentUser();
  if (!user || !hasPermission(user.roles, 'manage_users')) {
    return { title: t('audit.title'), html: `<div class="tv-card text-sm text-muted">Access requires Org admin role.</div>` };
  }
  const logs = getState().auditLog.filter((l) => l.organisationId === user.organisationId);

  return {
    title: t('audit.title'),
    html: `
      ${renderPageHeader({
        backHref: '/org/users',
        backLabel: `← ${t('people.title')}`,
        title: t('audit.title'),
        subtitle: t('audit.intro'),
      })}
      <div class="tv-table-wrap">
        <table class="tv-table">
          <thead><tr><th>${escapeHtml(t('audit.when'))}</th><th>${escapeHtml(t('audit.who'))}</th><th>${escapeHtml(t('audit.what'))}</th></tr></thead>
          <tbody>
            ${
              logs.length
                ? logs
                    .map(
                      (l) => `
                  <tr>
                    <td class="text-muted whitespace-nowrap">${escapeHtml(formatDateTime(l.createdAt))}</td>
                    <td class="font-medium">${escapeHtml(l.actorName)}</td>
                    <td>${escapeHtml(t(`audit.action.${l.action}`, { to: l.target, target: l.target }))}</td>
                  </tr>
                `
                    )
                    .join('')
                : `<tr><td colspan="3" class="text-center text-muted py-6">${escapeHtml(t('audit.none'))}</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `,
  };
}

export function renderAdminPage() {
  const state = getState();
  return {
    title: t('admin.title'),
    html: `
      ${renderPageHeader({
        backHref: '/home',
        backLabel: t('path.back'),
        title: t('admin.title'),
      })}
      <div class="tv-table-wrap">
        <table class="tv-table">
          <thead><tr><th>${escapeHtml(t('admin.name'))}</th><th>${escapeHtml(t('admin.kind'))}</th><th>${escapeHtml(t('admin.users'))}</th><th>${escapeHtml(t('admin.teams'))}</th></tr></thead>
          <tbody>
            ${state.organisations
              .map((o) => {
                const uCount = state.users.filter((u) => u.organisationId === o.id && !u.deactivatedAt).length;
                const tCount = state.teams.filter((tm) => tm.organisationId === o.id).length;
                return `
                  <tr>
                    <td class="font-semibold">${escapeHtml(o.name)}</td>
                    <td class="text-muted">${escapeHtml(o.kind)}</td>
                    <td>${uCount}</td>
                    <td>${tCount}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `,
  };
}
