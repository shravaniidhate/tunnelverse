import { bindShellEvents, renderShell } from './components/Shell.js';
import { APP_CONFIG } from './config.js';
import { initRouter, registerRoute, resolveCurrentRoute, setNotFoundHandler, subscribeRoute } from './router.js';
import { initStore, subscribeStore } from './store.js';

import { renderAssessPage, renderAttemptPage, renderHiringCheckLandingPage } from './pages/AssessPage.js';
import { renderCertificatesPage, renderVerifyPage } from './pages/CertificatesPage.js';
import { renderCreditsPage } from './pages/CreditsPage.js';
import {
  renderEmployerAssignPage,
  renderEmployerHiringPage,
  renderEmployerImportPage,
  renderEmployerPage,
  renderEmployerPersonPage,
  renderEmployerReportsPage,
  renderTeamPage,
} from './pages/EmployerPage.js';
import { renderHomePage } from './pages/HomePage.js';
import { renderLandingPage } from './pages/LandingPage.js';
import { renderLearnPage } from './pages/LearnPage.js';
import {
  renderLibraryPage,
  renderModelDetailPage,
  renderPhotoDetailPage,
  renderPhotosLibraryPage,
} from './pages/LibraryPage.js';
import { renderInvitePage, renderLoginPage, renderLoginVerifyPage } from './pages/LoginPage.js';
import { renderAdminPage, renderOrgAuditPage, renderOrgSettingsPage, renderOrgUsersPage } from './pages/OrgPage.js';
import { renderPathDetailPage, renderPathsPage } from './pages/PathsPage.js';
import { renderProfilePage } from './pages/ProfilePage.js';
import { renderScenarioDetailPage, renderScenariosPage } from './pages/ScenariosPage.js';
import { renderReviewPacksPage, renderReviewPage, renderStudioPage, renderStudioReportsPage } from './pages/StudioPage.js';

// Register all 40 application routes
registerRoute('/', renderLandingPage);
registerRoute('/login', renderLoginPage);
registerRoute('/login/verify', renderLoginVerifyPage);
registerRoute('/invite/:token', renderInvitePage);
registerRoute('/home', renderHomePage);
registerRoute('/paths', renderPathsPage);
registerRoute('/paths/:pathId', renderPathDetailPage);
registerRoute('/learn/:lessonId', renderLearnPage);
registerRoute('/scenarios', renderScenariosPage);
registerRoute('/scenarios/:scenarioId', renderScenarioDetailPage);
registerRoute('/assess/:pathId', renderAssessPage);
registerRoute('/attempt/:attemptId', renderAttemptPage);
registerRoute('/check/:token', renderHiringCheckLandingPage);
registerRoute('/certificates', renderCertificatesPage);
registerRoute('/verify', renderVerifyPage);
registerRoute('/verify/:code', renderVerifyPage);
registerRoute('/profile', renderProfilePage);
registerRoute('/library', renderLibraryPage);
registerRoute('/library/photos', renderPhotosLibraryPage);
registerRoute('/library/photos/:photoId', renderPhotoDetailPage);
registerRoute('/library/:id', renderModelDetailPage);
registerRoute('/credits', renderCreditsPage);
registerRoute('/employer', renderEmployerPage);
registerRoute('/employer/assign', renderEmployerAssignPage);
registerRoute('/employer/hiring', renderEmployerHiringPage);
registerRoute('/employer/import', renderEmployerImportPage);
registerRoute('/employer/people/:userId', renderEmployerPersonPage);
registerRoute('/employer/reports', renderEmployerReportsPage);
registerRoute('/team', renderTeamPage);
registerRoute('/org/users', renderOrgUsersPage);
registerRoute('/org/settings', renderOrgSettingsPage);
registerRoute('/org/audit', renderOrgAuditPage);
registerRoute('/admin', renderAdminPage);
registerRoute('/studio', renderStudioPage);
registerRoute('/studio/drafts/:draftId', renderStudioPage);
registerRoute('/studio/reports', renderStudioReportsPage);
registerRoute('/review', renderReviewPage);
registerRoute('/review/packs', renderReviewPacksPage);
registerRoute('/review/packs/:pathId', renderReviewPacksPage);
registerRoute('/review/:draftId', renderReviewPage);

setNotFoundHandler((ctx) => ({
  title: 'Page not found',
  html: `
    <div class="tv-card py-12 text-center space-y-4">
      <h1 class="text-2xl font-bold">Page not found</h1>
      <p class="text-sm text-muted">No route matched <code>${ctx.pathname}</code>.</p>
      <a href="/" class="tv-btn-primary">Back to home</a>
    </div>
  `,
}));

const rootEl = document.getElementById('root');
let currentCleanup = null;

function renderCurrentRoute() {
  if (typeof currentCleanup === 'function') {
    try {
      currentCleanup();
    } catch {}
    currentCleanup = null;
  }

  const ctx = resolveCurrentRoute();
  const page = ctx.handler ? ctx.handler(ctx) : { title: APP_CONFIG.appName, html: '' };
  document.title = page.title ? `${page.title} · ${APP_CONFIG.appName}` : APP_CONFIG.appName;

  rootEl.innerHTML = renderShell({
    contentHtml: page.html || '',
    currentPath: ctx.pathname,
  });

  bindShellEvents(rootEl);
  if (typeof page.mount === 'function') {
    const cleanup = page.mount(rootEl, ctx);
    if (typeof cleanup === 'function') {
      currentCleanup = cleanup;
    }
  }
}

async function bootstrap() {
  try {
    await initStore();
    initRouter();
    subscribeRoute(() => renderCurrentRoute());
    subscribeStore(() => renderCurrentRoute());
    renderCurrentRoute();
  } catch (err) {
    console.error(err);
    rootEl.innerHTML = `
      <div class="tv-container py-12">
        <div class="tv-card border-bad/40 space-y-3">
          <h1 class="text-xl font-bold text-bad">Could not start TunnelVerse</h1>
          <p class="text-sm text-muted">${String(err?.message || err)}</p>
          <p class="text-xs text-muted">Make sure you are serving this folder over HTTP (for example using <code>server.ps1</code>) rather than opening <code>index.html</code> via <code>file://</code>.</p>
        </div>
      </div>
    `;
  }
}

bootstrap();
