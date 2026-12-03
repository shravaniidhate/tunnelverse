import { APP_CONFIG } from '../config.js';
import { bindCinematicTunnel, renderCinematicTunnel } from '../components/CinematicTunnel.js';
import { bindDemoUsersGrid, renderDemoUsersGrid } from '../components/DemoUsersGrid.js';
import { t } from '../i18n.js';
import { escapeHtml } from '../utils/dom.js';

const ROLES = ['operator', 'engineer', 'supervisor', 'employer', 'university'];
const HOW_STEPS = [
  { key: 'learn', icon: 'M12 6.5v13m0-13C10.8 5.5 9.2 5 7.5 5S4.2 5.5 3 6.5v13c1.2-1 2.8-1.5 4.5-1.5s3.3.5 4.5 1.5m0-13c1.2-1 2.8-1.5 4.5-1.5s3.3.5 4.5 1.5v13c-1.2-1-2.8-1.5-4.5-1.5s-3.3.5-4.5 1.5' },
  { key: 'practise', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
  { key: 'prove', icon: 'M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z' },
  { key: 'deploy', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
];

export function renderLandingPage() {
  return {
    title: APP_CONFIG.appName,
    html: `
      <div class="space-y-8">
        <section class="grid items-center gap-8 pt-4 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <div class="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted">
              <span class="h-1.5 w-1.5 rounded-full bg-accent"></span>
              ${escapeHtml(t('landing.badge'))}
            </div>
            <p class="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-accent">${escapeHtml(t('landing.kicker'))}</p>
            <h1 class="mt-2 text-3xl font-bold tracking-tight sm:text-5xl leading-[1.08]">${escapeHtml(t('landing.heading'))}</h1>
            <p class="mt-5 max-w-xl text-base sm:text-lg text-muted">${escapeHtml(t('landing.intro'))}</p>
            <div class="mt-8 flex flex-wrap items-center gap-3">
              <a href="#demo" class="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-semibold text-bg shadow-[0_8px_30px_-8px_rgb(245_165_36/0.6)] transition hover:bg-accent-strong">
                ${escapeHtml(t('landing.ctaDemo'))} <span aria-hidden="true">↓</span>
              </a>
              <a href="/library" class="inline-flex items-center gap-2 rounded-xl border border-line-strong px-5 py-3 font-semibold transition hover:border-accent hover:text-accent">
                ${escapeHtml(t('landing.ctaLibrary'))}
              </a>
              <a href="/studio" class="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-3 text-sm font-medium text-muted transition hover:border-line-strong hover:text-fg">
                ✎ Open Content Studio
              </a>
            </div>
          </div>
          <div>${renderCinematicTunnel()}</div>
        </section>

        <section aria-labelledby="roles-title" class="py-6">
          <h2 id="roles-title" class="text-2xl font-bold tracking-tight sm:text-3xl">${escapeHtml(t('landing.roles.title'))}</h2>
          <ul class="stagger mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            ${ROLES.map(
              (r) => `
              <li class="rounded-2xl border border-line bg-surface p-5">
                <h3 class="font-semibold">${escapeHtml(t(`landing.role.${r}.title`))}</h3>
                <p class="mt-2 text-sm text-muted">${escapeHtml(t(`landing.role.${r}.body`))}</p>
              </li>
            `
            ).join('')}
          </ul>
        </section>

        <section aria-labelledby="how-title" class="py-6">
          <h2 id="how-title" class="text-2xl font-bold tracking-tight sm:text-3xl">${escapeHtml(t('landing.how.title'))}</h2>
          <ol class="stagger mt-6 grid gap-3 md:grid-cols-4">
            ${HOW_STEPS.map(
              (s, i) => `
              <li class="relative overflow-hidden rounded-2xl border border-line bg-surface p-5">
                <span class="absolute -right-2 -top-4 text-7xl font-black text-white/[0.04]" aria-hidden="true">${i + 1}</span>
                <svg viewBox="0 0 24 24" class="h-7 w-7 text-accent" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="${s.icon}" />
                </svg>
                <h3 class="mt-3 font-semibold">${escapeHtml(t(`landing.how.${s.key}.title`))}</h3>
                <p class="mt-2 text-sm text-muted">${escapeHtml(t(`landing.how.${s.key}.body`))}</p>
              </li>
            `
            ).join('')}
          </ol>
        </section>

        <section class="grid gap-3 py-6 md:grid-cols-2">
          <div class="rounded-2xl border border-line bg-surface p-6">
            <h2 class="text-xl font-bold">${escapeHtml(t('landing.site.title'))}</h2>
            <ul class="mt-4 space-y-3 text-sm text-muted">
              ${['phones', 'saver', 'languages']
                .map(
                  (k) => `
                <li class="flex gap-3">
                  <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ok" aria-hidden="true"></span>
                  <span>${escapeHtml(t(`landing.site.${k}`))}</span>
                </li>
              `
                )
                .join('')}
            </ul>
          </div>
          <div class="rounded-2xl border border-line bg-surface p-6">
            <h2 class="text-xl font-bold">${escapeHtml(t('landing.standards.title'))}</h2>
            <p class="mt-4 text-sm text-muted">${escapeHtml(t('landing.standards.body'))}</p>
            <p class="mt-3 text-xs text-warn">${escapeHtml(t('landing.standards.note'))}</p>
          </div>
        </section>

        <section id="demo" aria-labelledby="demo-title" class="scroll-mt-20 py-6">
          <h2 id="demo-title" class="text-2xl font-bold tracking-tight sm:text-3xl">${escapeHtml(t('landing.demo.title'))}</h2>
          <p class="mt-2 max-w-2xl text-muted">${escapeHtml(t('landing.demo.intro'))}</p>
          <div class="mt-6">${renderDemoUsersGrid('/home')}</div>
        </section>

        <section class="my-6 flex flex-col items-start gap-4 rounded-3xl border border-line bg-gradient-to-br from-accent/15 to-surface p-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-xl font-bold">${escapeHtml(t('landing.cta.title'))}</h2>
            <p class="mt-1 text-sm text-muted">${escapeHtml(t('landing.cta.body'))}</p>
          </div>
          <a href="/login" class="rounded-xl bg-fg px-5 py-3 font-semibold text-bg transition hover:bg-white">${escapeHtml(t('landing.cta.signIn'))}</a>
        </section>
      </div>
    `,
    mount: (rootEl) => {
      const stopCycle = bindCinematicTunnel(rootEl);
      bindDemoUsersGrid(rootEl);
      return stopCycle;
    },
  };
}
