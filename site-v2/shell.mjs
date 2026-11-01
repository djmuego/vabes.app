/* Vabes site v2 — shared shell: head, navigation, footer, page layout and owl guides. */
import fs from 'node:fs';
const registry=JSON.parse(fs.readFileSync(new URL('../brand/agents/team-registry-v01.json',import.meta.url),'utf8'));
const named=id=>registry.characters.find(c=>c.identityId===id);
export const esc = v => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const url = (lang, route = '') => (lang === 'ru' ? '/ru/' : '/') + route;
export const tx = (lang, en, ru) => (lang === 'ru' ? ru : en);

/* Three site companions. Ids match the app appearance ids. */
export const OWLS = {
  sofa: { art: 'natural', en: named('vabes').nameEn, ru: named('vabes').nameRu },
  cybra: { art: 'robot', en: named('ada').nameEn, ru: named('ada').nameRu },
  perla: { art: 'hologram', en: named('evi').nameEn, ru: named('evi').nameRu }
};

const NAV = [
  ['features/', 'Features', 'Возможности'],
  ['start/', 'Get started', 'Как начать'],
  ['method/', 'Method', 'Методика'],
  ['pricing/', 'Pricing', 'Тарифы'],
  ['journal/', 'Journal', 'Блог'],
  ['help/', 'Help', 'Помощь']
];

export const logo = (cls = '') => `<svg class="logo ${cls}" viewBox="0 0 372 64" role="img" aria-label="vabes.app"><path fill="currentColor" fill-rule="evenodd" d="M8 8 L19 13 Q32 8 45 13 L56 8 L52 25 C58 41 49 56 32 60 C15 56 6 41 12 25 Z M30.5 29 A8.5 8.5 0 1 0 13.5 29 A8.5 8.5 0 1 0 30.5 29 Z M50.5 29 A8.5 8.5 0 1 0 33.5 29 A8.5 8.5 0 1 0 50.5 29 Z M25.6 29 A3.6 3.6 0 1 0 18.4 29 A3.6 3.6 0 1 0 25.6 29 Z M45.6 29 A3.6 3.6 0 1 0 38.4 29 A3.6 3.6 0 1 0 45.6 29 Z M28.5 40 L35.5 40 L32 46 Z"/><g transform="translate(87 11) scale(1.2)"><g fill="none" stroke="currentColor" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12 11 33 20 12M51 23C51 7 30 7 30 23S51 39 51 23M51 12V33M66 1V33M66 23C66 7 86 7 86 23S66 39 66 23M99 23H119C119 7 97 7 97 23S113 39 118 31M147 15C141 8 126 10 126 17C126 25 148 20 148 28C148 38 131 38 125 31"/></g></g><circle cx="274" cy="49" r="3.6" fill="#e6b450"/><text x="282" y="52" font-family="Inter, Segoe UI, system-ui, sans-serif" font-size="34" font-weight="600" letter-spacing="-0.5" fill="#e6b450">app</text></svg>`;

const ICON = {
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.3 5.3l1.4 1.4m10.6 10.6 1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  ext: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16 16 8m-7 0h7v7"/></svg>',
  mac: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5V17.5M15 6.5V17.5M9 9H15M9 15H15M9 9A2.5 2.5 0 1 1 6.5 6.5 2.5 2.5 0 0 1 9 9ZM15 9A2.5 2.5 0 1 0 17.5 6.5 2.5 2.5 0 0 0 15 9ZM9 15A2.5 2.5 0 1 0 6.5 17.5 2.5 2.5 0 0 0 9 15ZM15 15A2.5 2.5 0 1 1 17.5 17.5 2.5 2.5 0 0 1 15 15Z"/></svg>',
  windows: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5 10.5 4.5v7H3zM12 4.3 21 3v8.5h-9zM3 12.5h7.5v7L3 18.5zM12 12.5h9V21l-9-1.3z" fill="currentColor" stroke="none"/></svg>'
};
export const icon = name => ICON[name] || '';
/* macOS build is distributed through the WebMoon account (product page / cabinet). */
export const macUrl = lang => 'https://admin.webmoon.pro/register?lang=' + lang + '&product=vabes&platform=macos';

/* Small animated companion with a caption bubble that points into its block. */
export function guide(id, lang, { en = '', ru = '', side = 'right', size = 'md', look = 0, gesture = 'auto' } = {}) {
  const o = OWLS[id];
  const line = tx(lang, en, ru);
  return `<figure class="guide guide--${side} guide--${size}" data-guide="${id}">
<button class="guide-owl" type="button" data-owl="${o.art}" data-owl-id="${id}" data-look="${look}" data-gesture="${gesture}" aria-label="${esc(tx(lang, `${o.en}: say hello`, `${o.ru}: поздороваться`))}"></button>
${line ? `<figcaption class="guide-bubble"><b>${esc(tx(lang, o.en, o.ru))}</b><span>${esc(line)}</span></figcaption>` : ''}
</figure>`;
}

export function header(route, lang) {
  const links = NAV.map(([r, en, ru]) => {
    const cur = route === r || (r === 'journal/' && route.startsWith('journal/'));
    return `<a href="${url(lang, r)}"${cur ? ' aria-current="page"' : ''}>${tx(lang, en, ru)}</a>`;
  }).join('');
  return `<a class="skip" href="#main">${tx(lang, 'Skip to content', 'Перейти к содержимому')}</a>
<header class="nav" data-nav>
 <div class="nav-inner">
  <a class="nav-brand" href="${url(lang)}" aria-label="Vabes — ${tx(lang, 'home', 'главная')}">${logo()}</a>
  <nav class="nav-links" id="nav-links" aria-label="${tx(lang, 'Main navigation', 'Главное меню')}">${links}
   <div class="nav-mobile-extra"><a href="https://admin.webmoon.pro/">${tx(lang, 'Log in', 'Войти')}</a><a class="btn btn-primary" href="${url(lang, 'start/')}#download">${tx(lang, 'Download Vabes', 'Скачать Vabes')}</a></div>
  </nav>
  <div class="nav-tools">
   <div class="lang-switch" role="group" aria-label="${tx(lang, 'Language', 'Язык')}"><a href="${url('en', route)}" lang="en" hreflang="en" data-locale="en"${lang === 'en' ? ' aria-current="true"' : ''}>EN</a><a href="${url('ru', route)}" lang="ru" hreflang="ru" data-locale="ru"${lang === 'ru' ? ' aria-current="true"' : ''}>RU</a></div>
   <button class="icon-btn" type="button" data-theme-toggle aria-label="${tx(lang, 'Switch color theme', 'Сменить тему')}"><span class="i-sun">${ICON.sun}</span><span class="i-moon">${ICON.moon}</span></button>
   <a class="nav-login" href="https://admin.webmoon.pro/">${tx(lang, 'Log in', 'Войти')}</a>
   <a class="btn btn-primary btn-sm nav-cta" href="${url(lang, 'start/')}#download">${tx(lang, 'Download', 'Скачать')}</a>
   <button class="icon-btn nav-burger" type="button" data-menu aria-expanded="false" aria-controls="nav-links" aria-label="${tx(lang, 'Menu', 'Меню')}"><i></i><i></i></button>
  </div>
 </div>
</header>`;
}

export function footer(lang) {
  const col = (title, items) => `<div class="foot-col"><p>${title}</p>${items.map(([r, en, ru, ext]) => `<a href="${ext ? r : url(lang, r)}">${tx(lang, en, ru)}${ext ? ' ↗' : ''}</a>`).join('')}</div>`;
  return `<footer class="footer">
 <div class="wrap footer-grid">
  <div class="foot-brand">${logo()}<p>${tx(lang, 'Agents build. The owl keeps watch. You decide.', 'Агенты строят. Сова следит. Решаете вы.')}</p><a class="family" href="https://webmoon.pro">${tx(lang, 'A WebMoon Pro product', 'Продукт экосистемы WebMoon Pro')} ↗</a></div>
  ${col(tx(lang, 'Product', 'Продукт'), [['features/', 'Features', 'Возможности'], ['assistant/#character', 'The owl team', 'Команда сов'], ['pricing/', 'Pricing', 'Тарифы'], ['start/', 'Get started', 'Как начать']])}
  ${col(tx(lang, 'Learn', 'Узнать'), [['method/', 'Method', 'Методика'], ['journal/', 'Journal', 'Блог'], ['examples/tennis-app/', 'Example project', 'Пример проекта'], ['help/', 'Help', 'Помощь']])}
  ${col(tx(lang, 'Company', 'Компания'), [['about/', 'About', 'О продукте'], ['privacy/', 'Data & privacy', 'Данные и приватность'], ['terms/', 'Release terms', 'Условия выпуска'], ['https://admin.webmoon.pro/', 'WebMoon account', 'Кабинет WebMoon', 1]])}
 </div>
 <div class="wrap footer-bottom"><span>© 2026–2027 WebMoon Pro · Vabes</span><span>${tx(lang, 'Local by design · Windows first', 'Локально по умолчанию · сначала Windows')}</span></div>
</footer>
<div class="dock" data-dock hidden>
 <div class="dock-menu" data-dock-menu hidden>
  <p>${tx(lang, 'Where to next?', 'Куда дальше?')}</p>
  <a href="${url(lang, 'features/')}">${tx(lang, 'What Vabes can do', 'Что умеет Vabes')}</a>
  <a href="${url(lang, 'start/')}">${tx(lang, 'How to start', 'Как начать')}</a>
  <a href="${url(lang, 'pricing/')}">${tx(lang, 'Pricing', 'Тарифы')}</a>
  <a href="${url(lang, 'assistant/')}">${tx(lang, 'Meet Sofa', 'Познакомиться с Софой')}</a>
 </div>
 <button class="dock-owl" type="button" data-owl="natural" data-owl-id="sofa" data-owl-still data-dock-toggle aria-expanded="false" aria-label="${tx(lang, 'Sofa — quick navigation', 'Софа — быстрая навигация')}"></button>
</div>`;
}

/* Inner page hero: text left, visual + companion right. */
export function pageMain({ eyebrow, heading, lead, body, visual = '', owl = 'sofa', owlLine = null, wide = false }, lang) {
  const gl = owlLine || { en: 'Ask me anything on this page.', ru: 'Я рядом, если что-то непонятно.' };
  return `<main id="main" class="page">
<section class="page-hero wrap">
 <div class="page-hero-copy reveal">
  <p class="eyebrow">${esc(eyebrow)}</p>
  <h1>${esc(heading)}</h1>
  <p class="lead">${esc(lead)}</p>
 </div>
 <div class="page-hero-visual reveal">${visual}${guide(owl, lang, { ...gl, side: 'left', size: 'md', look: -0.5 })}</div>
</section>
<div class="page-body wrap${wide ? ' page-body--wide' : ''}">${body}</div>
</main>`;
}

export function document({ route, lang, title, description, main, article = null, page = 'inner', engine = false }) {
  title = String(title).replace(/\s*[—–-]\s*Vabes$/iu, '');
  const full = (route ? title + ' — ' : '') + 'Vabes — ' + tx(lang, 'from idea to outcome', 'от замысла к результату');
  const canonical = 'https://vabes.app' + url(lang, route);
  const og = 'https://vabes.app/assets/social-preview-' + lang + '.png';
  const schema = article ? { '@context': 'https://schema.org', '@type': 'Article', headline: article.title[lang], datePublished: article.published, dateModified: article.updated, author: { '@type': 'Organization', name: article.author[lang] }, publisher: { '@type': 'Organization', name: 'Vabes' }, mainEntityOfPage: canonical } : null;
  return `<!doctype html>
<html lang="${lang}" data-theme="dark" class="no-js">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(full)}</title><meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0b0c0f">
<link rel="canonical" href="${canonical}"><link rel="alternate" hreflang="en" href="https://vabes.app${url('en', route)}"><link rel="alternate" hreflang="ru" href="https://vabes.app${url('ru', route)}"><link rel="alternate" hreflang="x-default" href="https://vabes.app${url('en', route)}">
<meta property="og:type" content="${article ? 'article' : 'website'}"><meta property="og:site_name" content="Vabes"><meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${canonical}"><meta property="og:locale" content="${lang === 'ru' ? 'ru_RU' : 'en_US'}"><meta property="og:image" content="${og}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${og}">
<link rel="icon" href="/assets/mark.svg" type="image/svg+xml">
<link rel="preload" href="/assets/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/v2.css">
${engine?'<link rel="stylesheet" href="/companion-picker.css">':''}
<script src="/theme-init.js"></script>
${schema ? `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>` : ''}
${engine ? '<script src="/assets/mascot/natural-art.js" defer></script><script src="/assets/mascot/natural-owl.js" defer></script><script src="/assets/mascot/theme-art.js" defer></script><script src="/assets/mascot/theme-motion.js" defer></script><script src="/assets/mascot/team-art.js" defer></script><script src="/assets/team/registry-global.js" defer></script><script src="/assets/mascot/character-greetings.js" defer></script><script src="/team-atelier.js" defer></script>' : ''}
<script src="/assets/owls.js" defer></script>
<script src="/v2.js" defer></script>
</head>
<body data-page="${page}" data-route="${route || 'home'}">
<div class="bg-sky" aria-hidden="true"></div>
${header(route, lang)}
${main}
${footer(lang)}
</body>
</html>`;
}

export function journalMeta(entry, lang) {
  return `<p class="article-meta"><span>${esc(entry.author[lang])}</span><span>${tx(lang, 'Published', 'Опубликовано')} <time datetime="${entry.published}">${entry.published}</time></span><span>${tx(lang, 'Updated', 'Обновлено')} <time datetime="${entry.updated}">${entry.updated}</time></span></p>`;
}
