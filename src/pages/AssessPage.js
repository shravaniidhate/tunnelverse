import { renderDraftNotice } from '../components/DraftNotice.js';
import { renderPageHeader } from '../components/PageHeader.js';
import { bindQuestionView, renderQuestionView } from '../components/QuestionView.js';
import { t } from '../i18n.js';
import { navigate } from '../router.js';
import {
  getAssessmentByPath,
  getAssessmentEligibility,
  getCurrentUser,
  getModuleById,
  getPathById,
  getState,
  gradeQuestion,
  saveAttemptAnswer,
  startAssessmentAttempt,
  submitAttempt,
} from '../store.js';
import { downloadFile, escapeHtml, formatDateTime, formatDuration } from '../utils/dom.js';

export function renderAssessPage(ctx) {
  const user = getCurrentUser();
  const pathId = ctx.params.pathId;
  const path = getPathById(pathId);
  const ass = getAssessmentByPath(pathId);

  if (!path || !ass) {
    return {
      title: 'Assessment not found',
      html: renderPageHeader({ backHref: '/paths', backLabel: `← ${t('paths.title')}`, title: 'Assessment not found' }),
    };
  }

  if (!user) {
    return {
      title: ass.title,
      html: `
        ${renderPageHeader({ backHref: `/paths/${encodeURIComponent(pathId)}`, backLabel: t('assess.back'), title: ass.title })}
        <div class="tv-card space-y-4">
          <p class="text-sm text-muted">Sign in to start or review your assessment.</p>
          <a href="/login?next=${encodeURIComponent(`/assess/${pathId}`)}" class="tv-btn-primary">${escapeHtml(t('menu.signIn'))}</a>
        </div>
      `,
    };
  }

  const elig = getAssessmentEligibility(user.id, pathId);
  const cert = getState().certificates.find((c) => c.userId === user.id && c.pathId === pathId);

  let reasonMsg = '';
  if (elig.reason === 'cooldown') {
    reasonMsg = t('assess.reason.cooldown', { time: formatDateTime(elig.waitUntil) });
  } else if (elig.reason === 'max_attempts') {
    reasonMsg = t('assess.reason.max_attempts');
  } else if (elig.reason === 'passed') {
    reasonMsg = t('assess.reason.passed');
  } else if (elig.reason === 'in_progress') {
    reasonMsg = t('assess.reason.in_progress');
  }

  return {
    title: ass.title,
    html: `
      ${renderPageHeader({
        backHref: `/paths/${encodeURIComponent(pathId)}`,
        backLabel: t('assess.back'),
        kicker: path.title,
        title: ass.title,
      })}
      ${renderDraftNotice({ kind: 'assess', draft: ass.draft !== false })}

      <div class="grid gap-6 lg:grid-cols-2">
        <section class="tv-card space-y-4">
          <h2 class="text-lg font-bold">${escapeHtml(t('assess.rules'))}</h2>
          <ul class="space-y-2 text-sm text-muted">
            <li>• ${escapeHtml(t('assess.rule.questions', { n: String(ass.drawRule?.count ?? 16) }))}</li>
            <li>• ${escapeHtml(t('assess.rule.time', { n: String(ass.timeLimitMinutes) }))}</li>
            <li>• ${escapeHtml(t('assess.rule.pass', { n: String(ass.passMark) }))}</li>
            <li>• ${escapeHtml(t('assess.rule.attempts', { n: String(ass.maxAttempts), cooldown: String(ass.cooldownMinutes) }))}</li>
          </ul>
          <p class="text-xs text-muted">${escapeHtml(t('assess.rule.demo'))}</p>

          <div class="pt-2">
            ${
              elig.inProgress
                ? `<a href="/attempt/${encodeURIComponent(elig.inProgress.id)}" class="tv-btn-primary">${escapeHtml(t('assess.continue'))} →</a>`
                : elig.canStart
                  ? `<button type="button" id="assess-start-btn" class="tv-btn-primary">${escapeHtml(t('assess.start'))} →</button>`
                  : `<p class="text-sm font-medium text-warn">${escapeHtml(reasonMsg)}</p>`
            }
            ${cert ? `<div class="mt-3"><a href="/verify/${encodeURIComponent(cert.verifyId)}" class="text-sm font-semibold text-ok hover:underline">View certificate (${escapeHtml(cert.verifyId)}) →</a></div>` : ''}
          </div>
        </section>

        <section class="tv-card space-y-4">
          <h2 class="text-lg font-bold">${escapeHtml(t('assess.history'))}</h2>
          ${
            elig.attempts.length === 0
              ? `<p class="text-sm text-muted">${escapeHtml(t('assess.none'))}</p>`
              : `<ul class="space-y-3">
                  ${elig.attempts
                    .map((a, idx) => {
                      const num = elig.attempts.length - idx;
                      const status = a.submittedAt
                        ? a.passed
                          ? t('assess.passed')
                          : t('assess.failed')
                        : new Date(a.deadlineAt).getTime() <= Date.now()
                          ? t('assess.expired')
                          : t('assess.inProgress');
                      return `
                        <li class="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg/70 p-3">
                          <div>
                            <div class="font-medium text-sm">${escapeHtml(t('assess.attempt', { n: String(num) }))} · ${escapeHtml(status)}</div>
                            <div class="text-xs text-muted">${escapeHtml(formatDateTime(a.startedAt))}${a.percent !== null ? ` · ${a.percent}%` : ''}</div>
                          </div>
                          <a href="/attempt/${encodeURIComponent(a.id)}" class="tv-btn-secondary text-xs py-1.5 px-3">${escapeHtml(t('assess.view'))}</a>
                        </li>
                      `;
                    })
                    .join('')}
                </ul>`
          }
        </section>
      </div>
    `,
    mount: (rootEl) => {
      rootEl.querySelector('#assess-start-btn')?.addEventListener('click', () => {
        const att = startAssessmentAttempt(user.id, pathId);
        navigate(`/attempt/${encodeURIComponent(att.id)}`);
      });
    },
  };
}

function renderAttemptResult(attempt, ass, path) {
  const state = getState();
  const cert = state.certificates.find((c) => c.attemptId === attempt.id) ?? state.certificates.find((c) => c.userId === attempt.userId && c.pathId === attempt.pathId);
  const passMark = ass?.passMark ?? 70;
  const topicEntries = Object.entries(attempt.topics ?? {});

  return `
    ${renderPageHeader({
      backHref: attempt.hiringCheckToken ? '/' : `/assess/${encodeURIComponent(attempt.pathId)}`,
      backLabel: attempt.hiringCheckToken ? '← Home' : `← ${ass?.title ?? 'Assessment'}`,
      kicker: path?.title ?? attempt.pathId,
      title: t('result.title'),
    })}

    <div class="tv-card mb-6 space-y-4 ${attempt.passed ? 'border-ok/40 bg-emerald-400/5' : 'border-warn/40 bg-amber-400/5'}">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span class="rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${attempt.passed ? 'bg-emerald-400/15 text-ok' : 'bg-amber-400/15 text-warn'}">
            ${escapeHtml(attempt.passed ? t('result.passed') : t('result.failed'))}
          </span>
          <div class="mt-2 text-2xl font-bold">${escapeHtml(t('result.score', { percent: String(attempt.percent ?? 0), pass: String(passMark) }))}</div>
        </div>
        ${
          cert && !attempt.hiringCheckToken
            ? `<div class="flex flex-wrap gap-2">
                <a href="/verify/${encodeURIComponent(cert.verifyId)}" class="tv-btn-primary">${escapeHtml(t('result.verify'))} →</a>
                <button type="button" onclick="window.print()" class="tv-btn-secondary">${escapeHtml(t('result.download'))}</button>
              </div>`
            : ''
        }
      </div>
      ${attempt.hiringCheckToken ? `<p class="text-sm text-fg">${escapeHtml(t('check.done', { organisation: 'the hiring organisation' }))}</p>` : ''}
      ${!attempt.passed ? `<p class="text-sm text-muted">${escapeHtml(t('result.weak'))}</p>` : ''}
    </div>

    ${
      topicEntries.length
        ? `
      <section class="tv-card mb-6 space-y-3">
        <h2 class="text-lg font-bold">${escapeHtml(t('result.topics'))}</h2>
        <div class="space-y-2.5">
          ${topicEntries
            .map(([topicId, obj]) => {
              const mod = getModuleById(topicId);
              const low = obj.percent < passMark;
              return `
                <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-bg/60 p-3 text-sm">
                  <div>
                    <div class="font-medium">${escapeHtml(mod?.title ?? topicId)}</div>
                    <div class="text-xs text-muted">${obj.earned} / ${obj.possible}</div>
                  </div>
                  <div class="flex items-center gap-3">
                    <span class="font-bold ${low ? 'text-warn' : 'text-ok'}">${obj.percent}%</span>
                    ${low && mod?.lessons?.[0] ? `<a href="/learn/${encodeURIComponent(mod.lessons[0].id)}" class="text-xs text-accent underline">Review lesson</a>` : ''}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    `
        : ''
    }

    ${
      (attempt.questions ?? []).length > 0 && !attempt.hiringCheckToken
        ? `
      <section class="space-y-3">
        <h2 class="text-lg font-bold">${escapeHtml(t('result.review'))}</h2>
        ${attempt.questions
          .map((q, idx) => {
            const graded = gradeQuestion(q, attempt.answers[q.id]);
            const badgeClass = graded.status === 'right' ? 'text-ok' : graded.status === 'partly' ? 'text-warn' : 'text-bad';
            return `
              <div class="tv-card space-y-2">
                <div class="flex items-center justify-between text-xs">
                  <span class="text-muted">Q${idx + 1}</span>
                  <span class="font-semibold ${badgeClass}">${escapeHtml(t(`result.${graded.status}`))}</span>
                </div>
                <div class="font-medium text-sm">${escapeHtml(q.prompt)}</div>
                <p class="text-xs text-muted">${escapeHtml(q.explanation || '')}</p>
              </div>
            `;
          })
          .join('')}
      </section>
    `
        : ''
    }
  `;
}

export function renderAttemptPage(ctx) {
  const attempt = getState().attempts.find((a) => a.id === ctx.params.attemptId);
  if (!attempt) {
    return {
      title: 'Attempt not found',
      html: renderPageHeader({ backHref: '/paths', backLabel: `← ${t('paths.title')}`, title: 'Attempt not found' }),
    };
  }
  const ass = getAssessmentByPath(attempt.pathId);
  const path = getPathById(attempt.pathId);

  if (attempt.submittedAt) {
    return {
      title: t('result.title'),
      html: renderAttemptResult(attempt, ass, path),
    };
  }

  const questions = attempt.questions ?? [];
  let currentIdx = 0;

  return {
    title: ass?.title ?? 'Assessment',
    html: `
      ${renderPageHeader({
        kicker: path?.title ?? attempt.pathId,
        title: ass?.title ?? 'Final assessment',
        actionsHtml: `<span id="att-timer" class="rounded-full border border-line bg-surface px-4 py-1.5 font-mono text-sm font-semibold text-accent"></span>`,
      })}

      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div id="att-pills" class="flex flex-wrap gap-1.5"></div>
          <span id="att-counter" class="text-xs text-muted"></span>
        </div>

        <div id="att-q-card" class="tv-card min-h-[16rem]"></div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" id="att-prev" class="tv-btn-secondary">← ${escapeHtml(t('attempt.previous'))}</button>
          <div class="flex items-center gap-3">
            <button type="button" id="att-next" class="tv-btn-secondary">${escapeHtml(t('attempt.next'))} →</button>
            <button type="button" id="att-submit" class="tv-btn-primary">${escapeHtml(t('attempt.submit'))}</button>
          </div>
        </div>
      </div>
    `,
    mount: (rootEl) => {
      let qCleanup = () => {};
      const timerEl = rootEl.querySelector('#att-timer');
      const pillsEl = rootEl.querySelector('#att-pills');
      const counterEl = rootEl.querySelector('#att-counter');
      const cardEl = rootEl.querySelector('#att-q-card');
      const prevBtn = rootEl.querySelector('#att-prev');
      const nextBtn = rootEl.querySelector('#att-next');
      const submitBtn = rootEl.querySelector('#att-submit');

      const tickTimer = () => {
        const leftSec = Math.max(0, Math.floor((new Date(attempt.deadlineAt).getTime() - Date.now()) / 1000));
        if (timerEl) timerEl.textContent = t('attempt.timeLeft', { time: formatDuration(leftSec) });
        if (leftSec <= 0) {
          submitAttempt(attempt.id);
          navigate(`/attempt/${encodeURIComponent(attempt.id)}`, { replace: true });
        }
      };
      tickTimer();
      const iv = setInterval(tickTimer, 1000);

      const drawQ = () => {
        qCleanup();
        const q = questions[currentIdx];
        if (!q) return;

        pillsEl.innerHTML = questions
          .map((item, i) => {
            const answered = attempt.answers[item.id] !== undefined && attempt.answers[item.id] !== '' && !(Array.isArray(attempt.answers[item.id]) && attempt.answers[item.id].length === 0);
            return `
              <button type="button" data-q-jump="${i}"
                class="h-8 w-8 rounded-lg border text-xs font-semibold transition ${
                  i === currentIdx
                    ? 'border-accent bg-accent text-bg'
                    : answered
                      ? 'border-ok/40 bg-emerald-400/10 text-ok'
                      : 'border-line bg-surface text-muted hover:border-line-strong'
                }">
                ${i + 1}
              </button>
            `;
          })
          .join('');

        counterEl.textContent = t('attempt.questionOf', { n: String(currentIdx + 1), total: String(questions.length) });
        cardEl.innerHTML = renderQuestionView(q, attempt.answers[q.id]);
        qCleanup = bindQuestionView(cardEl, q, attempt.answers[q.id], (val) => {
          saveAttemptAnswer(attempt.id, q.id, val);
        });
        prevBtn.disabled = currentIdx === 0;
        nextBtn.disabled = currentIdx === questions.length - 1;
      };

      pillsEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-q-jump]');
        if (!b) return;
        currentIdx = Number(b.getAttribute('data-q-jump'));
        drawQ();
      });

      prevBtn.addEventListener('click', () => {
        if (currentIdx > 0) {
          currentIdx--;
          drawQ();
        }
      });

      nextBtn.addEventListener('click', () => {
        if (currentIdx < questions.length - 1) {
          currentIdx++;
          drawQ();
        }
      });

      submitBtn.addEventListener('click', () => {
        const unanswered = questions.filter((q) => attempt.answers[q.id] === undefined || attempt.answers[q.id] === '').length;
        const msg = unanswered > 0 ? `${t('attempt.unanswered', { n: String(unanswered) })}\n\n${t('attempt.confirm')}` : t('attempt.confirm');
        if (!window.confirm(msg)) return;
        submitAttempt(attempt.id);
        navigate(`/attempt/${encodeURIComponent(attempt.id)}`, { replace: true });
      });

      drawQ();
      return () => {
        clearInterval(iv);
        qCleanup();
      };
    },
  };
}

export function renderHiringCheckLandingPage(ctx) {
  const token = ctx.params.token;
  const hc = getState().hiringChecks.find((h) => h.token === token);
  if (!hc) {
    return {
      title: 'Invalid link',
      html: `<div class="mx-auto max-w-md py-12 text-center text-bad">${escapeHtml(t('check.notFound'))}</div>`,
    };
  }
  if (hc.status === 'completed') {
    return {
      title: 'Already completed',
      html: `<div class="mx-auto max-w-md py-12 text-center space-y-3"><p class="text-ok font-semibold">${escapeHtml(t('check.used'))}</p><p class="text-sm text-muted">${escapeHtml(t('check.done', { organisation: hc.organisationName }))}</p></div>`,
    };
  }
  const ass = getAssessmentByPath(hc.pathId);
  return {
    title: t('check.title', { organisation: hc.organisationName }),
    html: `
      <div class="mx-auto max-w-lg space-y-6">
        ${renderPageHeader({
          title: t('check.title', { organisation: hc.organisationName }),
          subtitle: t('check.hello', { name: hc.candidateName, organisation: hc.organisationName }),
        })}
        <form id="check-start-form" class="tv-card space-y-4">
          <p class="text-sm text-muted">${escapeHtml(t('check.about', { n: String(ass?.drawRule?.count ?? 16), minutes: String(ass?.timeLimitMinutes ?? 30) }))}</p>
          <label class="flex items-start gap-3 text-sm text-muted">
            <input type="checkbox" required class="mt-1 accent-[var(--color-accent)]" />
            <span>${escapeHtml(t('check.consent', { organisation: hc.organisationName }))}</span>
          </label>
          <button type="submit" class="tv-btn-primary">${escapeHtml(t('check.start'))} →</button>
        </form>
      </div>
    `,
    mount: (rootEl) => {
      rootEl.querySelector('#check-start-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        hc.status = 'in_progress';
        const att = startAssessmentAttempt(null, hc.pathId, { hiringCheckToken: hc.token });
        navigate(`/attempt/${encodeURIComponent(att.id)}`);
      });
    },
  };
}
