import { escapeHtml } from '../utils/dom.js';

export function renderPageHeader({ backHref = null, backLabel = null, kicker = null, title, subtitle = null, actionsHtml = '' }) {
  return `
    <div class="mb-6 flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div class="min-w-0">
        ${
          backHref && backLabel
            ? `<a href="${escapeHtml(backHref)}" class="mb-2 inline-flex items-center gap-1 text-sm text-muted transition hover:text-accent">${escapeHtml(backLabel)}</a>`
            : ''
        }
        ${kicker ? `<div class="text-xs font-semibold uppercase tracking-[0.16em] text-accent">${escapeHtml(kicker)}</div>` : ''}
        <h1 class="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">${escapeHtml(title)}</h1>
        ${subtitle ? `<p class="mt-1.5 max-w-2xl text-sm text-muted">${escapeHtml(subtitle)}</p>` : ''}
      </div>
      ${actionsHtml ? `<div class="flex flex-wrap items-center gap-2 shrink-0">${actionsHtml}</div>` : ''}
    </div>
  `;
}
