import { renderPageHeader } from '../components/PageHeader.js';
import { renderProgressRing } from '../components/ProgressRing.js';
import { t } from '../i18n.js';
import { hasPermission } from '../permissions.js';
import {
  computeGamification,
  getCurrentUser,
  getPathProgress,
  getState,
  getUserEnrolments,
} from '../store.js';
import { escapeHtml, formatDate } from '../utils/dom.js';

export function renderHomePage() {
  const user = getCurrentUser();
  if (!user) {
    return {
      title: t('menu.home'),
      html: `
        <div class="tv-card text-center py-12 space-y-4">
          <h1 class="text-2xl font-bold">${escapeHtml(t('login.title'))}</h1>
          <p class="text-sm text-muted">Sign in with a demo account or your credentials to see your learning dashboard.</p>
          <a href="/login?next=/home" class="tv-btn-primary">${escapeHtml(t('menu.signIn'))}</a>
        </div>
      `,
    };
  }

  const state = getState();
  const enrs = getUserEnrolments(user.id);
  const primaryEnr = enrs[0] ?? null;
  const prog = primaryEnr ? getPathProgress(user.id, primaryEnr.pathId) : null;
  const certs = state.certificates.filter((c) => c.userId === user.id);
  const completedLessons = Object.values(state.lessonProgress[user.id] ?? {}).filter((l) => l.completedAt).length;
  const completedScenarios = Object.values(state.scenarioRuns[user.id] ?? {}).filter((r) => r.completed && !r.unsafeEnded).length;
  const completedAssessments = state.attempts.filter((a) => a.userId === user.id && a.submittedAt).length;
  const game = computeGamification(user.id);
  const notifs = state.notifications[user.id] ?? [];

  const toolCards = [];
  if (hasPermission(user.roles, 'view_team_results')) {
    toolCards.push({ href: '/employer', title: t('menu.readiness'), body: t('me.readiness.body') });
  }
  if (hasPermission(user.roles, 'assign_paths')) {
    toolCards.push({ href: '/employer/assign', title: t('menu.assign'), body: t('me.assign.body') });
    toolCards.push({ href: '/employer/hiring', title: t('menu.hiring'), body: t('me.hiring.body') });
  }
  if (hasPermission(user.roles, 'manage_users')) {
    toolCards.push({ href: '/org/users', title: t('menu.people'), body: t('me.people.body') });
  }
  if (hasPermission(user.roles, 'download_reports')) {
    toolCards.push({ href: '/employer/reports', title: t('menu.reports'), body: t('me.reports.body') });
  }
  if (hasPermission(user.roles, 'edit_content')) {
    toolCards.push({ href: '/studio', title: t('menu.studio'), body: t('me.studio.body') });
  }
  if (hasPermission(user.roles, 'approve_content')) {
    toolCards.push({ href: '/review', title: t('menu.review'), body: t('me.review.body') });
  }
  if (hasPermission(user.roles, 'manage_organisations')) {
    toolCards.push({ href: '/admin', title: t('menu.organisations'), body: t('me.organisations.body') });
  }

  return {
    title: t('menu.home'),
    html: `
      ${renderPageHeader({
        kicker: user.organisation,
        title: t('me.welcome', { name: user.name }),
        subtitle: user.jobTitle,
        actionsHtml: user.orgSettings?.gamificationEnabled
          ? `<a href="/profile" class="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-medium hover:border-accent">
              <span class="text-accent font-bold">${escapeHtml(t('game.levelName', { n: String(game.level), name: game.levelName }))}</span>
              <span class="text-muted">· ${game.xp} XP · ${escapeHtml(t('game.streak', { n: String(game.streak) }))}</span>
            </a>`
          : '',
      })}

      ${
        user.isDemo
          ? `<div class="mb-6 rounded-2xl border border-info/25 bg-info/10 px-4 py-3 text-sm text-fg/90">${escapeHtml(t('me.demoBanner'))}</div>`
          : ''
      }

      <div class="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)]">
        <div class="space-y-6">
          <section class="tv-card space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-lg font-bold">${escapeHtml(t('me.path.title'))}</h2>
              <a href="/paths" class="text-xs font-medium text-accent hover:underline">${escapeHtml(t('me.path.browse'))} →</a>
            </div>
            ${
              prog
                ? `
              <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div class="flex items-center gap-4 min-w-0">
                  ${renderProgressRing(prog.percent, 68, 6)}
                  <div class="min-w-0">
                    <div class="font-semibold text-fg text-lg truncate">${escapeHtml(prog.path.title)}</div>
                    <div class="text-sm text-muted">${escapeHtml(t('me.path.lessons', { done: String(prog.doneLessons), total: String(prog.totalLessons), modules: String(prog.doneModules), modulesTotal: String(prog.totalModules) }))}</div>
                    ${prog.enrolment?.dueAt ? `<div class="mt-1 text-xs text-warn">${escapeHtml(t('me.path.due', { date: formatDate(prog.enrolment.dueAt) }))}</div>` : ''}
                  </div>
                </div>
                <div class="flex flex-wrap gap-2 shrink-0">
                  ${
                    prog.nextLesson
                      ? `<a href="/learn/${encodeURIComponent(prog.nextLesson.id)}" class="tv-btn-primary">${escapeHtml(t('me.path.continue'))} →</a>`
                      : `<a href="/assess/${encodeURIComponent(prog.path.id)}" class="tv-btn-primary">${escapeHtml(t('path.final.open'))} →</a>`
                  }
                  <a href="/paths/${encodeURIComponent(prog.path.id)}" class="tv-btn-secondary">${escapeHtml(t('me.path.open'))}</a>
                </div>
              </div>
              ${
                prog.nextLesson
                  ? `<p class="text-xs text-muted border-t border-line pt-3">${escapeHtml(t('me.path.next', { lesson: prog.nextLesson.title }))}</p>`
                  : ''
              }
            `
                : `
              <p class="text-sm text-muted">${escapeHtml(t('me.path.noneEnrolled'))}</p>
              <a href="/paths" class="tv-btn-primary">${escapeHtml(t('me.path.browse'))}</a>
            `
            }
          </section>

          <section class="grid grid-cols-3 gap-3">
            <div class="tv-card text-center">
              <div class="text-2xl font-bold text-accent">${completedLessons}</div>
              <div class="mt-1 text-xs text-muted">${escapeHtml(t('me.stats.lessons'))}</div>
            </div>
            <div class="tv-card text-center">
              <div class="text-2xl font-bold text-fg">${completedScenarios}</div>
              <div class="mt-1 text-xs text-muted">${escapeHtml(t('me.stats.scenarios'))}</div>
            </div>
            <div class="tv-card text-center">
              <div class="text-2xl font-bold text-ok">${completedAssessments}</div>
              <div class="mt-1 text-xs text-muted">${escapeHtml(t('me.stats.assessments'))}</div>
            </div>
          </section>

          ${
            toolCards.length
              ? `
            <section class="space-y-3">
              <h2 class="text-lg font-bold">${escapeHtml(t('me.manage.title'))}</h2>
              <div class="grid gap-3 sm:grid-cols-2">
                ${toolCards
                  .map(
                    (c) => `
                  <a href="${escapeHtml(c.href)}" class="tv-card group transition hover:border-line-strong">
                    <div class="font-semibold text-fg group-hover:text-accent">${escapeHtml(c.title)} →</div>
                    <p class="mt-1 text-sm text-muted">${escapeHtml(c.body)}</p>
                  </a>
                `
                  )
                  .join('')}
              </div>
            </section>
          `
              : ''
          }
        </div>

        <aside class="space-y-6">
          <section class="tv-card space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold">${escapeHtml(t('me.certificates.title'))}</h2>
              <a href="/certificates" class="text-xs text-accent hover:underline">${escapeHtml(t('me.certificates.view'))}</a>
            </div>
            ${
              certs.length
                ? certs
                    .map(
                      (c) => `
                  <a href="/verify/${encodeURIComponent(c.verifyId)}" class="block rounded-xl border border-line bg-bg/70 p-3 hover:border-accent transition">
                    <div class="font-semibold text-sm">${escapeHtml(c.pathTitle)}</div>
                    <div class="mt-0.5 text-xs text-muted">${escapeHtml(c.verifyId)} · ${c.percent}%</div>
                  </a>
                `
                    )
                    .join('')
                : `<p class="text-sm text-muted">${escapeHtml(t('me.certificates.none'))}</p>`
            }
          </section>

          <section class="tv-card space-y-3">
            <h2 class="text-base font-bold">${escapeHtml(t('me.notifications'))}</h2>
            ${
              notifs.length
                ? `<ul class="space-y-2 text-sm">${notifs.slice(0, 5).map((n) => `<li class="rounded-xl border border-line bg-bg/60 p-2.5 text-muted">${escapeHtml(n.text)}</li>`).join('')}</ul>`
                : `<p class="text-sm text-muted">${escapeHtml(t('me.notifications.none'))}</p>`
            }
          </section>
        </aside>
      </div>
    `,
  };
}
