import { renderDraftNotice } from '../components/DraftNotice.js';
import { mountModelViewer, renderModelViewerMarkup } from '../components/ModelViewer.js';
import { renderPageHeader } from '../components/PageHeader.js';
import { renderPhotoStrip } from '../components/PhotoStrip.js';
import { t } from '../i18n.js';
import { getModelById, getModels, getModuleById, getPhotos, photosFor, photoUrl } from '../store.js';
import { escapeHtml } from '../utils/dom.js';

function renderTabs(activeTab) {
  return `
    <div class="mb-6 flex items-center gap-2 border-b border-line pb-3" role="tablist" aria-label="${escapeHtml(t('photos.tabs'))}">
      <a href="/library" role="tab" aria-selected="${activeTab === '3d'}"
        class="rounded-full px-4 py-1.5 text-sm font-medium transition ${activeTab === '3d' ? 'bg-accent text-bg' : 'bg-surface text-muted hover:text-fg border border-line'}">
        ${escapeHtml(t('photos.tab3d'))}
      </a>
      <a href="/library/photos" role="tab" aria-selected="${activeTab === 'photos'}"
        class="rounded-full px-4 py-1.5 text-sm font-medium transition ${activeTab === 'photos' ? 'bg-accent text-bg' : 'bg-surface text-muted hover:text-fg border border-line'}">
        ${escapeHtml(t('photos.tabPhotos'))}
      </a>
    </div>
  `;
}

export function renderLibraryPage(ctx) {
  const models = getModels();
  const categories = ['all', ...new Set(models.map((m) => m.category))];

  return {
    title: t('library.title'),
    html: `
      ${renderPageHeader({
        title: t('library.title'),
        subtitle: t('library.intro'),
      })}
      ${renderTabs('3d')}
      <div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input type="search" id="lib-search" placeholder="${escapeHtml(t('library.search'))}…" class="tv-input max-w-sm" />
        <div class="flex flex-wrap gap-1.5" id="lib-cats">
          ${categories
            .map(
              (c) => `
            <button type="button" data-cat="${escapeHtml(c)}" aria-pressed="${c === 'all'}"
              class="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted transition hover:text-fg aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-bg">
              ${escapeHtml(c === 'all' ? t('library.allCategories') : t(`category.${c}`))}
            </button>
          `
            )
            .join('')}
        </div>
      </div>
      <div id="lib-grid" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"></div>
    `,
    mount: (rootEl) => {
      let activeCat = 'all';
      let query = '';
      const grid = rootEl.querySelector('#lib-grid');
      const searchInp = rootEl.querySelector('#lib-search');
      const catsWrap = rootEl.querySelector('#lib-cats');

      const draw = () => {
        const filtered = models.filter((m) => {
          const catOk = activeCat === 'all' || m.category === activeCat;
          const q = query.trim().toLowerCase();
          const textOk = !q || m.title.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
          return catOk && textOk;
        });
        if (!filtered.length) {
          grid.innerHTML = `<p class="text-sm text-muted col-span-full">${escapeHtml(t('library.empty'))}</p>`;
          return;
        }
        grid.innerHTML = filtered
          .map((m) => {
            const thumb = m.fallback?.frames?.[0] ?? '';
            const anims = m.animations?.length ?? 0;
            return `
              <a href="/library/${encodeURIComponent(m.id)}" class="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition hover:-translate-y-0.5 hover:border-line-strong">
                <div class="aspect-[16/10] bg-bg overflow-hidden relative">
                  ${thumb ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(m.title)}" class="h-full w-full object-contain transition duration-300 group-hover:scale-105" />` : ''}
                  <span class="absolute left-3 top-3 rounded-full bg-bg/80 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-accent ring-1 ring-line">${escapeHtml(t(`category.${m.category}`))}</span>
                </div>
                <div class="flex flex-1 flex-col p-4">
                  <h2 class="font-semibold text-fg group-hover:text-accent">${escapeHtml(m.title)}</h2>
                  <p class="mt-1.5 text-sm text-muted line-clamp-2">${escapeHtml(m.description)}</p>
                  <div class="mt-auto pt-4 flex items-center justify-between text-xs text-muted">
                    <span>${escapeHtml(t('model.parts', { n: String(m.parts?.length ?? 0) }))}${anims ? ` · ${escapeHtml(anims === 1 ? t('model.animationsOne') : t('model.animations', { n: String(anims) }))}` : ''}</span>
                    <span class="font-medium text-accent">${escapeHtml(t('library.open'))} →</span>
                  </div>
                </div>
              </a>
            `;
          })
          .join('');
      };

      searchInp?.addEventListener('input', (e) => {
        query = e.target.value;
        draw();
      });
      catsWrap?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat]');
        if (!btn) return;
        activeCat = btn.getAttribute('data-cat');
        catsWrap.querySelectorAll('[data-cat]').forEach((b) => {
          b.setAttribute('aria-pressed', b.getAttribute('data-cat') === activeCat ? 'true' : 'false');
        });
        draw();
      });
      draw();
    },
  };
}

export function renderModelDetailPage(ctx) {
  const model = getModelById(ctx.params.id);
  if (!model) {
    return {
      title: 'Model not found',
      html: renderPageHeader({ backHref: '/library', backLabel: '← 3D library', title: 'Model not found' }),
    };
  }
  const photos = photosFor({ modelId: model.id }, 4);

  return {
    title: model.title,
    html: `
      ${renderPageHeader({
        backHref: '/library',
        backLabel: `← ${t('library.title')}`,
        kicker: t(`category.${model.category}`),
        title: model.title,
        subtitle: model.description,
      })}
      ${model.placeholder ? renderDraftNotice({ kind: 'learn', draft: true }) : ''}
      ${renderModelViewerMarkup(model)}
      ${renderPhotoStrip(photos)}
    `,
    mount: (rootEl) => mountModelViewer(rootEl, model),
  };
}

export function renderPhotosLibraryPage() {
  const photos = getPhotos();
  const kinds = ['all', ...new Set(photos.map((p) => p.kind))];
  const topicIds = [...new Set(photos.flatMap((p) => p.modules ?? []))];

  return {
    title: t('photos.title'),
    html: `
      ${renderPageHeader({
        title: t('photos.title'),
        subtitle: t('photos.intro'),
        actionsHtml: `<a href="/credits" class="tv-btn-secondary text-xs">${escapeHtml(t('photos.creditsLink'))}</a>`,
      })}
      ${renderTabs('photos')}
      <div class="mb-6 grid gap-3 sm:grid-cols-3">
        <input type="search" id="photo-search" placeholder="${escapeHtml(t('photos.search'))}…" class="tv-input" />
        <select id="photo-topic" class="tv-select">
          <option value="all">${escapeHtml(t('photos.allModules'))}</option>
          ${topicIds.map((id) => `<option value="${escapeHtml(id)}">${escapeHtml(getModuleById(id)?.title ?? id)}</option>`).join('')}
        </select>
        <select id="photo-kind" class="tv-select">
          <option value="all">${escapeHtml(t('photos.allKinds'))}</option>
          ${kinds.filter((k) => k !== 'all').map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('')}
        </select>
      </div>
      <p id="photo-count" class="mb-4 text-xs text-muted"></p>
      <div id="photo-grid" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"></div>
    `,
    mount: (rootEl) => {
      const grid = rootEl.querySelector('#photo-grid');
      const countEl = rootEl.querySelector('#photo-count');
      const qInp = rootEl.querySelector('#photo-search');
      const topicSel = rootEl.querySelector('#photo-topic');
      const kindSel = rootEl.querySelector('#photo-kind');

      const draw = () => {
        const q = (qInp.value || '').trim().toLowerCase();
        const topic = topicSel.value;
        const kind = kindSel.value;
        const list = photos.filter((p) => {
          const okTopic = topic === 'all' || (p.modules ?? []).includes(topic);
          const okKind = kind === 'all' || p.kind === kind;
          const okQ = !q || p.title.toLowerCase().includes(q) || p.caption.toLowerCase().includes(q) || p.author.toLowerCase().includes(q);
          return okTopic && okKind && okQ;
        });
        countEl.textContent = t('photos.count', { n: String(list.length), total: String(photos.length) });
        if (!list.length) {
          grid.innerHTML = `<p class="text-sm text-muted col-span-full">${escapeHtml(t('photos.none'))}</p>`;
          return;
        }
        grid.innerHTML = list
          .map(
            (p) => `
          <a href="/library/photos/${encodeURIComponent(p.id)}" class="group overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-line-strong">
            <div class="aspect-[16/10] bg-bg overflow-hidden">
              <img src="${escapeHtml(photoUrl(p.id, 'small'))}" alt="${escapeHtml(p.alt)}" loading="lazy" class="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
            </div>
            <div class="p-4">
              <h2 class="font-semibold text-fg group-hover:text-accent">${escapeHtml(p.title)}</h2>
              <p class="mt-1 text-xs text-muted line-clamp-2">${escapeHtml(p.caption)}</p>
              <div class="mt-2 text-[11px] text-muted">${escapeHtml(p.author)} · ${escapeHtml(p.licence)}</div>
            </div>
          </a>
        `
          )
          .join('');
      };

      qInp.addEventListener('input', draw);
      topicSel.addEventListener('change', draw);
      kindSel.addEventListener('change', draw);
      draw();
    },
  };
}

export function renderPhotoDetailPage(ctx) {
  const photo = getPhotos().find((p) => p.id === ctx.params.photoId);
  if (!photo) {
    return {
      title: 'Photo not found',
      html: renderPageHeader({ backHref: '/library/photos', backLabel: `← ${t('photos.title')}`, title: 'Photo not found' }),
    };
  }
  const linkedModels = (photo.models ?? []).map((id) => getModelById(id)).filter(Boolean);
  const linkedModules = (photo.modules ?? []).map((id) => getModuleById(id)).filter(Boolean);

  return {
    title: photo.title,
    html: `
      ${renderPageHeader({
        backHref: '/library/photos',
        backLabel: `← ${t('photos.title')}`,
        kicker: photo.kind,
        title: photo.title,
      })}
      <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div class="overflow-hidden rounded-2xl border border-line bg-bg">
          <img src="${escapeHtml(photoUrl(photo.id, 'large'))}" alt="${escapeHtml(photo.alt)}" class="w-full h-auto object-contain" />
        </div>
        <aside class="space-y-4">
          <div class="tv-card space-y-3">
            <p class="text-sm text-fg/90">${escapeHtml(photo.caption)}</p>
            <div class="border-t border-line pt-3 text-xs text-muted space-y-1">
              <div><strong>Author:</strong> ${escapeHtml(photo.author)}</div>
              <div><strong>${escapeHtml(t('photos.licence'))}:</strong> <a href="${escapeHtml(photo.licenceUrl)}" target="_blank" rel="noopener" class="text-accent hover:underline">${escapeHtml(photo.licence)}</a></div>
              <div><a href="${escapeHtml(photo.sourceUrl)}" target="_blank" rel="noopener" class="text-accent hover:underline">Wikimedia Commons ${escapeHtml(t('credits.source'))} ↗</a></div>
            </div>
          </div>
          ${
            linkedModels.length
              ? `<div class="tv-card">
                  <h3 class="text-xs font-semibold uppercase tracking-wider text-muted mb-2">${escapeHtml(t('photos.see3d'))}</h3>
                  <div class="flex flex-col gap-2">
                    ${linkedModels.map((m) => `<a href="/library/${encodeURIComponent(m.id)}" class="text-sm font-medium text-accent hover:underline">${escapeHtml(m.title)} →</a>`).join('')}
                  </div>
                </div>`
              : ''
          }
          ${
            linkedModules.length
              ? `<div class="tv-card">
                  <h3 class="text-xs font-semibold uppercase tracking-wider text-muted mb-2">${escapeHtml(t('photos.learnAbout'))}</h3>
                  <div class="flex flex-col gap-2">
                    ${linkedModules.map((mod) => `<div class="text-sm text-fg">${escapeHtml(mod.title)}</div>`).join('')}
                  </div>
                </div>`
              : ''
          }
        </aside>
      </div>
    `,
  };
}
