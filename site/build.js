// Builds the site into dist/. No dependencies, just Node 18 or newer.
//   node build.js

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { links, profile, site } from './data/profile.js';
import { ICONS, PALETTE } from './src/pixels.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, 'dist');
const YEAR = new Date().getFullYear();

// ---------- helpers ----------

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function pixelPaths(name) {
  const rows = ICONS[name];
  if (!rows || rows.length !== 16) throw new Error(`icon ${name} needs 16 rows`);
  const byColour = {};
  rows.forEach((row, y) => {
    if (row.length !== 16) throw new Error(`icon ${name} row ${y} is ${row.length} wide`);
    let x = 0;
    while (x < 16) {
      const c = row[x];
      let n = 1;
      while (x + n < 16 && row[x + n] === c) n++;
      if (c !== '.') {
        if (!PALETTE[c]) throw new Error(`icon ${name} uses unknown colour ${c}`);
        (byColour[c] ??= []).push(`M${x} ${y}h${n}v1h-${n}z`);
      }
      x += n;
    }
  });
  return Object.entries(byColour)
    .map(([c, d]) => `<path fill="${PALETTE[c]}" d="${d.join('')}"/>`)
    .join('');
}

const sprite =
  '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">' +
  Object.keys(ICONS)
    .map((n) => `<symbol id="px-${n}" viewBox="0 0 16 16">${pixelPaths(n)}</symbol>`)
    .join('') +
  '</svg>';

const standaloneIcon = (name) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges">${pixelPaths(name)}</svg>\n`;

function px(name, size = 16, cls = '') {
  if (!ICONS[name]) throw new Error(`no pixel icon called ${name}`);
  return `<svg class="px${cls ? ' ' + cls : ''}" width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><use href="#px-${name}"/></svg>`;
}

const ICON = {
  home: '/assets/icons/computer.svg',
  support: '/assets/icons/heart.svg',
  error: '/assets/icons/error.svg',
  nebulaDark: '/assets/icons/nebula-icon-dark.svg',
  nebulaLight: '/assets/icons/nebula-icon-light.svg',
  luma: '/assets/icons/lumalink.svg',
};

const img = (src, size, cls = '', alt = '') =>
  `<img src="${src}" width="${size}" height="${size}" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''} decoding="async">`;

const ext = (href, label, icon = '', cls = 'btn') =>
  `<a class="${cls}" href="${esc(href)}">${icon}<span>${label}</span></a>`;

// ---------- shared chrome ----------

const TABS = [
  { id: 'home', href: '/', label: 'Home', side: 'Overview', icon: () => px('computer') },
  { id: 'nebula', href: '/nebula/', label: 'Nebula', side: 'Nebula', icon: () => img(ICON.nebulaDark, 16) },
  { id: 'lumalink', href: '/lumalink/', label: 'LumaLink', side: 'LumaLink', icon: () => img(ICON.luma, 16) },
  { id: 'support', href: '/donate/', label: 'Support', side: 'Support', icon: () => px('heart') },
];

const SIDE_LINKS = [
  { href: links.github, label: 'GitHub', icon: 'terminal', rel: 'me' },
  { href: links.discord, label: 'Discord', icon: 'chat' },
  { href: links.kofi, label: 'Ko-fi', icon: 'coffee' },
  { href: links.nebulaSite, label: 'nebula.keepvaibin.com', icon: 'globe' },
];

const titlebarButtons = `
      <span class="tb-btns" aria-hidden="true">
        <span class="tb-btn"><svg width="8" height="7" viewBox="0 0 8 7"><path d="M1 5h6v2H1z"/></svg></span>
        <span class="tb-btn"><svg width="9" height="9" viewBox="0 0 9 9"><path d="M0 0h9v9H0zM1 2v6h7V2z" fill-rule="evenodd"/></svg></span>
        <span class="tb-btn tb-close"><svg width="8" height="7" viewBox="0 0 8 7"><path d="M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v1h1v1h1v1h1v1H6V6H5V5H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0z"/></svg></span>
      </span>`;

function avatar() {
  if (profile.avatar) return img(profile.avatar, 48, 'avatar', '');
  return px('user', 48, 'avatar');
}

function shell(p) {
  const tabs = TABS.map((t) => {
    const on = t.id === p.tab;
    const reachable = on || (!p.tab && t.id === 'home');
    return `<a role="tab" class="tab" id="tab-${t.id}" href="${t.href}" aria-selected="${on}" aria-controls="panel" tabindex="${reachable ? 0 : -1}">${t.icon()}<span>${t.label}</span></a>`;
  }).join('\n          ');

  const nav = TABS.map((t) => {
    const on = t.id === p.tab;
    return `<li><a class="navbtn" href="${t.href}"${on ? ' aria-current="page"' : ''}>${t.icon()}<span>${t.side}</span></a></li>`;
  }).join('\n            ');

  const sideLinks = SIDE_LINKS.map(
    (l) => `<li><a href="${esc(l.href)}"${l.rel ? ` rel="${l.rel}"` : ''}>${px(l.icon)}<span>${esc(l.label)}</span></a></li>`,
  ).join('\n              ');

  const url = site.url + p.route;
  const ogImage = site.url + (p.ogImage || '/assets/og.png');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
${p.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta name="theme-color" content="#008080">
<meta name="color-scheme" content="light">
<meta property="og:type" content="website">
<meta property="og:site_name" content="keepvaibin">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogImage}">
<meta name="twitter:card" content="${p.ogImage ? 'summary' : 'summary_large_image'}">
<link rel="icon" href="${p.favicon}" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css?v=${ASSET_VERSION.css}">
<script src="/assets/app.js?v=${ASSET_VERSION.js}" defer></script>
</head>
<body>
<a class="skip" href="#panel">Skip to content</a>
${sprite}
<div class="desktop">
  <div class="window">
    <div class="chrome-top">
      <header class="titlebar">
        <img id="titlebar-icon" class="titlebar-icon" src="${p.appIcon}" width="16" height="16" alt="">
        <span id="titlebar-text" class="titlebar-text">${esc(p.appTitle)}</span>${titlebarButtons}
      </header>
      <nav class="tabnav" aria-label="Site">
        <div class="tabbar" role="tablist" aria-label="Sections">
          ${tabs}
        </div>
      </nav>
    </div>
    <div class="frame">
      <aside class="sidebar" aria-label="About keepvaibin">
        <div class="profile">
          ${avatar()}
          <div class="profile-text">
            <p class="profile-name">${esc(profile.name)}</p>
            <p class="profile-handle">${esc(profile.handle)}</p>
          </div>
          <p class="profile-tagline">${esc(profile.tagline)}</p>
        </div>
        <nav class="navbtns" aria-label="Pages">
          <ul>
            ${nav}
          </ul>
        </nav>
        <div class="links">
          <h2 class="links-title">Links</h2>
          <ul>
              ${sideLinks}
          </ul>
        </div>
      </aside>
      <main id="main" class="content">
        <div class="addressbar">
          <span class="addressbar-label" aria-hidden="true">Address</span>
          <div class="field">${px('globe')}<span id="address-text">${esc(p.address ?? 'keepvaibin.com' + p.route)}</span></div>
        </div>
        <section id="panel" class="panel" role="tabpanel" tabindex="-1" ${p.tab ? `aria-labelledby="tab-${p.tab}"` : `aria-label="${esc(p.appTitle)}"`}>
${p.panel}
        </section>
      </main>
    </div>
    <footer class="statusbar">
      <p>Ready</p>
      <p>&copy; ${YEAR} keepvaibin</p>
    </footer>
  </div>
</div>
</body>
</html>
`;
}

// ---------- page content ----------

const platformBadges = (list) =>
  `<ul class="badges" aria-label="Platforms">${list.map((x) => `<li>${x}</li>`).join('')}</ul>`;

function homePanel() {
  const bio = profile.bio.map((para) => `<p>${esc(para)}</p>`).join('\n                ');

  const nebulaArt = `
              <div class="banner"><div class="art art-nebula" aria-hidden="true">
                <span class="stars"></span><span class="stars stars-2"></span>
                <span class="orbit"></span><span class="orbit orbit-2"></span>
                <span class="emblem-wrap">${img(ICON.nebulaLight, 128, 'emblem')}<span class="wordmark">NEBULA</span></span>
              </div></div>`;

  const lumaArt = `
              <div class="banner"><div class="art art-luma" aria-hidden="true">
                ${img(ICON.luma, 128, 'luma-icon')}
                <span class="mini-win">
                  <span class="mini-title">lumalink</span>
                  <span class="mini-term"><span class="pr">&gt;</span> lumalink build my-mod
<span class="pr">&gt;</span> lumalink check my-mod
<span class="pr">&gt;</span> lumalink pack my-mod
<span class="pr">&gt;</span> lumalink run my-mod.luma
<span class="pr">&gt;</span> <span class="cursor">_</span></span>
                </span>
              </div></div>`;

  return `          <div class="pane">
            <div class="pane-title">${px('info')}<span>about.txt</span></div>
            <div class="pane-body doc">
              <h1>About me</h1>
                ${bio}
            </div>
          </div>

          <ul class="actions">
            <li>${ext(links.nebulaReleases, '<b>Get Nebula</b><small>Latest release on GitHub</small>', px('download', 32), 'action')}</li>
            <li>${ext(links.lumalinkReleases, '<b>Get LumaLink</b><small>Setup for Windows, Linux and macOS</small>', px('download', 32), 'action')}</li>
            <li>${ext(links.moddingDocs, '<b>Modding docs</b><small>Make your first Nebula mod</small>', px('book', 32), 'action')}</li>
          </ul>

          <div class="section-head">
            <h2>${px('folder')}<span>Projects</span></h2>
            <span class="count">2 object(s)</span>
          </div>

          <ul class="cards">
            <li class="card">${nebulaArt}
              <div class="card-meta">
                ${img(ICON.nebulaDark, 32)}
                <div>
                  <h3>Nebula</h3>
                  <p>Native PC port of a Wii classic, with its own renderer, sound engine and mod support.</p>
                </div>
              </div>
              ${platformBadges(['Windows', 'Linux', 'macOS', 'Android'])}
              <div class="btnrow">
                <a class="btn btn-default" href="/nebula/">Open App</a>
                ${ext(links.nebulaSite, 'Website')}
                ${ext(links.nebulaRepo, 'GitHub')}
              </div>
            </li>
            <li class="card">${lumaArt}
              <div class="card-meta">
                ${img(ICON.luma, 32)}
                <div>
                  <h3>LumaLink</h3>
                  <p>Makes, checks, builds and packs mods for Nebula, in a window or on the command line.</p>
                </div>
              </div>
              ${platformBadges(['Windows', 'Linux', 'macOS'])}
              <div class="btnrow">
                <a class="btn btn-default" href="/lumalink/">Open App</a>
                ${ext(links.lumalinkRepo, 'GitHub')}
                ${ext(links.moddingDocs, 'Docs')}
              </div>
            </li>
          </ul>`;
}

const list = (items) => `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const group = (title, items) => `<section class="group"><h2>${title}</h2>${list(items)}</section>`;

function table(caption, head, rows) {
  return `<div class="listview">
            <table>
              <caption>${caption}</caption>
              <thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
              <tbody>
                ${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('\n                ')}
              </tbody>
            </table>
          </div>`;
}

function appHead(icon, name, sub) {
  return `<div class="apphead">
            ${img(icon, 48, 'apphead-icon')}
            <div>
              <h1>${name}</h1>
              <p>${sub}</p>
            </div>
          </div>`;
}

function nebulaPanel() {
  return `          ${appHead(ICON.nebulaDark, 'Nebula', 'Unofficial native PC port for Windows, Linux, macOS and Android')}

          <div class="doc sunken">
            <p>Nebula is an unofficial native PC port of Super Mario Galaxy. It's built on the <a href="https://github.com/SMGCommunity/Petari">Petari</a> decompilation, and I've replaced the console-era parts of the engine (graphics, audio, loading, UI, particles, input and saves) with native ones. The gameplay, physics and 60 Hz game logic stay exactly how they were.</p>
            <p>The biggest change is the renderer. The game used to write a long stream of Wii GPU commands every frame, and Nebula had to decode all of it again on the PC side. Now the game builds a list of real objects (meshes, materials, matrices, lights) and the renderer just walks that list. That's also what made frame interpolation, DLSS and frame generation possible.</p>
            <p>You need your own copy of the game. Nebula doesn't include it, and it isn't affiliated with or endorsed by Nintendo.</p>
          </div>

          <div class="btnrow">
            <a class="btn btn-default" href="${links.nebulaSite}">${px('globe')}<span>nebula.keepvaibin.com</span></a>
            ${ext(links.nebulaRepo, 'GitHub', px('terminal'))}
            ${ext(links.nebulaReleases, 'Download', px('download'))}
            ${ext(links.discord, 'Discord', px('chat'))}
          </div>

          <div class="groups">
            ${group('Renderers', [
              'Direct3D 12, Direct3D 11 and Vulkan on Windows, all in one install',
              'Vulkan on Linux and Android (custom drivers like Turnip work too), Metal on macOS',
              'One shared piece of code walks the draw list for every renderer',
              'Every shader the game needs is made ahead of time and prepared in the background',
            ])}
            ${group('Picture', [
              'DLSS, FSR 1, FSR 3, XeSS, SGSR 2 and MetalFX upscaling',
              'Native frame interpolation for high refresh rate displays, plus DLSS and FSR frame generation',
              '10-bit color blending, stencil shadows and HDR',
              'MSAA, SMAA, FXAA, DLAA, SSAO and GTAO',
              'Any aspect ratio, Dolphin-format texture packs and replacement movies',
            ])}
            ${group('Under the hood', [
              'A native floating-point audio mixer at your sound device\'s own sample rate',
              'Signed distance field fonts, so text stays sharp even at 4K',
              'Setup reads your disc once. Nothing gets compiled on your computer',
              'Saves are written safely, so a crash mid-save can\'t corrupt them',
              'Portable installs and signed updates',
            ])}
            ${group('Mods (LumaCore)', [
              'Mods can hook the game\'s own functions and add objects, stages, music, menus and more',
              'Mod code is real native code, so there\'s no interpreter slowing it down',
              'One <code>.luma</code> file works on every platform and every disc',
              'Saves, files and network access sit behind permissions the player grants',
              'You make them with <a href="/lumalink/">LumaLink</a>',
            ])}
          </div>

          ${table('Platforms', ['System', 'Versions', 'Renderer'], [
            ['Windows', '7 SP1 to 11', 'Direct3D 12, Direct3D 11, Vulkan'],
            ['Linux', 'x86-64 and ARM64', 'Vulkan'],
            ['macOS', '12 or later, Apple silicon and Intel', 'Metal'],
            ['Android', '8 or later', 'Vulkan'],
          ])}

          <p class="note">Nebula icon by <a href="https://github.com/laihco">laihco</a>. The game's logic comes from the <a href="https://github.com/SMGCommunity/Petari">Petari</a> decompilation by SMGCommunity.</p>`;
}

function lumalinkPanel() {
  return `          ${appHead(ICON.luma, 'LumaLink', 'Mod workbench for Nebula on Windows, Linux and macOS')}

          <div class="doc sunken">
            <p>LumaLink makes, checks, builds and packs mods for <a href="/nebula/">Nebula</a> (<code>.luma</code> files). It checks your mod with the game's own validator, so a mod LumaLink packs is one the game will accept.</p>
            <p>It has a normal window and a command line. Setup installs everything you need, the compiler included (clang and lld from LLVM 22.1.6), just for your account, so there's no administrator password. You don't even need Nebula installed to build, check and pack mods.</p>
          </div>

          <div class="btnrow">
            <a class="btn btn-default" href="${links.lumalinkRepo}">${px('terminal')}<span>GitHub</span></a>
            ${ext(links.lumalinkReleases, 'Download', px('download'))}
            ${ext(links.moddingDocs, 'Modding docs', px('book'))}
          </div>

          <div class="groups">
            ${group('LumaScript', [
              'A language I made to make writing mods way easier',
              'Use any function, class or field in the game just by its name',
              'Every name gets checked against the game when you build, so a typo is an error right away instead of a crash later',
              'Rather write C? That works too',
            ])}
            ${group('Checking and packing', [
              '<code>lumalink check</code> lists every problem with its code, file and line',
              '<code>--json</code> output for editors and other tools',
              '<code>lumalink pack</code> only writes the <code>.luma</code> once every rule passes',
              'One <code>.luma</code> works on every platform and every disc',
            ])}
            ${group('Testing', [
              'Hit Play in Nebula and your mod\'s code reloads live while the game is running',
              '<code>lumalink test</code> runs your test blocks in the game, hidden and silent',
              '<code>lumalink run</code> imports the mod into the installed game and starts it',
            ])}
            ${group('Updates and converting', [
              'Turns Riivolution mods and texture packs into <code>.luma</code> files',
              'Checks for new releases by itself, and only runs an update signed with the release key',
              '<code>lumalink update</code> installs the newest version right away',
            ])}
          </div>

          ${table('Commands', ['Command', 'What it does'], [
            ['<code>lumalink new</code>', 'Starts a mod: <code>luma.json</code> and an empty base layer'],
            ['<code>lumalink build</code>', 'Builds the mod\'s LumaScript and C for every platform'],
            ['<code>lumalink check</code>', 'Lists every problem with its code, file and line'],
            ['<code>lumalink pack</code>', 'Writes the <code>.luma</code> once every rule passes'],
            ['<code>lumalink run</code>', 'Imports the mod into the installed game and starts it'],
            ['<code>lumalink test</code>', 'Builds the mod and runs its tests in the game'],
          ])}

          ${table('Platforms', ['System', 'Supported'], [
            ['Windows', 'x64 and ARM64'],
            ['Linux', 'x86-64 or ARM64, glibc 2.35 or later'],
            ['macOS', 'Apple silicon or Intel'],
          ])}`;
}

function supportPanel() {
  return `          <div class="dialog">
            <div class="pane-title">${px('heart')}<span>Support keepvaibin</span></div>
            <div class="dialog-body">
              <div class="dialog-main">
                ${px('heart', 32, 'dialog-icon')}
                <div class="doc">
                  <h1>Support keepvaibin</h1>
                  <p>Everything I make is open source and free, and it's going to stay that way. Nothing I make is ever going to be locked behind a paywall.</p>
                  <p>If you like what I'm doing and want to chip in, you can leave a tip on Ko-fi. It's completely optional! Tips go toward coffee, snacks (okay, mostly Taco Bell) and the time I spend on open source stuff in general.</p>
                  <p>And if you can't or don't want to, that's totally fine. Using the stuff I make, reporting bugs and telling people about it helps a ton too.</p>
                  <p>Thank you!</p>
                </div>
              </div>
              <div class="btnrow btnrow-end">
                <a class="btn btn-default" href="${links.kofi}">${px('coffee')}<span>Tip on Ko-fi</span></a>
                <a class="btn" href="/">Back to Home</a>
              </div>
            </div>
          </div>`;
}

function notFoundPanel() {
  return `          <div class="dialog dialog-small">
            <div class="pane-title">${px('error')}<span>Error</span></div>
            <div class="dialog-body">
              <div class="dialog-main">
                ${px('error', 32, 'dialog-icon')}
                <div class="doc">
                  <h1>Page not found</h1>
                  <p>keepvaibin.com can't find <code id="missing-path">that page</code>. It might have moved, or the link has a typo.</p>
                  <p>Click "Fix" to go back home.</p>
                </div>
              </div>
              <div class="btnrow btnrow-end">
                <a class="btn btn-default" href="/">Fix</a>
              </div>
            </div>
          </div>`;
}

// ---------- assets ----------

function readAsset(name) {
  return readFileSync(join(ROOT, 'src', name), 'utf8');
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}

const css = minifyCss(readAsset('site.css'));
const js = readAsset('app.js');
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);
const ASSET_VERSION = { css: hash(css), js: hash(js) };

// ---------- write ----------

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
cpSync(join(ROOT, 'public'), DIST, { recursive: true });

writeFileSync(join(DIST, 'assets/site.css'), css);
writeFileSync(join(DIST, 'assets/app.js'), js);
for (const n of ['computer', 'heart', 'error']) {
  writeFileSync(join(DIST, `assets/icons/${n}.svg`), standaloneIcon(n));
}

const PAGES = [
  {
    file: 'index.html',
    route: '/',
    tab: 'home',
    title: 'keepvaibin',
    description: site.description,
    appTitle: 'keepvaibin',
    appIcon: ICON.home,
    favicon: ICON.home,
    panel: homePanel(),
  },
  {
    file: 'nebula/index.html',
    route: '/nebula/',
    tab: 'nebula',
    title: 'Nebula | keepvaibin',
    description:
      'Nebula is an unofficial native PC port of Super Mario Galaxy for Windows, Linux, macOS and Android, with its own renderer and mod support.',
    appTitle: 'Nebula',
    appIcon: ICON.nebulaLight,
    favicon: ICON.nebulaDark,
    ogImage: '/assets/icons/nebula-1024.png',
    panel: nebulaPanel(),
  },
  {
    file: 'lumalink/index.html',
    route: '/lumalink/',
    tab: 'lumalink',
    title: 'LumaLink | keepvaibin',
    description: 'LumaLink makes, checks, builds and packs mods for Nebula. For Windows, Linux and macOS.',
    appTitle: 'LumaLink',
    appIcon: ICON.luma,
    favicon: ICON.luma,
    ogImage: '/assets/icons/lumalink-512.png',
    panel: lumalinkPanel(),
  },
  {
    file: 'donate/index.html',
    route: '/donate/',
    tab: 'support',
    title: 'Support keepvaibin',
    description: "Everything I make is open source and free. If you'd like to leave a tip, you can do that here.",
    appTitle: 'Support keepvaibin',
    appIcon: ICON.support,
    favicon: ICON.support,
    panel: supportPanel(),
  },
  {
    file: '404.html',
    route: '/404.html',
    tab: null,
    noindex: true,
    title: 'Page not found | keepvaibin',
    description: "That page doesn't exist.",
    appTitle: 'Error',
    appIcon: ICON.error,
    favicon: ICON.error,
    address: 'keepvaibin.com',
    panel: notFoundPanel(),
  },
];

for (const p of PAGES) {
  const out = join(DIST, p.file);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, shell(p));
}

writeFileSync(join(DIST, 'CNAME'), 'keepvaibin.com\n');
writeFileSync(join(DIST, '.nojekyll'), '');
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    PAGES.filter((p) => !p.noindex)
      .map((p) => `  <url><loc>${site.url}${p.route}</loc></url>`)
      .join('\n') +
    `\n</urlset>\n`,
);

// ---------- check every local link and image ----------

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const problems = [];
const resolves = (path) => {
  const p = join(DIST, decodeURIComponent(path));
  if (path.endsWith('/')) return existsSync(join(p, 'index.html'));
  return existsSync(p) && (statSync(p).isFile() || existsSync(join(p, 'index.html')));
};

for (const file of walk(DIST).filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(file, 'utf8');
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const ref = m[1];
    if (/^(https?:|mailto:|#)/.test(ref)) continue;
    if (!ref.startsWith('/')) {
      problems.push(`${file}: relative link ${ref} (use a path starting with /)`);
      continue;
    }
    const path = ref.split(/[?#]/)[0];
    if (!resolves(path)) problems.push(`${file}: broken link ${ref}`);
  }
  for (const m of html.matchAll(/href="#px-([\w-]+)"/g)) {
    if (!ICONS[m[1]]) problems.push(`${file}: missing icon ${m[1]}`);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(1);
console.log(`Built ${PAGES.length} pages into dist/ (css ${kb(css)} KB, js ${kb(js)} KB). All local links resolve.`);
