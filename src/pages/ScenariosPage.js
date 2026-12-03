import { renderDraftNotice } from '../components/DraftNotice.js';
import { mountModelViewer, renderModelViewerMarkup } from '../components/ModelViewer.js';
import { renderPageHeader } from '../components/PageHeader.js';
import { t } from '../i18n.js';
import { navigate } from '../router.js';
import {
  getCurrentUser,
  getModelById,
  getScenarioById,
  getScenarioRun,
  getScenarios,
  startScenarioRun,
  submitScenarioChoice,
} from '../store.js';
import { escapeHtml } from '../utils/dom.js';

const AREAS = ['drill-and-blast', 'natm-support', 'groundwater', 'ventilation', 'emergencies'];

export function renderScenariosPage() {
  const user = getCurrentUser();
  const scenarios = getScenarios();

  return {
    title: t('scen.title'),
    html: `
      ${renderPageHeader({
        title: t('scen.title'),
        subtitle: t('scen.intro'),
      })}
      <div class="space-y-8">
        ${AREAS.map((area) => {
          const list = scenarios.filter((s) => s.area === area);
          if (!list.length) return '';
          return `
            <section class="space-y-3">
              <h2 class="text-lg font-bold">${escapeHtml(t(`scen.area.${area}`))}</h2>
              <div class="grid gap-3 md:grid-cols-2">
                ${list
                  .map((s) => {
                    const run = user ? getScenarioRun(user.id, s.id) : null;
                    const badge = run
                      ? run.bestPercent !== null
                        ? t('scen.best', { percent: String(run.bestPercent) })
                        : t('scen.inProgress')
                      : t('scen.new');
                    const cta = run && !run.completed ? t('scen.resume') : run?.completed ? t('scen.again') : t('scen.start');
                    return `
                      <a href="/scenarios/${encodeURIComponent(s.id)}" class="tv-card group flex flex-col justify-between gap-3 transition hover:border-line-strong">
                        <div>
                          <div class="flex items-center justify-between gap-2">
                            <span class="rounded-full border border-line bg-bg px-2.5 py-0.5 text-[11px] text-muted">${escapeHtml(badge)}</span>
                            <span class="text-xs font-semibold text-accent">${escapeHtml(cta)} →</span>
                          </div>
                          <h3 class="mt-2 font-semibold text-fg group-hover:text-accent">${escapeHtml(s.title)}</h3>
                          <p class="mt-1 text-sm text-muted">${escapeHtml(s.summary)}</p>
                        </div>
                      </a>
                    `;
                  })
                  .join('')}
              </div>
            </section>
          `;
        }).join('')}
      </div>
    `,
  };
}

export function renderScenarioDetailPage(ctx) {
  const user = getCurrentUser();
  const userId = user?.id ?? '__guest__';
  const scen = getScenarioById(ctx.params.scenarioId);

  if (!scen) {
    return {
      title: 'Scenario not found',
      html: renderPageHeader({ backHref: '/scenarios', backLabel: t('scen.back'), title: 'Scenario not found' }),
    };
  }

  let run = getScenarioRun(userId, scen.id);
  if (!run) {
    run = startScenarioRun(userId, scen.id);
  }

  return {
    title: scen.title,
    html: `
      ${renderPageHeader({
        backHref: '/scenarios',
        backLabel: t('scen.back'),
        kicker: t(`scen.area.${scen.area}`),
        title: scen.title,
        subtitle: scen.summary,
        actionsHtml: `<a href="/studio?scenario=${encodeURIComponent(scen.id)}" class="tv-btn-secondary text-xs">✎ Edit scenario</a>`,
      })}
      ${renderDraftNotice({ kind: 'scenario', draft: scen.draft !== false })}
      <div id="scen-body" class="space-y-6"></div>
    `,
    mount: (rootEl) => {
      const bodyEl = rootEl.querySelector('#scen-body');
      let modelCleanup = () => {};

      const draw = () => {
        modelCleanup();
        const curRun = getScenarioRun(userId, scen.id);
        const node = curRun.currentNodeId ? scen.nodes.find((n) => n.id === curRun.currentNodeId) : null;

        if (curRun.completed) {
          const outcomeText = node?.outcome || (curRun.unsafeEnded ? t('scen.unsafeEnd') : '');
          const unsafeChoice = curRun.choices.find((c) => c.rating === 'unsafe');
          bodyEl.innerHTML = `
            <div class="tv-card space-y-4 ${curRun.unsafeEnded ? 'border-bad/40 bg-red-400/5' : 'border-ok/35 bg-emerald-400/5'}">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="text-xl font-bold">${escapeHtml(t('scen.result'))}</h2>
                <span class="rounded-full px-3 py-1 text-sm font-bold ${curRun.unsafeEnded ? 'bg-red-400/15 text-bad' : 'bg-emerald-400/15 text-ok'}">
                  ${escapeHtml(t('scen.score', { percent: String(curRun.lastPercent ?? 0) }))}
                </span>
              </div>
              <p class="text-base text-fg">${escapeHtml(outcomeText)}</p>
              ${
                unsafeChoice?.lessonId
                  ? `<a href="/learn/${encodeURIComponent(unsafeChoice.lessonId)}" class="tv-btn-primary">${escapeHtml(t('scen.reviewLesson'))} →</a>`
                  : ''
              }
              <div class="pt-2">
                <button type="button" id="scen-restart-btn" class="tv-btn-secondary">${escapeHtml(t('scen.again'))}</button>
              </div>
            </div>

            <div class="space-y-3">
              <h3 class="text-sm font-semibold uppercase tracking-wider text-muted">${escapeHtml(t('scen.yourChoices'))}</h3>
              ${curRun.choices
                .map(
                  (c, idx) => `
                <div class="tv-card space-y-1.5">
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="text-muted">${escapeHtml(t('scen.decision', { n: String(idx + 1) }))}</span>
                    <span class="font-semibold ${c.rating === 'best' ? 'text-ok' : c.rating === 'unsafe' ? 'text-bad' : 'text-warn'}">${escapeHtml(t(`scen.rating.${c.rating}`))}</span>
                  </div>
                  <div class="text-sm font-medium text-fg">${escapeHtml(c.choiceText)}</div>
                  <p class="text-sm text-muted">${escapeHtml(c.feedback)}</p>
                </div>
              `
                )
                .join('')}
            </div>
          `;
          bodyEl.querySelector('#scen-restart-btn')?.addEventListener('click', () => {
            startScenarioRun(userId, scen.id);
            draw();
          });
          return;
        }

        const model = node?.modelId ? getModelById(node.modelId) : null;
        bodyEl.innerHTML = `
          <div class="tv-card space-y-4">
            <div class="text-xs font-semibold uppercase tracking-wider text-accent">${escapeHtml(t('scen.decision', { n: String(curRun.choices.length + 1) }))}</div>
            <p class="text-lg font-medium text-fg">${escapeHtml(node?.situation || '')}</p>
            ${model ? `<div class="pt-2">${renderModelViewerMarkup(model, { compact: true })}</div>` : ''}
            <div class="space-y-2 pt-2">
              <div class="text-xs font-semibold uppercase tracking-wider text-muted">${escapeHtml(t('scen.choose'))}</div>
              ${(node?.choices ?? [])
                .map(
                  (c) => `
                <button type="button" data-scen-choice="${escapeHtml(c.id)}"
                  class="w-full rounded-xl border border-line bg-bg/70 p-4 text-left text-sm font-medium text-fg transition hover:border-accent hover:bg-raised">
                  ${escapeHtml(c.text)}
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        `;

        if (model) {
          modelCleanup = mountModelViewer(bodyEl, model);
        }

        bodyEl.querySelectorAll('[data-scen-choice]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const cid = btn.getAttribute('data-scen-choice');
            submitScenarioChoice(userId, scen.id, node.id, cid);
            draw();
          });
        });
      };

      draw();
      return () => modelCleanup();
    },
  };
}
