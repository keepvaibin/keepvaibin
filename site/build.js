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
  home: '/assets/icons/keepvaibin-32.png',
  support: '/assets/icons/heart.svg',
  error: '/assets/icons/error.svg',
  nebulaDark: '/assets/icons/nebula-icon-dark.svg',
  nebulaLight: '/assets/icons/nebula-icon-light.svg',
  luma: '/assets/icons/lumalink.svg',
};

const img = (src, size, cls = '', alt = '') =>
  `<img src="${src}" width="${size}" height="${size}" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''} decoding="async">`;

const btn = (href, label, icon = '', cls = 'btn') =>
  `<a class="${cls}" href="${esc(href)}">${icon}<span>${label}</span></a>`;

// Adds ?v=<hash of the file> to a file from public/, so a changed picture isn't stuck in browser caches.
function bust(path) {
  const file = join(ROOT, 'public', path);
  return existsSync(file) ? `${path}?v=${createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 10)}` : path;
}

const avatar = (size, cls) => (profile.avatar ? img(bust(profile.avatar), size, `avatar ${cls}`) : px('user', size, `avatar ${cls}`));

// Minimize, maximize and close. They press like the real thing but don't do anything.
const TB_BUTTONS = `<span class="tb-btns" aria-hidden="true"><button type="button" class="tb-btn" tabindex="-1"><svg width="8" height="7" viewBox="0 0 8 7"><path d="M1 5h6v2H1z"/></svg></button><button type="button" class="tb-btn" tabindex="-1"><svg width="9" height="9" viewBox="0 0 9 9"><path d="M0 0h9v9H0zM1 2v6h7V2z" fill-rule="evenodd"/></svg></button><button type="button" class="tb-btn tb-close" tabindex="-1"><svg width="8" height="7" viewBox="0 0 8 7"><path d="M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v1h1v1h1v1h1v1H6V6H5V5H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0z"/></svg></button></span>`;

// A classic window. With `heading` the title is a real heading; otherwise it's a label.
function win({ title, icon, body, heading = null, cls = '', bodyCls = '' }) {
  const tag = heading || 'span';
  const label = heading ? '' : ` aria-label="${esc(title)}"`;
  return `<section class="win${cls ? ' ' + cls : ''}"${label}>
            <div class="win-title">${icon}<${tag} class="win-name">${title}</${tag}>${TB_BUTTONS}</div>
            <div class="win-body${bodyCls ? ' ' + bodyCls : ''}">
${body}
            </div>
          </section>`;
}

// ---------- shared chrome ----------

const NAV = [
  { id: 'home', href: '/', label: 'Home', icon: () => px('computer') },
  { id: 'nebula', href: '/nebula/', label: 'Nebula', icon: () => img(ICON.nebulaDark, 16) },
  { id: 'lumalink', href: '/lumalink/', label: 'LumaLink', icon: () => img(ICON.luma, 16) },
  { id: 'support', href: '/donate/', label: 'Support', icon: () => px('heart') },
];

const MENU_ICON = `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2 3h12v2H2zM2 7h12v2H2zM2 11h12v2H2z"/></svg>`;

function shell(p) {
  const nav = NAV.map(
    (n) =>
      `<li><a class="navbtn" href="${n.href}"${n.id === p.nav ? ' aria-current="page"' : ''}>${n.icon()}<span>${n.label}</span></a></li>`,
  ).join('\n            ');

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
<meta name="theme-color" content="#c0c0c0">
<meta name="color-scheme" content="light">
<meta property="og:type" content="website">
<meta property="og:site_name" content="keepvaibin">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogImage}">
<meta name="twitter:card" content="${p.ogImage ? 'summary' : 'summary_large_image'}">
<link rel="icon" href="${bust(p.favicon)}" type="${p.favicon.endsWith('.png') ? 'image/png' : 'image/svg+xml'}">
<link rel="apple-touch-icon" href="${bust('/apple-touch-icon.png')}">
<link rel="stylesheet" href="/assets/site.css?v=${ASSET_VERSION.css}">
<script>document.documentElement.classList.add('js')</script>
<script src="/assets/app.js?v=${ASSET_VERSION.js}" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${sprite}
<header class="topbar">
  <div class="container topbar-inner">
    <a class="brand" href="/">${avatar(40, 'avatar-sm')}<span>${esc(profile.name)}</span></a>
    <button class="btn menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">${MENU_ICON}<span>Menu</span></button>
    <nav id="site-nav" class="sitenav" aria-label="Main">
      <ul>
            ${nav}
      </ul>
    </nav>
  </div>
</header>
<main id="main" class="page" tabindex="-1">
  <div class="container stack">
${p.content}
  </div>
</main>
<footer class="footer">
  <div class="container footer-inner">
    <p class="status">&copy; ${YEAR} keepvaibin</p>
    <ul class="footer-links">
      <li><a href="${links.github}" rel="me">${px('terminal')}<span>GitHub</span></a></li>
      <li><a href="${links.discord}">${px('chat')}<span>Discord</span></a></li>
      <li><a href="/donate/">${px('heart')}<span>Support</span></a></li>
    </ul>
  </div>
</footer>
</body>
</html>
`;
}

// ---------- page content ----------

const platformBadges = (list) =>
  `<ul class="badges" aria-label="Platforms">${list.map((x) => `<li>${x}</li>`).join('')}</ul>`;

const nebulaArt = `<div class="banner"><div class="art art-nebula" aria-hidden="true">
                <span class="stars"></span><span class="stars stars-2"></span>
                <span class="orbit"></span><span class="orbit orbit-2"></span>
                <span class="emblem-wrap">${img(ICON.nebulaLight, 160, 'emblem')}<span class="wordmark">NEBULA</span></span>
              </div></div>`;

const lumaArt = `<div class="banner"><div class="art art-luma" aria-hidden="true">
                ${img(ICON.luma, 160, 'luma-icon')}
                <span class="mini-win">
                  <span class="mini-title">lumalink</span>
                  <span class="mini-term"><span class="pr">&gt;</span> lumalink build my-mod
<span class="pr">&gt;</span> lumalink check my-mod
<span class="pr">&gt;</span> lumalink pack my-mod
<span class="pr">&gt;</span> lumalink run my-mod.luma
<span class="pr">&gt;</span> <span class="cursor">_</span></span>
                </span>
              </div></div>`;

function homeContent() {
  const bio = profile.bio.map((para) => `<p>${esc(para)}</p>`).join('\n                ');

  const hero = win({
    title: esc(profile.name),
    icon: px('computer'),
    cls: 'hero-win',
    body: `              <div class="hero">
                ${avatar(88, 'avatar-lg')}
                <div class="hero-text">
                  <h1>${esc(profile.greeting)}</h1>
                  <p class="lead">${esc(profile.tagline)}</p>
                  <div class="bio">
                ${bio}
                  </div>
                  <ul class="textlinks">
                    <li><a href="${links.github}" rel="me">${px('terminal')}<span>GitHub</span></a></li>
                    <li><a href="${links.discord}">${px('chat')}<span>Discord</span></a></li>
                    <li><a href="${links.youtube}" rel="me">${px('play')}<span>YouTube</span></a></li>
                  </ul>
                </div>
              </div>`,
  });

  const nebula = win({
    title: 'Nebula',
    heading: 'h3',
    icon: img(ICON.nebulaLight, 16),
    cls: 'card',
    body: `              ${nebulaArt}
              <p class="card-sub">Native PC port of Super Mario Galaxy for the Wii, with a fully reconstructed renderer, sound engine and full mod support.</p>
              ${platformBadges(['Windows', 'Linux', 'macOS', 'Android'])}
              <div class="btnrow">
                <a class="btn btn-default" href="/nebula/">Open Nebula</a>
                ${btn(links.nebulaSite, 'Website', px('globe'))}
                ${btn(links.nebulaRepo, 'GitHub', px('terminal'))}
              </div>`,
  });

  const luma = win({
    title: 'LumaLink',
    heading: 'h3',
    icon: img(ICON.luma, 16),
    cls: 'card',
    body: `              ${lumaArt}
              <p class="card-sub">The modding tool for Nebula, allowing you to create new mods or convert existing ones.</p>
              ${platformBadges(['Windows', 'Linux', 'macOS'])}
              <div class="btnrow">
                <a class="btn btn-default" href="/lumalink/">Open LumaLink</a>
                ${btn(links.moddingDocs, 'Docs', px('book'))}
                ${btn(links.lumalinkRepo, 'GitHub', px('terminal'))}
              </div>`,
  });

  return `          ${hero}

          <section class="section" id="projects" aria-labelledby="projects-title">
            <div class="section-head">
              <h2 id="projects-title">${px('folder', 24)}<span>Projects</span></h2>
              <span class="count">2 object(s)</span>
            </div>
            <div class="cards">
          ${nebula}
          ${luma}
            </div>
          </section>`;
}

const list = (items) => `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const group = (title, items) => `<section class="group"><h3>${title}</h3>${list(items)}</section>`;

function table(head, rows) {
  return `<div class="listview">
              <table>
                <thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
                <tbody>
                  ${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('\n                  ')}
                </tbody>
              </table>
            </div>`;
}

function appHero({ name, icon, titleIcon, sub, buttons }) {
  return win({
    title: name,
    icon: img(titleIcon, 16),
    body: `              <div class="apphero">
                ${img(icon, 96, 'apphero-icon')}
                <div>
                  <h1>${name}</h1>
                  <p class="lead">${sub}</p>
                  <div class="btnrow">
                    ${buttons}
                  </div>
                </div>
              </div>`,
  });
}

function nebulaContent() {
  return `          ${appHero({
    name: 'Nebula',
    icon: ICON.nebulaDark,
    titleIcon: ICON.nebulaLight,
    sub: 'Unofficial native PC port for Windows, Linux, macOS and Android',
    buttons: [
      btn(links.nebulaReleases, 'Download', px('download'), 'btn btn-default'),
      btn(links.nebulaSite, 'Website', px('globe')),
      btn(links.nebulaRepo, 'GitHub', px('terminal')),
    ].join('\n                    '),
  })}

          ${win({
            title: 'About Nebula',
            heading: 'h2',
            icon: px('book'),
            bodyCls: 'paper doc',
            body: `              <p>Nebula is an unofficial native PC port of Super Mario Galaxy. It's built on the <a href="https://github.com/SMGCommunity/Petari">Petari</a> decompilation, and I've replaced every console-era part of the engine (graphics, audio, loading, UI, particles, input and saves) with native ones, so that every system is not reliant on older code or logic, and doesn't have to emulate or even translate anything. The gameplay, physics and 60 Hz game logic stay exactly the same as well.</p>
              <p>The biggest change is to the renderer. For example, the game used to write a long stream of Wii GPU commands during every frame, and Nebula (as well as other projects based on Petari) had to decode all of it again on the PC side every frame. Now, the game builds a list of real objects (meshes, materials, matrices, lights) and the renderer just goes across that list. That's one of the reasons that features like frame interpolation, DLSS and frame generation depend upon entirely.</p>
              <p><strong>MAJOR DISCLAIMER:</strong> You will need your own copy of the game. Nebula will not include it and will never include it, and this project isn't affiliated with or endorsed by Nintendo.</p>
              <p>Questions or bug reports? Join the <a href="${links.discord}">Discord</a>!</p>
              <p class="note">Nebula icon by <a href="https://github.com/laihco">laihco</a>. The original, clean decompiled source code comes from the <a href="https://github.com/SMGCommunity/Petari">Petari</a> decompilation by SMGCommunity.</p>`,
          })}

          ${win({
            title: 'Features',
            heading: 'h2',
            icon: px('folder'),
            body: `              <div class="groups">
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
                  "A native floating-point audio mixer at your sound device's own sample rate",
                  'Signed distance field fonts, so text stays sharp even at 4K',
                  'Setup reads your disc once. Nothing gets compiled on your computer',
                  "Saves are written safely, so a crash mid-save can't corrupt them",
                  'Portable installs and signed updates',
                ])}
                ${group('Mods (LumaCore)', [
                  "Mods can hook the game's own functions and add objects, stages, music, menus and more",
                  "Mod code is real native code, so there's no interpreter slowing it down",
                  'One <code>.luma</code> file works on every platform and every disc',
                  'Saves, files and network access sit behind permissions the player grants',
                  'You make them with <a href="/lumalink/">LumaLink</a>',
                ])}
              </div>`,
          })}

          ${win({
            title: 'Platforms',
            heading: 'h2',
            icon: px('computer'),
            body: `            ${table(['System', 'Versions', 'Renderer'], [
              ['Windows', '7 SP1 to 11', 'Direct3D 12, Direct3D 11, Vulkan'],
              ['Linux', 'x86-64 and ARM64', 'Vulkan'],
              ['macOS', '12 or later, Apple silicon and Intel', 'Metal'],
              ['Android', '8 or later', 'Vulkan'],
            ])}`,
          })}`;
}

function lumalinkContent() {
  return `          ${appHero({
    name: 'LumaLink',
    icon: ICON.luma,
    titleIcon: ICON.luma,
    sub: 'Mod workbench for Nebula on Windows, Linux and macOS',
    buttons: [
      btn(links.lumalinkReleases, 'Download', px('download'), 'btn btn-default'),
      btn(links.moddingDocs, 'Modding docs', px('book')),
      btn(links.lumalinkRepo, 'GitHub', px('terminal')),
    ].join('\n                    '),
  })}

          ${win({
            title: 'About LumaLink',
            heading: 'h2',
            icon: px('book'),
            bodyCls: 'paper doc',
            body: `              <p>LumaLink makes, checks, builds and packs mods for <a href="/nebula/">Nebula</a> (<code>.luma</code> files). It checks your mod with the game's own validator, so the only format that is compatible is with Nebula.</p>
              <p>During setup, LumaLink will install everything you need, the compiler included, just for your local account. You don't even need Nebula installed to build, check and pack mods!</p>`,
          })}

          ${win({
            title: 'Features',
            heading: 'h2',
            icon: px('folder'),
            body: `              <div class="groups">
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
                  "Hit Play in Nebula and your mod's code reloads live while the game is running",
                  '<code>lumalink test</code> runs your test blocks in the game, hidden and silent',
                  '<code>lumalink run</code> imports the mod into the installed game and starts it',
                ])}
                ${group('Updates and converting', [
                  'Turns Riivolution mods and texture packs into <code>.luma</code> files',
                  'Checks for new releases by itself, and only runs an update signed with the release key',
                  '<code>lumalink update</code> installs the newest version right away',
                ])}
              </div>`,
          })}

          ${win({
            title: 'Commands',
            heading: 'h2',
            icon: px('terminal'),
            body: `            ${table(['Command', 'What it does'], [
              ['<code>lumalink new</code>', 'Starts a mod: <code>luma.json</code> and an empty base layer'],
              ['<code>lumalink build</code>', "Builds the mod's LumaScript and C for every platform"],
              ['<code>lumalink check</code>', 'Lists every problem with its code, file and line'],
              ['<code>lumalink pack</code>', 'Writes the <code>.luma</code> once every rule passes'],
              ['<code>lumalink run</code>', 'Imports the mod into the installed game and starts it'],
              ['<code>lumalink test</code>', 'Builds the mod and runs its tests in the game'],
            ])}`,
          })}

          ${win({
            title: 'Platforms',
            heading: 'h2',
            icon: px('computer'),
            body: `            ${table(['System', 'Supported'], [
              ['Windows', 'x64 and ARM64'],
              ['Linux', 'x86-64 or ARM64, glibc 2.35 or later'],
              ['macOS', 'Apple silicon or Intel'],
            ])}`,
          })}`;
}

function dialog({ title, icon, iconName, h1, paras, buttons, small = false }) {
  return `          <div class="dialog-page">
          ${win({
            title,
            icon,
            cls: `dialog${small ? ' dialog-small' : ''}`,
            body: `              <div class="dialog-main">
                ${px(iconName, 32, 'dialog-icon')}
                <div class="doc">
                  <h1>${h1}</h1>
                  ${paras.join('\n                  ')}
                </div>
              </div>
              <div class="btnrow btnrow-end">
                ${buttons}
              </div>`,
          })}
          </div>`;
}

function supportContent() {
  return dialog({
    title: 'Support keepvaibin',
    icon: px('heart'),
    iconName: 'heart',
    h1: 'Support keepvaibin',
    paras: [
      "<p>Everything I make is open source and free, and it's going to stay that way. Nothing I make is ever going to be locked behind a paywall.</p>",
      "<p>If you like what I'm doing and want to chip in, you can leave a tip on Ko-fi. It's completely optional! Tips go toward coffee, snacks (okay, mostly Taco Bell) and the time I spend on these projects in general.</p>",
      "<p>And if you can't or don't want to, that's totally fine. Using the stuff I make, reporting bugs and telling people about it helps a ton too.</p>",
      '<p>Thank you!</p>',
    ],
    buttons: `<a class="btn btn-default" href="${links.kofi}">${px('coffee')}<span>Tip on Ko-fi</span></a>
                <a class="btn" href="/">Back to Home</a>`,
  });
}

function notFoundContent() {
  return dialog({
    title: 'Error',
    icon: px('error'),
    iconName: 'error',
    small: true,
    h1: 'Page not found',
    paras: [
      '<p>keepvaibin.com can\'t find <code id="missing-path">that page</code>. It might have moved, or the link has a typo.</p>',
      '<p>Click "Fix" to go back home.</p>',
    ],
    buttons: '<a class="btn btn-default" href="/">Fix</a>',
  });
}

// ---------- assets ----------

const readAsset = (name) => readFileSync(join(ROOT, 'src', name), 'utf8');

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
    nav: 'home',
    title: 'keepvaibin',
    description: site.description,
    favicon: ICON.home,
    content: homeContent(),
  },
  {
    file: 'nebula/index.html',
    route: '/nebula/',
    nav: 'nebula',
    title: 'Nebula | keepvaibin',
    description:
      'Nebula is an unofficial native PC port of Super Mario Galaxy for Windows, Linux, macOS and Android, with its own renderer and mod support.',
    favicon: ICON.nebulaDark,
    ogImage: '/assets/icons/nebula-1024.png',
    content: nebulaContent(),
  },
  {
    file: 'lumalink/index.html',
    route: '/lumalink/',
    nav: 'lumalink',
    title: 'LumaLink | keepvaibin',
    description: 'LumaLink makes, checks, builds and packs mods for Nebula. For Windows, Linux and macOS.',
    favicon: ICON.luma,
    ogImage: '/assets/icons/lumalink-512.png',
    content: lumalinkContent(),
  },
  {
    file: 'donate/index.html',
    route: '/donate/',
    nav: 'support',
    title: 'Support keepvaibin',
    description: "Everything I make is open source and free. If you'd like to leave a tip, you can do that here.",
    favicon: ICON.support,
    content: supportContent(),
  },
  {
    file: '404.html',
    route: '/404.html',
    nav: null,
    noindex: true,
    title: 'Page not found | keepvaibin',
    description: "That page doesn't exist.",
    favicon: ICON.error,
    content: notFoundContent(),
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
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const ref = m[1];
    if (/^(https?:|mailto:)/.test(ref)) continue;
    if (ref.startsWith('#')) {
      if (!ref.startsWith('#px-') && !ids.has(ref.slice(1))) problems.push(`${file}: no element for ${ref}`);
      continue;
    }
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
