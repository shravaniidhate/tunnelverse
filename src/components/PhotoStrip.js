import { t } from '../i18n.js';
import { photoUrl } from '../store.js';
import { escapeHtml } from '../utils/dom.js';

export function renderPhotoStrip(photos, title = t('photos.onSite')) {
  if (!photos || photos.length === 0) return '';
  return `
    <section class="mt-8 border-t border-line pt-6">
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-sm font-semibold uppercase tracking-[0.14em] text-muted">${escapeHtml(title)}</h2>
        <a href="/library/photos" class="text-xs font-medium text-accent hover:underline">${escapeHtml(t('photos.tabPhotos'))} →</a>
      </div>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        ${photos
          .map(
            (p) => `
          <a href="/library/photos/${encodeURIComponent(p.id)}" class="group overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-line-strong">
            <div class="aspect-[16/10] overflow-hidden bg-bg">
              <img src="${escapeHtml(photoUrl(p.id, 'small'))}" alt="${escapeHtml(p.alt)}" loading="lazy"
                class="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
            </div>
            <div class="p-3">
              <div class="truncate text-sm font-medium text-fg group-hover:text-accent">${escapeHtml(p.title)}</div>
              <div class="mt-0.5 truncate text-xs text-muted">${escapeHtml(p.author)} · ${escapeHtml(p.licence)}</div>
            </div>
          </a>
        `
          )
          .join('')}
      </div>
    </section>
  `;
}
