/**
 * Lightweight SPA History Router supporting parameterized routes & query params.
 */
const routes = [];
const listeners = new Set();
let notFoundHandler = null;

export function registerRoute(pattern, handler) {
  const parts = pattern.split('/').filter(Boolean);
  routes.push({ pattern, parts, handler });
}

export function setNotFoundHandler(handler) {
  notFoundHandler = handler;
}

export function currentLocation() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    hash: window.location.hash || '',
    query: new URLSearchParams(window.location.search),
  };
}

export function sanitizeNext(nextUrl) {
  return nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//') ? nextUrl : '/home';
}

export function navigate(to, { replace = false } = {}) {
  const target = to || '/';
  const current = window.location.pathname + window.location.search + window.location.hash;
  if (current !== target) {
    if (replace) window.history.replaceState({}, '', target);
    else window.history.pushState({}, '', target);
  }
  const hashIdx = target.indexOf('#');
  if (hashIdx >= 0) {
    const id = target.slice(hashIdx + 1);
    notify();
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    });
    return;
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  notify();
}

export function subscribeRoute(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function matchRoute(pathname) {
  const clean = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const segs = clean.split('/').filter(Boolean);

  for (const r of routes) {
    if (r.parts.length !== segs.length) continue;
    const params = {};
    let matched = true;
    for (let i = 0; i < r.parts.length; i++) {
      const rp = r.parts[i];
      const sp = segs[i];
      if (rp.startsWith(':')) {
        params[rp.slice(1)] = decodeURIComponent(sp);
      } else if (rp !== sp) {
        matched = false;
        break;
      }
    }
    if (matched) return { handler: r.handler, params };
  }
  return null;
}

export function resolveCurrentRoute() {
  const loc = currentLocation();
  const match = matchRoute(loc.pathname);
  if (match) {
    return { ...match, ...loc };
  }
  return { handler: notFoundHandler, params: {}, ...loc };
}

function notify() {
  listeners.forEach((fn) => fn(resolveCurrentRoute()));
}

export function initRouter() {
  window.addEventListener('popstate', () => notify());

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const anchor = e.target.closest('a[href]');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
    if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
    if (href.startsWith('#')) return;
    e.preventDefault();
    navigate(href);
  });
}
