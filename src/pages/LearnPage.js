import { renderDraftNotice } from '../components/DraftNotice.js';
import { renderPageHeader } from '../components/PageHeader.js';
import { renderPhotoStrip } from '../components/PhotoStrip.js';
import { bindStepView, renderStepView } from '../components/StepView.js';
import { t } from '../i18n.js';
import { navigate } from '../router.js';
import {
  completeLesson,
  getCurrentUser,
  getLessonWithModule,
  getNextLessonInPath,
  getState,
  isLessonLockedForUser,
  photosFor,
  recordLessonStep,
  reportStepError,
} from '../store.js';
import { escapeHtml } from '../utils/dom.js';

export function renderLearnPage(ctx) {
  const user = getCurrentUser();
  const lessonId = ctx.params.lessonId;
  const found = getLessonWithModule(lessonId);

  if (!found) {
    return {
      title: 'Lesson not found',
      html: renderPageHeader({ backHref: '/paths', backLabel: `← ${t('paths.title')}`, title: 'Lesson not found' }),
    };
  }

  const { module: mod, lesson, index: lessonIndex } = found;
  if (user && isLessonLockedForUser(user.id, lessonId)) {
    return {
      title: lesson.title,
      html: `
        ${renderPageHeader({ backHref: '/paths', backLabel: `← ${t('paths.title')}`, kicker: mod.title, title: lesson.title })}
        <div class="tv-card text-sm text-muted">${escapeHtml(t('learn.locked'))}</div>
      `,
    };
  }

  const steps = lesson.content?.steps ?? [];
  const state = getState();
  const savedProg = user ? state.lessonProgress[user.id]?.[lessonId] : null;
  let currentStep = Math.max(0, Math.min(steps.length - 1, savedProg?.resumeAt ?? 0));
  const { path, nextLesson } = getNextLessonInPath(lessonId);
  const modelStep = steps.find((s) => s.type === 'model3d');
  const photos = photosFor({ moduleId: mod.id, modelId: modelStep?.modelId }, 4);

  return {
    title: lesson.title,
    html: `
      ${renderPageHeader({
        backHref: path ? `/paths/${encodeURIComponent(path.id)}` : '/paths',
        backLabel: path ? `← ${path.title}` : `← ${t('paths.title')}`,
        kicker: `${mod.title} · ${t('learn.lessonOf', { n: String(lessonIndex + 1), total: String(mod.lessons.length) })}`,
        title: lesson.title,
        subtitle: lesson.objective,
        actionsHtml: `
          <button type="button" id="learn-listen-btn" class="tv-btn-secondary text-xs" title="${escapeHtml(t('learn.listenHint'))}">
            🔊 ${escapeHtml(t('learn.listen'))}
          </button>
          <a href="/studio?lesson=${encodeURIComponent(lessonId)}" class="tv-btn-secondary text-xs">✎ Edit lesson</a>
        `,
      })}
      ${renderDraftNotice({ kind: 'learn', draft: lesson.content?.draft !== false })}

      <div id="learn-shell" class="space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-1.5 flex-wrap" id="learn-step-dots" aria-label="${escapeHtml(t('learn.steps'))}"></div>
          <span id="learn-step-counter" class="text-xs font-medium text-muted"></span>
        </div>

        <article id="learn-step-card" class="tv-card min-h-[16rem]"></article>

        <div id="learn-nav-bar" class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" id="learn-prev-btn" class="tv-btn-secondary">← ${escapeHtml(t('learn.previous'))}</button>
          <div class="flex items-center gap-3">
            <button type="button" id="learn-report-open" class="text-xs text-muted hover:text-accent underline">${escapeHtml(t('report.open'))}</button>
            <button type="button" id="learn-next-btn" class="tv-btn-primary">${escapeHtml(t('learn.next'))} →</button>
          </div>
        </div>

        <div id="learn-done-panel" class="hidden tv-card border-ok/35 bg-gradient-to-br from-emerald-400/10 to-surface space-y-4">
          <h2 class="text-xl font-bold text-ok">${escapeHtml(t('learn.done.title'))}</h2>
          <p class="text-sm text-muted">${escapeHtml(t('learn.done.body'))}</p>
          <div class="flex flex-wrap gap-3">
            ${nextLesson ? `<a href="/learn/${encodeURIComponent(nextLesson.id)}" class="tv-btn-primary">${escapeHtml(t('learn.done.next'))}: ${escapeHtml(nextLesson.title)} →</a>` : ''}
            <a href="${path ? `/paths/${encodeURIComponent(path.id)}` : '/paths'}" class="tv-btn-secondary">${escapeHtml(t('learn.done.backToPath'))}</a>
            <button type="button" id="learn-again-btn" class="tv-btn-secondary">${escapeHtml(t('learn.done.again'))}</button>
          </div>
        </div>
      </div>

      ${
        lesson.content?.sources?.length
          ? `<p class="mt-6 text-xs text-muted"><strong>${escapeHtml(t('learn.sources'))}:</strong> ${escapeHtml(lesson.content.sources.join(' · '))}</p>`
          : ''
      }
      ${renderPhotoStrip(photos)}

      <div id="learn-report-modal" class="hidden tv-modal-backdrop" role="dialog" aria-modal="true">
        <div class="tv-modal space-y-4">
          <h3 class="text-lg font-bold">${escapeHtml(t('report.open'))}</h3>
          <p class="text-xs text-muted">${escapeHtml(t('report.privacy'))}</p>
          <form id="learn-report-form" class="space-y-3">
            <label class="block text-sm font-medium" for="report-msg">${escapeHtml(t('report.label'))}</label>
            <textarea id="report-msg" rows="4" required class="tv-textarea"></textarea>
            <div class="flex justify-end gap-2">
              <button type="button" id="learn-report-cancel" class="tv-btn-secondary">${escapeHtml(t('common.cancel'))}</button>
              <button type="submit" class="tv-btn-primary">${escapeHtml(t('report.send'))}</button>
            </div>
          </form>
        </div>
      </div>
    `,
    mount: (rootEl) => {
      let stepCleanup = () => {};
      const dotsEl = rootEl.querySelector('#learn-step-dots');
      const counterEl = rootEl.querySelector('#learn-step-counter');
      const cardEl = rootEl.querySelector('#learn-step-card');
      const prevBtn = rootEl.querySelector('#learn-prev-btn');
      const nextBtn = rootEl.querySelector('#learn-next-btn');
      const donePanel = rootEl.querySelector('#learn-done-panel');
      const navBar = rootEl.querySelector('#learn-nav-bar');
      const listenBtn = rootEl.querySelector('#learn-listen-btn');

      const stopSpeech = () => {
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        if (listenBtn) listenBtn.textContent = `🔊 ${t('learn.listen')}`;
      };

      const renderCurrentStep = () => {
        stopSpeech();
        stepCleanup();
        const step = steps[currentStep];
        if (!step) return;
        if (user) recordLessonStep(user.id, lessonId, currentStep, steps.length);

        dotsEl.innerHTML = steps
          .map(
            (s, i) => `
          <button type="button" data-step-jump="${i}" class="h-2.5 rounded-full transition-all ${
              i === currentStep ? 'w-8 bg-accent' : i < currentStep ? 'w-4 bg-ok/70' : 'w-4 bg-line'
            }" aria-label="Step ${i + 1}"></button>
        `
          )
          .join('');

        counterEl.textContent = t('learn.stepOf', { n: String(currentStep + 1), total: String(steps.length) });
        cardEl.innerHTML = renderStepView(step);
        stepCleanup = bindStepView(cardEl, step);

        prevBtn.disabled = currentStep === 0;
        nextBtn.textContent = currentStep === steps.length - 1 ? t('learn.finish') : `${t('learn.next')} →`;
        donePanel.classList.add('hidden');
        navBar.classList.remove('hidden');
      };

      dotsEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-step-jump]');
        if (!b) return;
        currentStep = Number(b.getAttribute('data-step-jump'));
        renderCurrentStep();
      });

      prevBtn.addEventListener('click', () => {
        if (currentStep > 0) {
          currentStep--;
          renderCurrentStep();
        }
      });

      nextBtn.addEventListener('click', () => {
        if (currentStep < steps.length - 1) {
          currentStep++;
          renderCurrentStep();
        } else {
          stopSpeech();
          if (user) completeLesson(user.id, lessonId);
          donePanel.classList.remove('hidden');
          navBar.classList.add('hidden');
        }
      });

      rootEl.querySelector('#learn-again-btn')?.addEventListener('click', () => {
        currentStep = 0;
        renderCurrentStep();
      });

      listenBtn?.addEventListener('click', () => {
        if (!('speechSynthesis' in window)) return;
        if (window.speechSynthesis.speaking) {
          stopSpeech();
          return;
        }
        const text = cardEl.innerText.trim();
        if (!text) return;
        const utt = new SpeechSynthesisUtterance(text);
        utt.onend = () => stopSpeech();
        listenBtn.textContent = `⏹ ${t('learn.stopListening')}`;
        window.speechSynthesis.speak(utt);
      });

      // Report modal
      const modal = rootEl.querySelector('#learn-report-modal');
      rootEl.querySelector('#learn-report-open')?.addEventListener('click', () => modal.classList.remove('hidden'));
      rootEl.querySelector('#learn-report-cancel')?.addEventListener('click', () => modal.classList.add('hidden'));
      rootEl.querySelector('#learn-report-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const msg = rootEl.querySelector('#report-msg').value;
        reportStepError(lessonId, steps[currentStep]?.id ?? 'step', msg);
        modal.classList.add('hidden');
        rootEl.querySelector('#report-msg').value = '';
        window.alert(t('report.thanks'));
      });

      renderCurrentStep();
      return () => {
        stopSpeech();
        stepCleanup();
      };
    },
  };
}
