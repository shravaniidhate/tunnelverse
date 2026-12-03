import { t } from '../i18n.js';
import { getDataSaver, getModelById } from '../store.js';
import { escapeHtml, renderRichText } from '../utils/dom.js';
import { mountModelViewer, renderModelViewerMarkup } from './ModelViewer.js';

export function renderStepView(step) {
  if (!step) return '';

  if (step.type === 'text') {
    return `
      <div class="space-y-4">
        ${step.title ? `<h2 class="text-xl font-bold tracking-tight">${escapeHtml(step.title)}</h2>` : ''}
        <div class="space-y-4">${renderRichText(step.body)}</div>
      </div>
    `;
  }

  if (step.type === 'image') {
    return `
      <figure class="space-y-3">
        <div class="overflow-hidden rounded-2xl border border-line bg-bg">
          <img src="${escapeHtml(step.src)}" alt="${escapeHtml(step.alt || '')}" class="mx-auto max-h-[28rem] w-auto object-contain" />
        </div>
        ${step.caption ? `<figcaption class="text-sm text-muted">${escapeHtml(step.caption)}</figcaption>` : ''}
        ${step.credit ? `<p class="text-xs text-muted">${escapeHtml(step.credit)}</p>` : ''}
      </figure>
    `;
  }

  if (step.type === 'video') {
    const saver = getDataSaver();
    return `
      <div class="space-y-4" data-video-step>
        <h2 class="text-xl font-bold tracking-tight">${escapeHtml(step.title)}</h2>
        ${
          saver
            ? `<p class="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">${escapeHtml(t('learn.video.saver'))}</p>`
            : ''
        }
        <div class="overflow-hidden rounded-2xl border border-line bg-bg">
          <video controls preload="${saver ? 'none' : 'metadata'}" poster="${escapeHtml(step.poster || '')}" class="aspect-video w-full">
            <source src="${escapeHtml(step.src)}" type="video/webm" />
            ${step.captions ? `<track kind="captions" src="${escapeHtml(step.captions)}" srclang="en" label="English" default />` : ''}
          </video>
        </div>
        <details class="rounded-2xl border border-line bg-bg/60 p-4" open>
          <summary class="cursor-pointer text-sm font-semibold text-fg">${escapeHtml(t('learn.video.transcript'))}</summary>
          <div class="mt-3 space-y-3 text-sm text-muted whitespace-pre-line">${escapeHtml(step.transcript)}</div>
        </details>
      </div>
    `;
  }

  if (step.type === 'model3d') {
    const model = getModelById(step.modelId);
    if (!model) {
      return `<p class="text-sm text-bad">3D model "${escapeHtml(step.modelId)}" not found.</p>`;
    }
    return `
      <div class="space-y-4">
        ${step.caption ? `<p class="text-base font-medium text-fg">${escapeHtml(step.caption)}</p>` : ''}
        ${renderModelViewerMarkup(model)}
        ${
          step.description
            ? `<div class="rounded-2xl border border-line bg-bg/60 p-4 text-sm text-muted">
                <strong class="text-fg">${escapeHtml(t('learn.model.description'))}:</strong> ${escapeHtml(step.description)}
              </div>`
            : ''
        }
      </div>
    `;
  }

  if (step.type === 'check') {
    const inputType = step.multiple ? 'checkbox' : 'radio';
    return `
      <div class="space-y-4" data-check-step data-multiple="${step.multiple ? 'true' : 'false'}">
        <div class="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Quick check</div>
        <h2 class="text-lg font-bold">${escapeHtml(step.question)}</h2>
        <p class="text-xs text-muted">${escapeHtml(t(step.multiple ? 'learn.check.many' : 'learn.check.one'))}</p>
        <div class="space-y-2.5" data-check-options>
          ${(step.options ?? [])
            .map(
              (opt) => `
            <label data-check-opt="${escapeHtml(opt.id)}" class="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-bg/70 p-3.5 transition hover:border-line-strong">
              <input type="${inputType}" name="check-${escapeHtml(step.id)}" value="${escapeHtml(opt.id)}" class="mt-0.5 accent-[var(--color-accent)]" />
              <span class="text-sm text-fg">${escapeHtml(opt.text)}</span>
            </label>
          `
            )
            .join('')}
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <button type="button" data-check-submit class="tv-btn-primary">${escapeHtml(t('learn.check.submit'))}</button>
          <span class="text-xs text-muted">${escapeHtml(t('learn.check.note'))}</span>
        </div>
        <div data-check-feedback class="hidden rounded-xl border p-4 text-sm"></div>
      </div>
    `;
  }

  return `<p class="text-sm text-muted">Unsupported step type: ${escapeHtml(step.type)}</p>`;
}

export function bindStepView(rootEl, step) {
  let cleanup = () => {};
  if (step?.type === 'model3d') {
    const model = getModelById(step.modelId);
    if (model) cleanup = mountModelViewer(rootEl, model);
  }

  if (step?.type === 'check') {
    const wrap = rootEl.querySelector('[data-check-step]');
    const btn = wrap?.querySelector('[data-check-submit]');
    const fb = wrap?.querySelector('[data-check-feedback]');
    if (wrap && btn && fb) {
      btn.addEventListener('click', () => {
        const selected = [...wrap.querySelectorAll('input:checked')].map((el) => el.value);
        if (selected.length === 0) return;
        const rightSet = new Set(step.correct ?? []);
        const exact = selected.length === rightSet.size && selected.every((v) => rightSet.has(v));

        wrap.querySelectorAll('[data-check-opt]').forEach((lbl) => {
          const id = lbl.getAttribute('data-check-opt');
          lbl.classList.remove('border-emerald-400/60', 'bg-emerald-400/10', 'border-red-400/60', 'bg-red-400/10');
          if (rightSet.has(id)) {
            lbl.classList.add('border-emerald-400/60', 'bg-emerald-400/10');
          } else if (selected.includes(id)) {
            lbl.classList.add('border-red-400/60', 'bg-red-400/10');
          }
        });

        fb.classList.remove('hidden', 'border-emerald-400/30', 'bg-emerald-400/10', 'text-emerald-200', 'border-amber-400/30', 'bg-amber-400/10', 'text-amber-200');
        if (exact) {
          fb.classList.add('border-emerald-400/30', 'bg-emerald-400/10', 'text-emerald-200');
          fb.innerHTML = `<strong class="font-semibold">${escapeHtml(t('learn.check.right'))}</strong> ${escapeHtml(step.explanation)}`;
        } else {
          fb.classList.add('border-amber-400/30', 'bg-amber-400/10', 'text-amber-200');
          fb.innerHTML = `<strong class="font-semibold">${escapeHtml(t('learn.check.wrong'))}</strong> ${escapeHtml(step.explanation)}`;
        }
      });
    }
  }

  return cleanup;
}
