import { renderPageHeader } from '../components/PageHeader.js';
import { t } from '../i18n.js';
import {
  computeGamification,
  getCurrentUser,
  getModuleById,
  getPathById,
  getPathProgress,
  getState,
  getUserEnrolments,
} from '../store.js';
import { downloadFile, escapeHtml, formatDate } from '../utils/dom.js';

export function renderProfilePage() {
  const user = getCurrentUser();
  if (!user) {
    return {
      title: t('menu.profile'),
      html: `<div class="tv-card py-10 text-center space-y-4"><p class="text-muted">Sign in to view your profile.</p><a href="/login?next=/profile" class="tv-btn-primary">${escapeHtml(t('menu.signIn'))}</a></div>`,
    };
  }

  const state = getState();
  const game = computeGamification(user.id);
  const enrs = getUserEnrolments(user.id);
  const attempts = state.attempts.filter((a) => a.userId === user.id && a.submittedAt).sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

  // Weak areas (<60% in latest attempt)
  const latestAtt = attempts[0];
  const weakAreas = Object.entries(latestAtt?.topics ?? {})
    .filter(([, obj]) => obj.percent < 60)
    .map(([topicId, obj]) => {
      const mod = getModuleById(topicId);
      return { topicId, title: mod?.title ?? topicId, percent: obj.percent, firstLessonId: mod?.lessons?.[0]?.id ?? null };
    });

  // Team leaderboard (if enabled by org)
  let leaderboardRows = [];
  if (user.orgSettings?.leaderboardsEnabled && user.teamMemberships?.length) {
    const teamIds = new Set(user.teamMemberships.map((m) => m.id));
    leaderboardRows = state.users
      .filter((u) => !u.deactivatedAt && u.teamMemberships?.some((m) => teamIds.has(m.id)))
      .map((u) => ({ id: u.id, name: u.name, xp: computeGamification(u.id).xp }))
      .sort((a, b) => b.xp - a.xp);
  }

  return {
    title: t('menu.profile'),
    html: `
      ${renderPageHeader({
        backHref: '/home',
        backLabel: t('path.back'),
        kicker: user.organisation,
        title: user.name,
        subtitle: user.jobTitle,
        actionsHtml: `<button type="button" id="profile-export-btn" class="tv-btn-secondary text-xs">${escapeHtml(t('profile.export'))}</button>`,
      })}

      ${
        user.orgSettings?.gamificationEnabled !== false
          ? `
        <div class="grid gap-4 md:grid-cols-3 mb-6">
          <div class="tv-card space-y-2">
            <div class="text-xs uppercase tracking-wider text-muted">${escapeHtml(t('profile.level'))}</div>
            <div class="text-xl font-bold text-accent">${escapeHtml(t('game.levelName', { n: String(game.level), name: game.levelName }))}</div>
            <div class="h-2 w-full rounded-full bg-bg overflow-hidden">
              <div class="h-full bg-accent" style="width:${Math.round((game.intoLevel / game.xpPerLevel) * 100)}%"></div>
            </div>
            <div class="text-xs text-muted">${game.xp} XP · ${escapeHtml(t('game.toNext', { n: String(game.toNext) }))}</div>
          </div>
          <div class="tv-card space-y-2">
            <div class="text-xs uppercase tracking-wider text-muted">${escapeHtml(t('profile.streak'))}</div>
            <div class="text-xl font-bold">${escapeHtml(t('game.streak', { n: String(game.streak) }))}</div>
            <div class="text-xs text-muted">${escapeHtml(t('profile.bestStreak', { n: String(game.bestStreak) }))} · ${escapeHtml(t('profile.freeSkip'))}</div>
          </div>
          <div class="tv-card space-y-2">
            <div class="text-xs uppercase tracking-wider text-muted">${escapeHtml(t('profile.thisWeek', { n: String(game.thisWeekXp) }))}</div>
            <p class="text-xs text-muted pt-1">${escapeHtml(t('profile.gameNote'))}</p>
          </div>
        </div>

        <section class="tv-card mb-6 space-y-3">
          <h2 class="text-lg font-bold">${escapeHtml(t('profile.badges'))}</h2>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            ${game.badges
              .map(
                (b) => `
              <div class="rounded-xl border p-3.5 ${b.awardedAt ? 'border-accent/40 bg-accent/5' : 'border-line bg-bg/50 opacity-55'}">
                <div class="font-semibold text-sm">${b.awardedAt ? '★ ' : ''}${escapeHtml(b.title)}</div>
                <div class="mt-1 text-xs text-muted">${escapeHtml(b.description)}</div>
                ${b.awardedAt ? `<div class="mt-1.5 text-[11px] text-accent">${escapeHtml(t('profile.earnedOn', { date: formatDate(b.awardedAt) }))}</div>` : ''}
              </div>
            `
              )
              .join('')}
          </div>
        </section>
      `
          : ''
      }

      <div class="grid gap-6 md:grid-cols-2">
        <section class="tv-card space-y-3">
          <h2 class="text-lg font-bold">${escapeHtml(t('profile.weak'))}</h2>
          <p class="text-xs text-muted">${escapeHtml(t('profile.weakIntro'))}</p>
          ${
            weakAreas.length === 0
              ? `<p class="text-sm text-muted">${escapeHtml(t('profile.weakNone'))}</p>`
              : `<ul class="space-y-2">
                  ${weakAreas
                    .map(
                      (w) => `
                    <li class="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg/60 p-3 text-sm">
                      <span>${escapeHtml(w.title)} (${w.percent}%)</span>
                      ${w.firstLessonId ? `<a href="/learn/${encodeURIComponent(w.firstLessonId)}" class="text-xs font-semibold text-accent hover:underline">${escapeHtml(t('profile.review', { title: w.title }))}</a>` : ''}
                    </li>
                  `
                    )
                    .join('')}
                </ul>`
          }
        </section>

        <section class="tv-card space-y-3">
          <h2 class="text-lg font-bold">${escapeHtml(t('profile.paths'))}</h2>
          ${
            enrs.length === 0
              ? `<p class="text-sm text-muted">${escapeHtml(t('profile.noPaths'))}</p>`
              : `<ul class="space-y-2.5">
                  ${enrs
                    .map((enr) => {
                      const prog = getPathProgress(user.id, enr.pathId);
                      if (!prog) return '';
                      return `
                        <li class="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg/60 p-3 text-sm">
                          <div>
                            <a href="/paths/${encodeURIComponent(enr.pathId)}" class="font-semibold hover:text-accent">${escapeHtml(prog.path.title)}</a>
                            <div class="text-xs text-muted">${escapeHtml(t('profile.lessonsDone', { done: String(prog.doneLessons), total: String(prog.totalLessons) }))}${enr.dueAt ? ` · ${escapeHtml(t('profile.due', { date: formatDate(enr.dueAt) }))}` : ''}</div>
                          </div>
                          <span class="font-bold text-accent">${prog.percent}%</span>
                        </li>
                      `;
                    })
                    .join('')}
                </ul>`
          }
        </section>
      </div>

      ${
        leaderboardRows.length
          ? `
        <section class="tv-card mt-6 space-y-3">
          <h2 class="text-lg font-bold">${escapeHtml(t('profile.leaderboard'))}</h2>
          <ol class="space-y-2">
            ${leaderboardRows
              .map(
                (r, idx) => `
              <li class="flex items-center justify-between rounded-xl border border-line bg-bg/60 px-4 py-2.5 text-sm ${r.id === user.id ? 'border-accent/50' : ''}">
                <span><span class="mr-2 font-mono text-xs text-muted">#${idx + 1}</span>${escapeHtml(r.name)}</span>
                <span class="font-semibold text-accent">${r.xp} XP</span>
              </li>
            `
              )
              .join('')}
          </ol>
        </section>
      `
          : ''
      }

      <section class="tv-card mt-6 space-y-2">
        <h2 class="text-lg font-bold">${escapeHtml(t('profile.vr'))}</h2>
        <p class="text-sm text-muted">${escapeHtml(t('profile.vrLater'))}</p>
      </section>
    `,
    mount: (rootEl) => {
      rootEl.querySelector('#profile-export-btn')?.addEventListener('click', () => {
        const exportObj = {
          user: { id: user.id, name: user.name, email: user.email, jobTitle: user.jobTitle, roles: user.roles },
          gamification: game,
          enrolments: enrs,
          lessonProgress: state.lessonProgress[user.id] ?? {},
          attempts,
          certificates: state.certificates.filter((c) => c.userId === user.id),
        };
        downloadFile(`tunnelverse-${user.id}-data.json`, JSON.stringify(exportObj, null, 2));
      });
    },
  };
}
