import { renderDraftNotice } from '../components/DraftNotice.js';
import { renderPageHeader } from '../components/PageHeader.js';
import { renderProgressRing } from '../components/ProgressRing.js';
import { t } from '../i18n.js';
import { getAssessmentByPath, getCurrentUser, getModuleById, getPathProgress, getPaths } from '../store.js';
import { escapeHtml, formatDate } from '../utils/dom.js';

export function renderPathsPage() {
  const user = getCurrentUser();
  const paths = getPaths();

  return {
    title: t('paths.title'),
    html: `
      ${renderPageHeader({
        title: t('paths.title'),
        subtitle: t('paths.intro'),
      })}
      <div class="grid gap-4 md:grid-cols-2">
        ${paths
          .map((p) => {
            const prog = user ? getPathProgress(user.id, p.id) : null;
            const totalLessons = p.modules.reduce((acc, pm) => acc + (getModuleById(pm.moduleId)?.lessons?.length ?? 0), 0);
            return `
              <a href="/paths/${encodeURIComponent(p.id)}" class="tv-card group flex flex-col gap-4 transition hover:-translate-y-0.5 hover:border-line-strong">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <span class="rounded-full border border-line bg-bg px-2.5 py-0.5 text-[11px] uppercase tracking-wider text-accent">${escapeHtml(p.audience)}</span>
                    <h2 class="mt-2 text-xl font-bold text-fg group-hover:text-accent">${escapeHtml(p.title)}</h2>
                  </div>
                  ${prog ? renderProgressRing(prog.percent, 56, 5) : ''}
                </div>
                <p class="text-sm text-muted flex-1">${escapeHtml(p.description)}</p>
                <div class="flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
                  <span>${escapeHtml(t('paths.modules', { n: String(p.modules.length) }))} · ${totalLessons} lessons</span>
                  <span class="font-semibold text-accent">${escapeHtml(t('me.path.open'))} →</span>
                </div>
              </a>
            `;
          })
          .join('')}
      </div>
    `,
  };
}

export function renderPathDetailPage(ctx) {
  const user = getCurrentUser();
  const pathId = ctx.params.pathId;
  const prog = getPathProgress(user?.id ?? '__guest__', pathId);

  if (!prog) {
    return {
      title: 'Path not found',
      html: renderPageHeader({ backHref: '/paths', backLabel: `← ${t('paths.title')}`, title: 'Path not found' }),
    };
  }

  const ass = getAssessmentByPath(pathId);

  return {
    title: prog.path.title,
    html: `
      ${renderPageHeader({
        backHref: user ? '/home' : '/paths',
        backLabel: user ? t('path.back') : `← ${t('paths.title')}`,
        kicker: prog.path.audience,
        title: prog.path.title,
        subtitle: prog.path.description,
        actionsHtml: user ? renderProgressRing(prog.percent, 60, 5) : '',
      })}
      ${renderDraftNotice({ kind: 'learn', draft: true })}

      ${
        prog.enrolment?.dueAt
          ? `<p class="mb-4 text-sm text-warn">${escapeHtml(t('path.due', { date: formatDate(prog.enrolment.dueAt) }))}</p>`
          : ''
      }

      <div class="space-y-4">
        ${prog.modules
          .map(
            (mod, idx) => `
          <section class="tv-card ${mod.locked && user ? 'opacity-75' : ''}">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <div class="text-xs font-semibold uppercase tracking-wider text-muted">Module ${idx + 1} · ${escapeHtml(t('path.minutes', { n: String(mod.estimatedMinutes ?? 20) }))}</div>
                <h2 class="mt-0.5 text-lg font-bold">${escapeHtml(mod.title)}</h2>
              </div>
              <div class="text-xs font-medium ${mod.completed ? 'text-ok' : 'text-muted'}">
                ${
                  mod.locked && user
                    ? escapeHtml(t('path.locked', { modules: mod.missingRequirementTitles.join(', ') }))
                    : escapeHtml(t('path.lessons', { done: String(mod.doneCount), total: String(mod.totalCount) }))
                }
              </div>
            </div>
            <ul class="mt-3 divide-y divide-line/60">
              ${mod.lessons
                .map((l, lIdx) => {
                  const statusLabel = t(`status.${l.status}`);
                  const statusClass = l.status === 'done' ? 'text-ok bg-emerald-400/10 border-emerald-400/25' : l.status === 'started' ? 'text-accent bg-amber-400/10 border-amber-400/25' : 'text-muted bg-bg border-line';
                  const btnLabel = l.status === 'done' ? t('path.review') : l.status === 'started' ? t('path.continue') : t('path.start');
                  const lockedForUser = mod.locked && Boolean(user);
                  return `
                    <li class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div class="min-w-0">
                        <div class="font-medium text-fg">${lIdx + 1}. ${escapeHtml(l.title)}</div>
                        ${l.objective ? `<p class="text-xs text-muted mt-0.5">${escapeHtml(l.objective)}</p>` : ''}
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        <span class="rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusClass}">${escapeHtml(statusLabel)}</span>
                        ${
                          lockedForUser
                            ? `<span class="text-xs text-muted px-2">Locked</span>`
                            : `<a href="/learn/${encodeURIComponent(l.id)}" class="tv-btn-secondary text-xs py-1.5 px-3">${escapeHtml(btnLabel)}</a>`
                        }
                      </div>
                    </li>
                  `;
                })
                .join('')}
            </ul>
          </section>
        `
          )
          .join('')}
      </div>

      ${
        ass
          ? `
        <section class="mt-6 tv-card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-accent/30 bg-gradient-to-br from-accent/10 to-surface">
          <div>
            <h2 class="text-lg font-bold">${escapeHtml(t('path.final.title'))}</h2>
            <p class="mt-1 text-sm text-muted">${escapeHtml(t('path.final.body', { n: String(ass.drawRule?.count ?? 16), minutes: String(ass.timeLimitMinutes), pass: String(ass.passMark) }))}</p>
            ${prog.certificate ? `<p class="mt-1 text-xs font-semibold text-ok">${escapeHtml(t('path.final.passed', { code: prog.certificate.verifyId }))}</p>` : ''}
          </div>
          <a href="/assess/${encodeURIComponent(pathId)}" class="tv-btn-primary shrink-0">${escapeHtml(t('path.final.open'))} →</a>
        </section>
      `
          : ''
      }
    `,
  };
}
