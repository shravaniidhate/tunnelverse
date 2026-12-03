import { renderPageHeader } from '../components/PageHeader.js';
import { t } from '../i18n.js';
import { getPhotos } from '../store.js';
import { escapeHtml } from '../utils/dom.js';

export function renderCreditsPage() {
  const photos = getPhotos();

  return {
    title: t('credits.title'),
    html: `
      ${renderPageHeader({
        backHref: '/library/photos',
        backLabel: `← ${t('photos.title')}`,
        title: t('credits.title'),
        subtitle: t('credits.intro'),
      })}

      <div class="tv-table-wrap mb-8">
        <table class="tv-table">
          <thead>
            <tr>
              <th>Photo</th>
              <th>Author</th>
              <th>Licence</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            ${photos
              .map(
                (p) => `
              <tr>
                <td><a href="/library/photos/${encodeURIComponent(p.id)}" class="font-medium text-fg hover:text-accent">${escapeHtml(p.title)}</a></td>
                <td class="text-muted">${escapeHtml(p.author)}</td>
                <td><a href="${escapeHtml(p.licenceUrl)}" target="_blank" rel="noopener" class="text-accent hover:underline">${escapeHtml(p.licence)}</a></td>
                <td><a href="${escapeHtml(p.sourceUrl)}" target="_blank" rel="noopener" class="text-muted hover:text-fg">${escapeHtml(t('credits.source'))} ↗</a></td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>

      <section class="tv-card space-y-3">
        <h2 class="text-lg font-bold">Curriculum & qualification sources</h2>
        <p class="text-sm text-muted">
          Lesson objectives trace to published qualifications and standards (SCMS NSQF Jumbo Drill Operator & Mining Mate, Indian tunnelling safety codes, UK NVQs, BS 6164, ITA-CET, L&T EduTech, EFNARC, and OEM documentation). Full reference notes are saved in <code class="text-accent">SOURCES.md</code> in this project.
        </p>
      </section>
    `,
  };
}
