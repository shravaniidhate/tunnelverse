import { renderPageHeader } from '../components/PageHeader.js';
import { t } from '../i18n.js';
import { hasPermission } from '../permissions.js';
import { navigate } from '../router.js';
import {
  assignTraining,
  createHiringCheck,
  getCurrentUser,
  getLessonWithModule,
  getPathById,
  getPathProgress,
  getPaths,
  getReadinessRows,
  getScenarioById,
  getState,
  getVisibleOrgUsers,
  importPeopleRows,
} from '../store.js';
import { parseCsv, toCsv } from '../utils/csv.js';
import { downloadFile, escapeHtml, formatDate, formatDateTime } from '../utils/dom.js';

function statusBadge(status) {
  const map = {
    ready: 'bg-emerald-400/15 text-ok border-emerald-400/30',
    in_progress: 'bg-amber-400/15 text-accent border-amber-400/30',
    overdue: 'bg-red-400/15 text-bad border-red-400/30',
    not_started: 'bg-surface text-muted border-line',
    none: 'bg-bg text-muted border-line',
  };
  return `<span class="rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${map[status] ?? map.none}">${escapeHtml(t(`emp.status.${status}`))}</span>`;
}

export function renderEmployerPage() {
  const user = getCurrentUser();
  if (!user || !hasPermission(user.roles, 'view_team_results')) {
    return {
      title: t('emp.title'),
      html: `<div class="tv-card text-sm text-muted">Sign in as a Manager, Org admin, Faculty, or Super admin to view readiness.</div>`,
    };
  }

  const state = getState();
  const rows = getReadinessRows(user);
  const orgTeams = state.teams.filter((tm) => tm.organisationId === user.organisationId);
  const orgProjects = state.projects.filter((pr) => pr.organisationId === user.organisationId);
  const paths = getPaths();

  return {
    title: t('emp.title'),
    html: `
      ${renderPageHeader({
        backHref: '/home',
        backLabel: t('path.back'),
        kicker: user.organisation,
        title: t('emp.title'),
        subtitle: t('emp.intro'),
        actionsHtml: `
          <a href="/employer/assign" class="tv-btn-primary text-xs">${escapeHtml(t('menu.assign'))}</a>
          <button type="button" id="emp-export-csv" class="tv-btn-secondary text-xs">⬇ ${escapeHtml(t('emp.export.xlsx'))} (CSV)</button>
          <button type="button" onclick="window.print()" class="tv-btn-secondary text-xs">🖨 ${escapeHtml(t('emp.export.pdf'))}</button>
        `,
      })}

      <section class="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        ${orgTeams
          .map((tm) => {
            const members = rows.filter((r) => r.user.teamMemberships?.some((m) => m.id === tm.id));
            const ready = members.filter((r) => r.status === 'ready').length;
            const overdue = members.filter((r) => r.status === 'overdue').length;
            const avg = members.length ? Math.round(members.reduce((a, b) => a + b.progressPercent, 0) / members.length) : 0;
            return `
              <div class="tv-card space-y-1.5">
                <div class="text-xs uppercase tracking-wider text-muted">${escapeHtml(t(`team.kind.${tm.kind}`))}</div>
                <div class="font-bold text-fg">${escapeHtml(tm.name)}</div>
                <div class="text-xs text-muted">${escapeHtml(t('emp.team.ready', { ready: String(ready), people: String(members.length), overdue: String(overdue) }))}</div>
                <div class="text-xs font-semibold text-accent">${escapeHtml(t('emp.team.completion', { n: String(avg) }))}</div>
              </div>
            `;
          })
          .join('')}
      </section>

      <div class="tv-card mb-4 grid gap-3 sm:grid-cols-5">
        <select id="f-team" class="tv-select">
          <option value="all">${escapeHtml(t('emp.filter.team'))}: ${escapeHtml(t('emp.filter.all'))}</option>
          ${orgTeams.map((tm) => `<option value="${escapeHtml(tm.id)}">${escapeHtml(tm.name)}</option>`).join('')}
        </select>
        <select id="f-project" class="tv-select">
          <option value="all">${escapeHtml(t('emp.filter.project'))}: ${escapeHtml(t('emp.filter.all'))}</option>
          ${orgProjects.map((pr) => `<option value="${escapeHtml(pr.id)}">${escapeHtml(pr.name)}</option>`).join('')}
        </select>
        <select id="f-path" class="tv-select">
          <option value="all">${escapeHtml(t('emp.filter.path'))}: ${escapeHtml(t('emp.filter.all'))}</option>
          ${paths.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title)}</option>`).join('')}
        </select>
        <select id="f-status" class="tv-select">
          <option value="all">${escapeHtml(t('emp.filter.status'))}: ${escapeHtml(t('emp.filter.all'))}</option>
          ${['ready', 'in_progress', 'overdue', 'not_started', 'none'].map((s) => `<option value="${s}">${escapeHtml(t(`emp.status.${s}`))}</option>`).join('')}
        </select>
        <button type="button" id="f-clear" class="tv-btn-secondary text-xs">${escapeHtml(t('emp.filter.clear'))}</button>
      </div>

      <p id="emp-count" class="mb-3 text-xs text-muted"></p>

      <div class="tv-table-wrap">
        <table class="tv-table">
          <thead>
            <tr>
              <th>${escapeHtml(t('emp.col.name'))}</th>
              <th>${escapeHtml(t('emp.col.job'))}</th>
              <th>${escapeHtml(t('emp.col.team'))}</th>
              <th>${escapeHtml(t('emp.col.path'))}</th>
              <th>${escapeHtml(t('emp.col.progress'))}</th>
              <th>${escapeHtml(t('emp.col.due'))}</th>
              <th>${escapeHtml(t('emp.col.score'))}</th>
              <th>${escapeHtml(t('emp.col.status'))}</th>
            </tr>
          </thead>
          <tbody id="emp-tbody"></tbody>
        </table>
      </div>
    `,
    mount: (rootEl) => {
      const fTeam = rootEl.querySelector('#f-team');
      const fProj = rootEl.querySelector('#f-project');
      const fPath = rootEl.querySelector('#f-path');
      const fStatus = rootEl.querySelector('#f-status');
      const tbody = rootEl.querySelector('#emp-tbody');
      const countEl = rootEl.querySelector('#emp-count');

      let filtered = rows;
      const draw = () => {
        filtered = rows.filter((r) => {
          if (fTeam.value !== 'all' && !r.user.teamMemberships?.some((m) => m.id === fTeam.value)) return false;
          if (fProj.value !== 'all' && !r.user.projectIds?.includes(fProj.value)) return false;
          if (fPath.value !== 'all' && r.path?.id !== fPath.value) return false;
          if (fStatus.value !== 'all' && r.status !== fStatus.value) return false;
          return true;
        });
        countEl.textContent = t('emp.people', { n: String(filtered.length) });
        if (!filtered.length) {
          tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-6">${escapeHtml(t('emp.none'))}</td></tr>`;
          return;
        }
        tbody.innerHTML = filtered
          .map(
            (r) => `
          <tr>
            <td><a href="/employer/people/${encodeURIComponent(r.user.id)}" class="font-semibold text-fg hover:text-accent">${escapeHtml(r.user.name)}</a></td>
            <td class="text-muted">${escapeHtml(r.user.jobTitle || '—')}</td>
            <td class="text-muted">${escapeHtml(r.team?.name || '—')}</td>
            <td>${escapeHtml(r.path?.title || t('team.noPath'))}</td>
            <td>${r.path ? `${r.progressPercent}% (${r.doneLessons}/${r.totalLessons})` : '—'}</td>
            <td class="text-muted">${r.dueAt ? escapeHtml(formatDate(r.dueAt)) : '—'}</td>
            <td>${r.bestScore !== null ? `${r.bestScore}%` : '—'}</td>
            <td>${statusBadge(r.status)}</td>
          </tr>
        `
          )
          .join('');
      };

      [fTeam, fProj, fPath, fStatus].forEach((sel) => sel.addEventListener('change', draw));
      rootEl.querySelector('#f-clear')?.addEventListener('click', () => {
        fTeam.value = 'all';
        fProj.value = 'all';
        fPath.value = 'all';
        fStatus.value = 'all';
        draw();
      });

      rootEl.querySelector('#emp-export-csv')?.addEventListener('click', () => {
        const csv = toCsv(
          ['Name', 'Employee ID', 'Job', 'Team', 'Path', 'Progress %', 'Due', 'Best Score %', 'Status'],
          filtered.map((r) => [
            r.user.name,
            r.user.employeeId || '',
            r.user.jobTitle || '',
            r.team?.name || '',
            r.path?.title || '',
            r.progressPercent,
            r.dueAt ? r.dueAt.slice(0, 10) : '',
            r.bestScore ?? '',
            t(`emp.status.${r.status}`),
          ])
        );
        downloadFile('tunnelverse-readiness.csv', csv, 'text/csv;charset=utf-8');
      });

      draw();
    },
  };
}

export function renderEmployerPersonPage(ctx) {
  const viewer = getCurrentUser();
  const state = getState();
  const person = state.users.find((u) => u.id === ctx.params.userId);
  if (!viewer || !person) {
    return {
      title: 'Person not found',
      html: renderPageHeader({ backHref: '/employer', backLabel: t('emp.back'), title: 'Person not found' }),
    };
  }

  const enrs = state.enrolments.filter((e) => e.userId === person.id);
  const attempts = state.attempts.filter((a) => a.userId === person.id && a.submittedAt);
  const scenRuns = Object.values(state.scenarioRuns[person.id] ?? {});
  const lessons = Object.entries(state.lessonProgress[person.id] ?? {}).slice(0, 10);

  return {
    title: person.name,
    html: `
      ${renderPageHeader({
        backHref: '/employer',
        backLabel: t('emp.back'),
        kicker: person.employeeId || '',
        title: person.name,
        subtitle: person.jobTitle,
        actionsHtml: `<button type="button" onclick="window.print()" class="tv-btn-secondary text-xs">${escapeHtml(t('person.record'))}</button>`,
      })}

      <div class="grid gap-6 md:grid-cols-2">
        <section class="tv-card space-y-3">
          <h2 class="text-lg font-bold">${escapeHtml(t('person.paths'))}</h2>
          ${
            enrs.length
              ? enrs
                  .map((e) => {
                    const prog = getPathProgress(person.id, e.pathId);
                    return `<div class="rounded-xl border border-line bg-bg/60 p-3 flex justify-between text-sm"><span>${escapeHtml(prog?.path.title ?? e.pathId)}</span><strong class="text-accent">${prog?.percent ?? 0}%</strong></div>`;
                  })
                  .join('')
              : `<p class="text-sm text-muted">${escapeHtml(t('person.none'))}</p>`
          }
        </section>

        <section class="tv-card space-y-3">
          <h2 class="text-lg font-bold">${escapeHtml(t('person.attempts'))}</h2>
          ${
            attempts.length
              ? attempts
                  .map(
                    (a) =>
                      `<div class="rounded-xl border border-line bg-bg/60 p-3 flex justify-between text-sm"><span>${escapeHtml(getPathById(a.pathId)?.title ?? a.pathId)} · ${escapeHtml(formatDate(a.submittedAt))}</span><strong class="${a.passed ? 'text-ok' : 'text-warn'}">${a.percent}%</strong></div>`
                  )
                  .join('')
              : `<p class="text-sm text-muted">${escapeHtml(t('person.none'))}</p>`
          }
        </section>

        <section class="tv-card space-y-3">
          <h2 class="text-lg font-bold">${escapeHtml(t('person.scenarios'))}</h2>
          ${
            scenRuns.length
              ? scenRuns
                  .map(
                    (r) =>
                      `<div class="rounded-xl border border-line bg-bg/60 p-3 flex justify-between text-sm"><span>${escapeHtml(getScenarioById(r.scenarioId)?.title ?? r.scenarioId)}</span><span>${r.unsafeEnded ? `<span class="text-bad">${escapeHtml(t('person.unsafe'))}</span>` : `${r.bestPercent ?? 0}%`}</span></div>`
                  )
                  .join('')
              : `<p class="text-sm text-muted">${escapeHtml(t('person.none'))}</p>`
          }
        </section>

        <section class="tv-card space-y-3">
          <h2 class="text-lg font-bold">${escapeHtml(t('person.lessons'))}</h2>
          ${
            lessons.length
              ? lessons
                  .map(([lid, p]) => {
                    const info = getLessonWithModule(lid);
                    return `<div class="rounded-xl border border-line bg-bg/60 p-3 flex justify-between text-sm"><span>${escapeHtml(info?.lesson?.title ?? lid)}</span><span class="text-muted">${p.completedAt ? 'Done' : `${p.stepsDone}/${p.totalSteps}`}</span></div>`;
                  })
                  .join('')
              : `<p class="text-sm text-muted">${escapeHtml(t('person.none'))}</p>`
          }
        </section>
      </div>
    `,
  };
}

export function renderEmployerAssignPage() {
  const user = getCurrentUser();
  if (!user || !hasPermission(user.roles, 'assign_paths')) {
    return { title: t('assign.title'), html: `<div class="tv-card text-sm text-muted">Access requires Manager, Org admin, Faculty, or Super admin role.</div>` };
  }
  const state = getState();
  const paths = getPaths();
  const teams = state.teams.filter((tm) => tm.organisationId === user.organisationId);
  const projects = state.projects.filter((pr) => pr.organisationId === user.organisationId);
  const users = getVisibleOrgUsers(user, 'assign_paths');

  return {
    title: t('assign.title'),
    html: `
      ${renderPageHeader({
        backHref: '/employer',
        backLabel: t('emp.back'),
        title: t('assign.title'),
        subtitle: t('assign.intro'),
      })}
      <div class="grid gap-6 lg:grid-cols-[24rem_minmax(0,1fr)]">
        <form id="assign-form" class="tv-card space-y-4 self-start">
          <div>
            <label class="mb-1.5 block text-sm font-medium">${escapeHtml(t('assign.path'))}</label>
            <select id="as-path" class="tv-select">
              ${paths.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium">${escapeHtml(t('assign.to'))}</label>
            <select id="as-type" class="tv-select mb-2">
              <option value="team">${escapeHtml(t('assign.type.team'))}</option>
              <option value="project">${escapeHtml(t('assign.type.project'))}</option>
              <option value="user">${escapeHtml(t('assign.type.user'))}</option>
            </select>
            <select id="as-target" class="tv-select"></select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium">${escapeHtml(t('assign.due'))}</label>
            <input id="as-due" type="date" class="tv-input" />
          </div>
          <button type="submit" class="tv-btn-primary w-full">${escapeHtml(t('assign.submit'))}</button>
          <p id="as-msg" class="hidden text-sm text-ok"></p>
        </form>

        <section class="tv-card space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-bold">${escapeHtml(t('assign.list'))}</h2>
          </div>
          <div id="as-list" class="space-y-3"></div>
        </section>
      </div>
    `,
    mount: (rootEl) => {
      const typeSel = rootEl.querySelector('#as-type');
      const targetSel = rootEl.querySelector('#as-target');
      const listEl = rootEl.querySelector('#as-list');
      const msgEl = rootEl.querySelector('#as-msg');

      const fillTargets = () => {
        const tp = typeSel.value;
        const opts = tp === 'team' ? teams : tp === 'project' ? projects : users;
        targetSel.innerHTML = opts.map((o) => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.name)}</option>`).join('');
      };
      const drawList = () => {
        const list = state.assignments.filter((a) => a.organisationId === user.organisationId);
        if (!list.length) {
          listEl.innerHTML = `<p class="text-sm text-muted">${escapeHtml(t('assign.none'))}</p>`;
          return;
        }
        listEl.innerHTML = list
          .map((a) => {
            const p = getPathById(a.pathId);
            return `
              <div class="rounded-xl border border-line bg-bg/60 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="font-semibold text-sm">${escapeHtml(p?.title ?? a.pathId)} → ${escapeHtml(a.targetName)}</div>
                  <div class="text-xs text-muted">${escapeHtml(a.targetType)} · ${a.dueAt ? `Due ${escapeHtml(formatDate(a.dueAt))}` : 'No due date'}</div>
                </div>
                <span class="text-xs text-muted">${escapeHtml(formatDate(a.createdAt))}</span>
              </div>
            `;
          })
          .join('');
      };

      typeSel.addEventListener('change', fillTargets);
      fillTargets();
      drawList();

      rootEl.querySelector('#assign-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const due = rootEl.querySelector('#as-due').value;
        const cnt = assignTraining(user, {
          pathId: rootEl.querySelector('#as-path').value,
          targetType: typeSel.value,
          targetId: targetSel.value,
          dueAt: due ? new Date(due).toISOString() : null,
        });
        msgEl.textContent = t('assign.done', { n: String(cnt) });
        msgEl.classList.remove('hidden');
        drawList();
      });
    },
  };
}

export function renderEmployerHiringPage() {
  const user = getCurrentUser();
  if (!user || !hasPermission(user.roles, 'assign_paths')) {
    return { title: t('hiring.title'), html: `<div class="tv-card text-sm text-muted">Access requires Manager or Org admin role.</div>` };
  }
  const paths = getPaths();
  const state = getState();

  return {
    title: t('hiring.title'),
    html: `
      ${renderPageHeader({
        backHref: '/employer',
        backLabel: t('emp.back'),
        title: t('hiring.title'),
        subtitle: t('hiring.intro'),
      })}
      <div class="grid gap-6 lg:grid-cols-[24rem_minmax(0,1fr)]">
        <form id="hiring-form" class="tv-card space-y-4 self-start">
          <div>
            <label class="mb-1.5 block text-sm font-medium">${escapeHtml(t('hiring.assessment'))}</label>
            <select id="hc-path" class="tv-select">
              ${paths.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium">${escapeHtml(t('hiring.name'))}</label>
            <input id="hc-name" type="text" required class="tv-input" />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium">${escapeHtml(t('hiring.contact'))}</label>
            <input id="hc-contact" type="text" required class="tv-input" />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium">${escapeHtml(t('hiring.pass'))}</label>
            <input id="hc-pass" type="number" min="40" max="100" value="70" class="tv-input" />
          </div>
          <button type="submit" class="tv-btn-primary w-full">${escapeHtml(t('hiring.send'))}</button>
          <div id="hc-created" class="hidden rounded-xl border border-ok/30 bg-emerald-400/10 p-3 text-xs space-y-1"></div>
        </form>

        <section class="tv-card space-y-4">
          <h2 class="text-lg font-bold">${escapeHtml(t('hiring.list'))}</h2>
          <div id="hc-list" class="space-y-3"></div>
        </section>
      </div>
    `,
    mount: (rootEl) => {
      const listEl = rootEl.querySelector('#hc-list');
      const createdEl = rootEl.querySelector('#hc-created');

      const draw = () => {
        const list = state.hiringChecks.filter((h) => h.organisationId === user.organisationId);
        if (!list.length) {
          listEl.innerHTML = `<p class="text-sm text-muted">${escapeHtml(t('hiring.none'))}</p>`;
          return;
        }
        listEl.innerHTML = list
          .map((h) => {
            const p = getPathById(h.pathId);
            const statusText =
              h.status === 'completed'
                ? t('hiring.result', { percent: String(h.percent), result: h.passed ? t('hiring.passed') : t('hiring.failed'), minutes: String(h.durationMinutes ?? 1) })
                : h.status === 'in_progress'
                  ? t('hiring.inProgress')
                  : t('hiring.waiting');
            return `
              <div class="rounded-xl border border-line bg-bg/60 p-3.5 space-y-1">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <strong class="text-sm">${escapeHtml(h.candidateName)}</strong>
                  <span class="text-xs font-medium ${h.passed ? 'text-ok' : 'text-muted'}">${escapeHtml(statusText)}</span>
                </div>
                <div class="text-xs text-muted">${escapeHtml(p?.title ?? h.pathId)} · ${escapeHtml(h.contact)} · <a href="/check/${encodeURIComponent(h.token)}" class="text-accent underline">Open candidate link</a></div>
              </div>
            `;
          })
          .join('');
      };

      rootEl.querySelector('#hiring-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const chk = createHiringCheck(user, {
          pathId: rootEl.querySelector('#hc-path').value,
          candidateName: rootEl.querySelector('#hc-name').value,
          contact: rootEl.querySelector('#hc-contact').value,
          passMark: rootEl.querySelector('#hc-pass').value,
        });
        createdEl.classList.remove('hidden');
        createdEl.innerHTML = `
          <div>${escapeHtml(t('hiring.sent', { to: chk.contact }))}</div>
          <div>${escapeHtml(t('hiring.demoLink'))} <a href="/check/${encodeURIComponent(chk.token)}" class="text-accent font-semibold underline">/check/${escapeHtml(chk.token)}</a></div>
        `;
        e.target.reset();
        rootEl.querySelector('#hc-pass').value = '70';
        draw();
      });

      draw();
    },
  };
}

export function renderEmployerImportPage() {
  const user = getCurrentUser();
  if (!user || !hasPermission(user.roles, 'manage_users')) {
    return { title: t('import.title'), html: `<div class="tv-card text-sm text-muted">Access requires Org admin or Super admin role.</div>` };
  }

  return {
    title: t('import.title'),
    html: `
      ${renderPageHeader({
        backHref: '/org/users',
        backLabel: `← ${t('people.title')}`,
        title: t('import.title'),
        subtitle: t('import.intro'),
        actionsHtml: `<button type="button" id="imp-template" class="tv-btn-secondary text-xs">⬇ ${escapeHtml(t('import.template'))}</button>`,
      })}
      <form id="imp-form" class="tv-card max-w-xl space-y-4">
        <label class="block text-sm font-medium" for="imp-file">${escapeHtml(t('import.file'))}</label>
        <input id="imp-file" type="file" accept=".csv,text/csv" required class="tv-input" />
        <button type="submit" class="tv-btn-primary">${escapeHtml(t('import.submit'))}</button>
        <div id="imp-result" class="hidden space-y-2 border-t border-line pt-4 text-sm"></div>
      </form>
    `,
    mount: (rootEl) => {
      rootEl.querySelector('#imp-template')?.addEventListener('click', () => {
        const csv = 'name,email,phone,employee_id,role,team,project,job_title\nVikram Rana,vikram.rana@demo-contractor.example,,DC-4001,learner,Heading crew A,Metro tunnel package,Jumbo operator';
        downloadFile('tunnelverse-people-template.csv', csv, 'text/csv;charset=utf-8');
      });

      rootEl.querySelector('#imp-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const file = rootEl.querySelector('#imp-file').files?.[0];
        if (!file) return;
        const text = await file.text();
        const rows = parseCsv(text);
        const res = importPeopleRows(user, rows);
        const out = rootEl.querySelector('#imp-result');
        out.classList.remove('hidden');
        out.innerHTML = `
          <p class="font-semibold text-ok">${escapeHtml(t('import.result', { invited: String(res.invited), rows: String(res.total) }))}</p>
          ${
            res.errors.length
              ? `<div class="text-xs text-bad space-y-1">
                  <strong>${escapeHtml(t('import.errors'))}:</strong>
                  ${res.errors.map((er) => `<div>${escapeHtml(t('import.row', { n: String(er.row) }))}: ${escapeHtml(er.message)}</div>`).join('')}
                </div>`
              : ''
          }
        `;
      });
    },
  };
}

export function renderEmployerReportsPage() {
  const user = getCurrentUser();
  if (!user || !hasPermission(user.roles, 'download_reports')) {
    return { title: t('reports.title'), html: `<div class="tv-card text-sm text-muted">Access requires Manager, Org admin, or Faculty role.</div>` };
  }
  const rows = getReadinessRows(user);
  const state = getState();

  return {
    title: t('reports.title'),
    html: `
      ${renderPageHeader({
        backHref: '/employer',
        backLabel: t('emp.back'),
        title: t('reports.title'),
        subtitle: t('reports.intro'),
      })}
      <div class="grid gap-4 md:grid-cols-2">
        <div class="tv-card space-y-3">
          <h2 class="font-bold text-lg">${escapeHtml(t('reports.readiness'))}</h2>
          <p class="text-sm text-muted">${escapeHtml(t('reports.readiness.body'))}</p>
          <button type="button" id="rep-readiness" class="tv-btn-primary text-xs">⬇ Download CSV</button>
        </div>
        <div class="tv-card space-y-3">
          <h2 class="font-bold text-lg">${escapeHtml(t('reports.assignments'))}</h2>
          <p class="text-sm text-muted">${escapeHtml(t('reports.assignments.body'))}</p>
          <button type="button" id="rep-assignments" class="tv-btn-primary text-xs">⬇ Download CSV</button>
        </div>
        <div class="tv-card space-y-3">
          <h2 class="font-bold text-lg">${escapeHtml(t('reports.project'))}</h2>
          <p class="text-sm text-muted">${escapeHtml(t('reports.project.body'))}</p>
          <button type="button" onclick="window.print()" class="tv-btn-secondary text-xs">🖨 Print / PDF</button>
        </div>
        <div class="tv-card space-y-3">
          <h2 class="font-bold text-lg">${escapeHtml(t('reports.record'))}</h2>
          <p class="text-sm text-muted">${escapeHtml(t('reports.record.body'))}</p>
          <a href="/employer" class="tv-btn-secondary text-xs">${escapeHtml(t('menu.readiness'))} →</a>
        </div>
      </div>
    `,
    mount: (rootEl) => {
      rootEl.querySelector('#rep-readiness')?.addEventListener('click', () => {
        const csv = toCsv(
          ['Name', 'Employee ID', 'Job', 'Team', 'Path', 'Progress %', 'Best Score %', 'Status', 'Certificate'],
          rows.map((r) => [
            r.user.name,
            r.user.employeeId || '',
            r.user.jobTitle || '',
            r.team?.name || '',
            r.path?.title || '',
            r.progressPercent,
            r.bestScore ?? '',
            t(`emp.status.${r.status}`),
            r.certificate?.verifyId || '',
          ])
        );
        downloadFile('team-readiness.csv', csv, 'text/csv;charset=utf-8');
      });
      rootEl.querySelector('#rep-assignments')?.addEventListener('click', () => {
        const list = state.assignments.filter((a) => a.organisationId === user.organisationId);
        const csv = toCsv(
          ['Path', 'Target Type', 'Target', 'Due', 'Created'],
          list.map((a) => [getPathById(a.pathId)?.title ?? a.pathId, a.targetType, a.targetName, a.dueAt ?? '', a.createdAt])
        );
        downloadFile('assignments.csv', csv, 'text/csv;charset=utf-8');
      });
    },
  };
}

export function renderTeamPage() {
  const user = getCurrentUser();
  if (!user) return { title: t('team.title'), html: `<div class="tv-card text-sm text-muted">Please sign in.</div>` };
  const state = getState();
  const managedTeams = state.teams.filter((tm) => user.teamMemberships?.some((m) => m.id === tm.id && m.manager));
  const rows = getReadinessRows(user);

  return {
    title: t('team.title'),
    html: `
      ${renderPageHeader({
        backHref: '/home',
        backLabel: t('path.back'),
        title: t('team.title'),
      })}
      ${
        managedTeams.length === 0
          ? `<div class="tv-card text-sm text-muted">${escapeHtml(t('team.none'))}</div>`
          : `<div class="space-y-6">
              ${managedTeams
                .map((tm) => {
                  const members = rows.filter((r) => r.user.teamMemberships?.some((m) => m.id === tm.id));
                  return `
                    <section class="tv-card space-y-3">
                      <div class="flex items-center justify-between">
                        <h2 class="text-lg font-bold">${escapeHtml(tm.name)}</h2>
                        <span class="text-xs text-muted">${escapeHtml(t('team.people', { n: String(members.length) }))}</span>
                      </div>
                      <div class="tv-table-wrap">
                        <table class="tv-table">
                          <thead><tr><th>${escapeHtml(t('team.name'))}</th><th>${escapeHtml(t('team.job'))}</th><th>${escapeHtml(t('team.employeeId'))}</th><th>${escapeHtml(t('team.progress'))}</th></tr></thead>
                          <tbody>
                            ${members
                              .map(
                                (r) => `
                              <tr>
                                <td><a href="/employer/people/${encodeURIComponent(r.user.id)}" class="font-medium hover:text-accent">${escapeHtml(r.user.name)}</a></td>
                                <td class="text-muted">${escapeHtml(r.user.jobTitle || '—')}</td>
                                <td class="text-muted">${escapeHtml(r.user.employeeId || '—')}</td>
                                <td>${r.path ? escapeHtml(t('team.progressOf', { percent: String(r.progressPercent), done: String(r.doneLessons), total: String(r.totalLessons) })) : escapeHtml(t('team.noPath'))}</td>
                              </tr>
                            `
                              )
                              .join('')}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  `;
                })
                .join('')}
            </div>`
      }
    `,
  };
}
