import { t } from '../i18n.js';
import { getModelById } from '../store.js';
import { escapeHtml } from '../utils/dom.js';
import { mountModelViewer, renderModelViewerMarkup } from './ModelViewer.js';

export function renderQuestionView(q, currentAnswer) {
  if (!q) return '';

  if (q.type === 'single' || q.type === 'multiple') {
    const isMulti = q.type === 'multiple';
    const selectedSet = new Set(isMulti ? (Array.isArray(currentAnswer) ? currentAnswer : []) : currentAnswer ? [currentAnswer] : []);
    return `
      <div class="space-y-4" data-q-id="${escapeHtml(q.id)}" data-q-type="${q.type}">
        <h2 class="text-lg font-bold">${escapeHtml(q.prompt)}</h2>
        <p class="text-xs text-muted">${escapeHtml(t(isMulti ? 'attempt.chooseMany' : 'attempt.choose'))}</p>
        <div class="space-y-2.5">
          ${(q.options ?? [])
            .map(
              (opt) => `
            <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-bg/70 p-3.5 transition hover:border-line-strong">
              <input type="${isMulti ? 'checkbox' : 'radio'}" name="q-${escapeHtml(q.id)}" value="${escapeHtml(opt.id)}"
                ${selectedSet.has(opt.id) ? 'checked' : ''} class="mt-0.5 accent-[var(--color-accent)]" />
              <span class="text-sm text-fg">${escapeHtml(opt.text)}</span>
            </label>
          `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  if (q.type === 'ordering') {
    const allItems = q.shuffledItems ?? q.items ?? [];
    const orderIds = Array.isArray(currentAnswer) && currentAnswer.length === allItems.length
      ? currentAnswer
      : allItems.map((it) => it.id);
    const orderedItems = orderIds.map((id) => allItems.find((it) => it.id === id)).filter(Boolean);

    return `
      <div class="space-y-4" data-q-id="${escapeHtml(q.id)}" data-q-type="ordering">
        <h2 class="text-lg font-bold">${escapeHtml(q.prompt)}</h2>
        <p class="text-xs text-muted">${escapeHtml(t('attempt.order'))}</p>
        <ol class="space-y-2" data-order-list>
          ${orderedItems
            .map(
              (it, idx) => `
            <li data-order-item="${escapeHtml(it.id)}" class="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg/70 p-3">
              <span class="text-sm text-fg"><span class="mr-2 font-mono text-xs text-accent">${idx + 1}.</span>${escapeHtml(it.text)}</span>
              <span class="flex items-center gap-1 shrink-0">
                <button type="button" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''} class="rounded-lg border border-line px-2 py-1 text-xs hover:border-accent disabled:opacity-30" aria-label="${escapeHtml(t('attempt.up', { item: it.text }))}">↑</button>
                <button type="button" data-move-down="${idx}" ${idx === orderedItems.length - 1 ? 'disabled' : ''} class="rounded-lg border border-line px-2 py-1 text-xs hover:border-accent disabled:opacity-30" aria-label="${escapeHtml(t('attempt.down', { item: it.text }))}">↓</button>
              </span>
            </li>
          `
            )
            .join('')}
        </ol>
      </div>
    `;
  }

  if (q.type === 'numeric') {
    return `
      <div class="space-y-4" data-q-id="${escapeHtml(q.id)}" data-q-type="numeric">
        <h2 class="text-lg font-bold">${escapeHtml(q.prompt)}</h2>
        <div class="flex items-center gap-3 max-w-xs">
          <label class="sr-only" for="num-${escapeHtml(q.id)}">${escapeHtml(t('attempt.number'))}</label>
          <input id="num-${escapeHtml(q.id)}" type="number" step="any" data-num-input
            value="${currentAnswer !== undefined && currentAnswer !== null ? escapeHtml(currentAnswer) : ''}"
            placeholder="${escapeHtml(t('attempt.number'))}" class="tv-input" />
          ${q.unit ? `<span class="text-sm font-medium text-muted shrink-0">${escapeHtml(q.unit)}</span>` : ''}
        </div>
      </div>
    `;
  }

  if (q.type === 'hotspot') {
    const hasMark = currentAnswer && typeof currentAnswer === 'object';
    return `
      <div class="space-y-4" data-q-id="${escapeHtml(q.id)}" data-q-type="hotspot">
        <h2 class="text-lg font-bold">${escapeHtml(q.prompt)}</h2>
        <p class="text-xs text-muted">${escapeHtml(t('attempt.hotspot'))}</p>
        <div class="relative inline-block max-w-full cursor-crosshair overflow-hidden rounded-2xl border border-line bg-bg" data-hotspot-box>
          <img src="${escapeHtml(q.image)}" alt="${escapeHtml(q.alt || '')}" class="block max-h-[26rem] w-auto select-none" draggable="false" />
          <div data-hotspot-marker class="${hasMark ? '' : 'hidden'} pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-accent/35 shadow-[0_0_16px_rgba(245,165,36,0.9)]"
            style="${hasMark ? `left:${(currentAnswer.x * 100).toFixed(2)}%;top:${(currentAnswer.y * 100).toFixed(2)}%` : ''}"></div>
        </div>
        <p class="text-xs text-ok" data-hotspot-status>${hasMark ? escapeHtml(t('attempt.hotspotMarked')) : ''}</p>
      </div>
    `;
  }

  if (q.type === 'label3d') {
    const model = getModelById(q.modelId);
    return `
      <div class="space-y-4" data-q-id="${escapeHtml(q.id)}" data-q-type="label3d">
        <h2 class="text-lg font-bold">${escapeHtml(q.prompt)}</h2>
        <p class="text-xs text-muted">${escapeHtml(t('attempt.label'))}</p>
        ${model ? renderModelViewerMarkup(model, { compact: true }) : ''}
        <div class="grid gap-2 sm:grid-cols-2">
          ${(q.choices ?? [])
            .map(
              (ch) => `
            <label class="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-bg/70 p-3 transition hover:border-line-strong">
              <input type="radio" name="q-${escapeHtml(q.id)}" value="${escapeHtml(ch.node)}"
                ${currentAnswer === ch.node ? 'checked' : ''} class="accent-[var(--color-accent)]" />
              <span class="text-sm text-fg">${escapeHtml(ch.label)}</span>
            </label>
          `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  return `<p class="text-sm text-bad">Unsupported question type: ${escapeHtml(q.type)}</p>`;
}

export function bindQuestionView(rootEl, q, initialAnswer, onChange) {
  const wrap = rootEl.querySelector(`[data-q-id="${q.id}"]`);
  if (!wrap) return () => {};
  let cleanup = () => {};

  if (q.type === 'single') {
    wrap.querySelectorAll('input[type="radio"]').forEach((inp) => {
      inp.addEventListener('change', () => onChange(inp.value));
    });
  } else if (q.type === 'multiple') {
    wrap.querySelectorAll('input[type="checkbox"]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const vals = [...wrap.querySelectorAll('input[type="checkbox"]:checked')].map((el) => el.value);
        onChange(vals);
      });
    });
  } else if (q.type === 'ordering') {
    const allItems = q.shuffledItems ?? q.items ?? [];
    let order = Array.isArray(initialAnswer) && initialAnswer.length === allItems.length
      ? [...initialAnswer]
      : allItems.map((it) => it.id);

    const rerenderOrder = () => {
      const list = wrap.querySelector('[data-order-list]');
      if (!list) return;
      const items = order.map((id) => allItems.find((it) => it.id === id)).filter(Boolean);
      list.innerHTML = items
        .map(
          (it, idx) => `
        <li data-order-item="${escapeHtml(it.id)}" class="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg/70 p-3">
          <span class="text-sm text-fg"><span class="mr-2 font-mono text-xs text-accent">${idx + 1}.</span>${escapeHtml(it.text)}</span>
          <span class="flex items-center gap-1 shrink-0">
            <button type="button" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''} class="rounded-lg border border-line px-2 py-1 text-xs hover:border-accent disabled:opacity-30">↑</button>
            <button type="button" data-move-down="${idx}" ${idx === items.length - 1 ? 'disabled' : ''} class="rounded-lg border border-line px-2 py-1 text-xs hover:border-accent disabled:opacity-30">↓</button>
          </span>
        </li>
      `
        )
        .join('');
    };

    wrap.addEventListener('click', (e) => {
      const up = e.target.closest('[data-move-up]');
      const dn = e.target.closest('[data-move-down]');
      if (up) {
        const i = Number(up.getAttribute('data-move-up'));
        if (i > 0) {
          [order[i - 1], order[i]] = [order[i], order[i - 1]];
          onChange([...order]);
          rerenderOrder();
        }
      } else if (dn) {
        const i = Number(dn.getAttribute('data-move-down'));
        if (i < order.length - 1) {
          [order[i + 1], order[i]] = [order[i], order[i + 1]];
          onChange([...order]);
          rerenderOrder();
        }
      }
    });
  } else if (q.type === 'numeric') {
    const inp = wrap.querySelector('[data-num-input]');
    inp?.addEventListener('input', () => onChange(inp.value));
  } else if (q.type === 'hotspot') {
    const box = wrap.querySelector('[data-hotspot-box]');
    const marker = wrap.querySelector('[data-hotspot-marker]');
    const status = wrap.querySelector('[data-hotspot-status]');
    box?.addEventListener('click', (e) => {
      const rect = box.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      if (marker) {
        marker.style.left = `${(x * 100).toFixed(2)}%`;
        marker.style.top = `${(y * 100).toFixed(2)}%`;
        marker.classList.remove('hidden');
      }
      if (status) status.textContent = t('attempt.hotspotMarked');
      onChange({ x, y });
    });
  } else if (q.type === 'label3d') {
    const model = getModelById(q.modelId);
    if (model) {
      cleanup = mountModelViewer(wrap, model, {
        onSelectPart: (nodeName) => {
          if (!nodeName) return;
          const radio = wrap.querySelector(`input[type="radio"][value="${CSS.escape(nodeName)}"]`);
          if (radio) {
            radio.checked = true;
            onChange(nodeName);
          }
        },
      });
    }
    wrap.querySelectorAll('input[type="radio"]').forEach((inp) => {
      inp.addEventListener('change', () => onChange(inp.value));
    });
  }

  return cleanup;
}
