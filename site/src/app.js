// Moves between pages without a full reload. Every route is still a real page,
// so with this script off (or if a fetch fails) links just work normally.
(() => {
  'use strict';

  const ROUTES = ['/', '/nebula/', '/lumalink/', '/donate/'];
  const cache = new Map();
  const $ = (sel, root = document) => root.querySelector(sel);

  const routeOf = (href) => {
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return null;
    let path = url.pathname.replace(/index\.html$/, '');
    if (!path.endsWith('/')) path += '/';
    return ROUTES.includes(path) ? path : null;
  };

  let current = routeOf(location.href);

  const fetchPage = (path) => {
    if (!cache.has(path)) {
      const page = fetch(path, { credentials: 'same-origin' })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.text();
        })
        .then((html) => new DOMParser().parseFromString(html, 'text/html'));
      page.catch(() => cache.delete(path));
      cache.set(path, page);
    }
    return cache.get(path);
  };

  if (current) cache.set(current, Promise.resolve(document.cloneNode(true)));

  // ---- mobile menu ----
  const topbar = $('.topbar');
  const toggle = $('.menu-toggle');

  function setMenu(open) {
    if (!toggle) return;
    toggle.setAttribute('aria-expanded', String(open));
    topbar.classList.toggle('open', open);
  }

  toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && topbar.classList.contains('open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (topbar.classList.contains('open') && !topbar.contains(e.target)) setMenu(false);
  });

  // ---- page swapping ----
  function syncNav() {
    for (const a of document.querySelectorAll('.navbtn')) {
      if (routeOf(a.href) === current) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  }

  function apply(doc) {
    document.title = doc.title;
    for (const sel of ['meta[name="description"]', 'link[rel="canonical"]', 'link[rel="icon"]']) {
      const mine = $(sel);
      const theirs = $(sel, doc);
      if (!mine || !theirs) continue;
      for (const attr of ['content', 'href', 'type']) {
        if (theirs.hasAttribute(attr)) mine.setAttribute(attr, theirs.getAttribute(attr));
      }
    }
    $('#main').replaceWith(document.importNode($('#main', doc), true));
    syncNav();
  }

  let ticket = 0;

  async function go(path, push, y = 0) {
    const mine = ++ticket;
    setMenu(false);
    document.documentElement.classList.add('busy');
    try {
      const doc = await fetchPage(path);
      if (mine !== ticket) return;
      if (push) {
        history.replaceState({ ...(history.state || {}), y: window.scrollY }, '');
        history.pushState({ y: 0 }, '', path);
      }
      current = path;
      apply(doc);
      window.scrollTo({ top: y, behavior: 'instant' });
      $('#main').focus({ preventScroll: true });
    } catch {
      location.href = path;
    } finally {
      if (mine === ticket) document.documentElement.classList.remove('busy');
    }
  }

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download')) return;
    if (a.getAttribute('href').includes('#')) return;
    const path = routeOf(a.href);
    if (!path) return;
    e.preventDefault();
    if (path === current) {
      setMenu(false);
      window.scrollTo({ top: 0 });
      return;
    }
    go(path, true);
  });

  window.addEventListener('popstate', (e) => {
    const path = routeOf(location.href);
    if (path === current) return;
    if (path) go(path, false, e.state?.y || 0);
    else location.reload();
  });

  // Load the other pages early so moving between them feels instant.
  const warm = (e) => {
    const a = e.target.closest?.('a[href]');
    const path = a && routeOf(a.href);
    if (path) fetchPage(path);
  };
  document.addEventListener('pointerover', warm, { passive: true });
  document.addEventListener('focusin', warm);

  // iOS only shows :active (the pressed titlebar buttons) when a touch listener exists.
  document.addEventListener('touchstart', () => {}, { passive: true });

  if (!navigator.connection?.saveData) {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
    idle(() => ROUTES.forEach(fetchPage));
  }

  // 404 page: show which address was missing.
  const missing = $('#missing-path');
  if (missing) missing.textContent = location.pathname;
})();
