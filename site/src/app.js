// Switches tabs without a full page load. Every route is still a real page,
// so with this script off (or if a fetch fails) links just work normally.
(() => {
  'use strict';

  const ROUTES = ['/', '/nebula/', '/lumalink/', '/donate/'];
  const cache = new Map();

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

  const $ = (sel, root = document) => root.querySelector(sel);
  const tabs = () => [...document.querySelectorAll('[role="tab"]')];

  function syncTabs() {
    for (const tab of tabs()) {
      const on = routeOf(tab.href) === current;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
    }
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
      for (const attr of ['content', 'href']) {
        if (theirs.hasAttribute(attr)) mine.setAttribute(attr, theirs.getAttribute(attr));
      }
    }
    $('#titlebar-icon').src = $('#titlebar-icon', doc).getAttribute('src');
    $('#titlebar-text').textContent = $('#titlebar-text', doc).textContent;
    $('#address-text').textContent = $('#address-text', doc).textContent;
    $('#panel').replaceWith(document.importNode($('#panel', doc), true));
    syncTabs();
  }

  let ticket = 0;

  async function go(path, push) {
    const mine = ++ticket;
    document.documentElement.classList.add('busy');
    try {
      const doc = await fetchPage(path);
      if (mine !== ticket) return;
      current = path;
      apply(doc);
      if (push) history.pushState({ path }, '', path);
      $('#panel').scrollTop = 0;
      if (window.scrollY > 0) window.scrollTo(0, 0);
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
    const raw = a.getAttribute('href');
    if (raw.startsWith('#') || raw.includes('#')) return;
    const path = routeOf(a.href);
    if (!path) return;
    e.preventDefault();
    if (path !== current) go(path, true);
  });

  window.addEventListener('popstate', () => {
    const path = routeOf(location.href);
    if (path) go(path, false);
    else location.reload();
  });

  // Arrow keys move between tabs, Space opens one (Enter already does).
  document.addEventListener('keydown', (e) => {
    const tab = e.target.closest?.('[role="tab"]');
    if (!tab) return;
    const all = tabs();
    const i = all.indexOf(tab);
    let next = null;
    if (e.key === 'ArrowRight') next = all[(i + 1) % all.length];
    else if (e.key === 'ArrowLeft') next = all[(i - 1 + all.length) % all.length];
    else if (e.key === 'Home') next = all[0];
    else if (e.key === 'End') next = all[all.length - 1];
    else if (e.key === ' ') {
      e.preventDefault();
      tab.click();
      return;
    }
    if (!next) return;
    e.preventDefault();
    for (const t of all) t.tabIndex = t === next ? 0 : -1;
    next.focus();
  });

  // Load the other pages early so switching feels instant.
  const warm = (e) => {
    const a = e.target.closest?.('a[href]');
    const path = a && routeOf(a.href);
    if (path) fetchPage(path);
  };
  document.addEventListener('pointerover', warm, { passive: true });
  document.addEventListener('focusin', warm);

  if (!navigator.connection?.saveData) {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
    idle(() => ROUTES.forEach(fetchPage));
  }

  // 404 page: show which address was missing.
  const missing = $('#missing-path');
  if (missing) {
    missing.textContent = location.pathname;
    $('#address-text').textContent = location.host + location.pathname;
  }
})();
