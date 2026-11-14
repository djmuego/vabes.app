/* Vabes site v2 — static EN/RU build. Reuses the canonical copy from ../site/content; replaces layout, styles and motion.
   Usage: node site-v2/build.mjs  →  site-v2/dist  (preview: node site-v2/preview.mjs) */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { document as page, pageMain, journalMeta, tx, url, esc } from './shell.mjs';
import { homeMain } from './home.mjs';
import { atelier } from './atelier.mjs';
import { exportTeamAssets } from '../site/content/team-picker.mjs';
import { contentRoutes, renderContentPage } from '../site/content/multipage.mjs';
import { journalEntries as archiveEntries, renderJournalArticle } from '../site/content/journal.mjs';
import { lessonEntries, renderLesson } from './journal-lessons.mjs';

const journalEntries = [...lessonEntries, ...archiveEntries];
import { assistantRoutes, renderAssistantPage } from '../site/content/assistant-pages.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(root, '..', 'site');
const out = path.join(root, 'dist');
const exists = p => fs.access(p).then(() => true, () => false);
const mascotSnapshot=process.env.VABES_SITE_MASCOT_SNAPSHOT?path.resolve(process.env.VABES_SITE_MASCOT_SNAPSHOT):null;
if(mascotSnapshot&&!mascotSnapshot.startsWith(path.resolve(root,'..')+path.sep))throw Error('Mascot snapshot must stay in the project');
const mascotSource=(relative,name)=>mascotSnapshot?path.join(mascotSnapshot,name):path.join(root,'..',relative);

const realRoot=await fs.realpath(root),realOut=await fs.realpath(out).catch(()=>out);
if(!realOut.startsWith(realRoot+path.sep)||path.resolve(out)!==path.resolve(root,'dist'))throw Error('Unsafe static output path');
await fs.rm(out, { recursive: true, force: true });
await fs.mkdir(path.join(out, 'assets'), { recursive: true });

/* 1. Static assets: fonts and brand marks from the current site, v2 visuals from site-v2/assets. */
for (const f of ['inter-cyrillic-wght-normal.woff2', 'inter-latin-wght-normal.woff2', 'jetbrains-mono-cyrillic-400-normal.woff2', 'jetbrains-mono-latin-400-normal.woff2', 'LICENSE.txt', 'mark.svg', 'logo.svg', 'social-preview-en.png', 'social-preview-ru.png'])
  await fs.copyFile(path.join(site, 'public', 'assets', f), path.join(out, 'assets', f));
await fs.cp(path.join(site, 'public', 'assets', 'interface'), path.join(out, 'assets', 'interface'), { recursive: true });
if (await exists(path.join(site, 'public', 'downloads'))) await fs.cp(path.join(site, 'public', 'downloads'), path.join(out, 'downloads'), { recursive: true });
await fs.cp(path.join(root, 'assets'), path.join(out, 'assets'), { recursive: true });
const teamExport=await exportTeamAssets(path.resolve(root,'..'),out);
await fs.writeFile(path.join(out,'assets/team/registry-global.js'),'/* Generated from the shared identity registry. */\nwindow.VabesSiteTeam='+JSON.stringify(teamExport.registry)+';\nwindow.VabesDisplayCharacterNames='+teamExport.displayNameSource+';\n');
for (const f of ['v2.css', 'v2.js', 'theme-init.js','team-atelier.js','companion-picker.css']) await fs.copyFile(path.join(root, 'src', f), path.join(out, f));

/* Site guides use the approved art and names from the same roster as the atelier. */
const guides = {};
for (const hero of teamExport.registry.characters) {
  const { id } = hero;
  const source = new URL(hero.art, 'https://vabes.app').pathname.slice(1);
  guides[id] = { art: await fs.readFile(path.join(out, source), 'utf8'), lines: { en: hero.greetingEn, ru: hero.greetingRu }, audio: Object.fromEntries(['en', 'ru'].map(lang => [lang, teamExport.registry.greetingAudio.clips[lang]?.[id] || ''])), color: hero.color };
}
await fs.writeFile(path.join(out, 'assets', 'owls.js'), '/* Generated from the shared character roster. */\nwindow.VabesSiteOwls=' + JSON.stringify(guides) + ';\n');

/* Real app mascot engine for the "Character" section (home + assistant). */
await fs.mkdir(path.join(out, 'assets', 'mascot'), { recursive: true });
for (const [from, to] of [['widget/owl-art.js', 'natural-art.js'], ['widget/vabes-owl.js', 'natural-owl.js'], ['app/mascot/theme-art.js', 'theme-art.js'], ['app/mascot/theme-motion.js', 'theme-motion.js'], ['app/mascot/team-art.js', 'team-art.js'], ['app/mascot/character-greetings.js', 'character-greetings.js'], ['app/mascot/hand-rig.js', 'hand-rig.js']])
  await fs.copyFile(to === 'hand-rig.js' ? path.join(root, '..', from) : mascotSource(from,to), path.join(out, 'assets', 'mascot', to));
if(!mascotSnapshot){const naturalSvg=await fs.readFile(path.join(root,'..','widget','owl-avatar.svg'),'utf8');await fs.writeFile(path.join(out,'assets','mascot','natural-art.js'),'/* Generated from canonical vector source. */\nwindow.VabesOwlArt='+JSON.stringify(naturalSvg)+';\n');}

/* 3. Cache-busting hashes. */
const hashed = ['v2.css', 'v2.js', 'theme-init.js', 'assets/owls.js', 'assets/mascot/natural-art.js', 'assets/mascot/natural-owl.js', 'assets/mascot/theme-art.js', 'assets/mascot/theme-motion.js'];
hashed.push('assets/mascot/hand-rig.js','companion-picker.css','assets/mascot/character-greetings.js','team-atelier.js','assets/mascot/team-art.js','assets/team/registry-global.js',...teamExport.assetPaths);
const hash = {};
for (const a of hashed) hash[a] = crypto.createHash('sha256').update(await fs.readFile(path.join(out, a))).digest('hex').slice(0, 10);

/* 4. Per-page visuals and companions. */
const art2 = (src, alt) => `<div class="art-card art-card--hero"><img src="${src}" width="1536" height="1024" alt="${esc(alt)}" decoding="async"></div>`;
const device = (lang, id) => `<figure class="device device--hero"><div class="device-bar" aria-hidden="true"><i></i><i></i><i></i><span>vabes</span></div><img src="/assets/interface/${id}-${lang}.webp" width="1440" height="960" alt="${tx(lang, 'Actual Vabes interface with fictional demo projects.', 'Настоящий интерфейс Vabes с вымышленными проектами.')}" decoding="async"></figure>`;
const idea = lang => art2('/assets/illustrations/idea-to-product-v1.webp', tx(lang, 'From an idea through a plan to a product.', 'От идеи через план к продукту.'));
const decision = lang => art2('/assets/illustrations/clear-decision-v1.webp', tx(lang, 'A clear decision point with its context.', 'Понятная точка решения с контекстом.'));
const PAGE = {
  'features/': { owl: 'cybra', visual: l => device(l, 'home'), line: { en: 'Here’s what works today — and what’s still in development.', ru: 'Здесь честно: что работает сейчас, а что ещё в разработке.' } },
  'start/': { owl: 'sofa', visual: idea, line: { en: 'Begin small: one loop, one result.', ru: 'Начнём с малого: один цикл, один результат.' } },
  'method/': { owl: 'perla', visual: idea, line: { en: 'Spec first — then the work.', ru: 'Сначала спека — потом работа.' } },
  'pricing/': { owl: 'sofa', visual: decision, line: { en: 'Your AI subscriptions stay yours.', ru: 'Ваши AI-подписки остаются вашими.' } },
  'help/': { owl: 'perla', visual: decision, line: { en: 'Can’t find an answer? Ask in your account.', ru: 'Не нашли ответ — спросите в кабинете.' } },
  'about/': { owl: 'sofa', visual: idea, line: { en: 'Made for people who build with agents.', ru: 'Для тех, кто строит вместе с агентами.' } },
  'privacy/': { owl: 'cybra', visual: decision, line: { en: 'Secrets never leave the vault.', ru: 'Секреты не покидают хранилище.' } },
  'terms/': { owl: 'cybra', visual: decision, line: { en: 'Clear rules, no fine print tricks.', ru: 'Понятные правила без мелкого шрифта.' } },
  'assistant/': { owl: 'sofa', visual: idea, line: { en: 'Tap me — I’ll say hello.', ru: 'Нажмите на меня — я поздороваюсь.' } },
  'examples/tennis-app/': { owl: 'perla', visual: idea, line: { en: 'A real path from idea to app.', ru: 'Реальный путь от идеи к приложению.' } },
  'journal/': { owl: 'perla', visual: decision, line: { en: 'Short notes. Useful ones.', ru: 'Коротко и по делу.' } }
};
const pageFor = route => PAGE[route] || (route.startsWith('journal/') ? { owl: 'perla', visual: decision, line: { en: 'A good read for the evening.', ru: 'Хорошее чтение на вечер.' } } : PAGE['about/']);

/* Legacy article: localize data-ru attributes exactly like the current site build. */
const decode = v => v.replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
function localized(source, lang) {
  let html = source;
  if (lang === 'ru') {
    html = html.replace(/<img\b[^>]*data-ru-alt="([^"]*)"[^>]*>/g, (tag, alt) => tag.replace(/\balt="[^"]*"/, 'alt="' + alt + '"'));
    html = html.replace(/<([a-z][a-z0-9-]*)([^>]*\sdata-ru="([^"]*)"[^>]*)>([\s\S]*?)<\/\1>/gi, (_, tag, attrs, ru) => '<' + tag + attrs + '>' + esc(decode(ru)) + '</' + tag + '>');
    html = html.replace(/<a\b[^>]*href="([^"]*)"[^>]*>/gi, (tag, href) => tag.replace('href="' + href + '"', 'href="' + (href.startsWith('/') && !href.startsWith('/assets/') && !href.startsWith('/downloads/') && !href.startsWith('/ru/') ? '/ru' + href : href) + '"'));
  }
  return html.replace(/\sdata-ru-alt="[^"]*"/g, '').replace(/\sdata-ru="[^"]*"/g, '');
}
async function legacyArticle(lang) {
  const html = localized(await fs.readFile(path.join(site, 'journal', 'one-clear-loop', 'index.html'), 'utf8'), lang);
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)[1];
  const h1 = (main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || [, ''])[1].replace(/<[^>]+>/g, '').trim();
  const eyebrow = (main.match(/<p class="eyebrow"[^>]*>([\s\S]*?)<\/p>/i) || [, ''])[1].replace(/<[^>]+>/g, '').trim();
  const lede = (main.match(/<p class="article-lede"[^>]*>([\s\S]*?)<\/p>/i) || [, ''])[1].replace(/<[^>]+>/g, '').trim();
  const body = main.replace(/<h1\b[\s\S]*?<\/h1>/i, '').replace(/<p class="eyebrow"[\s\S]*?<\/p>/i, '').replace(/<p class="article-lede"[\s\S]*?<\/p>/i, '');
  return { eyebrow, heading: h1, lead: lede, body: `<div class="prose">${body}</div>` };
}

function journalIndex(lang) {
  const cats = [['all', 'All notes', 'Все статьи'], ['workflow', 'Workflow', 'Рабочий процесс'], ['control', 'Decisions', 'Решения']];
  const cards = journalEntries.map(e => `<article class="card journal-card reveal" data-journal-category="${e.category}" data-glow>
<p class="eyebrow">${tx(lang, e.category === 'control' ? 'Decisions' : 'Workflow', e.category === 'control' ? 'Решения' : 'Рабочий процесс')}</p>
<h2><a href="${url(lang, e.route)}">${esc(e.title[lang])}</a></h2><p>${esc(e.description[lang])}</p>${journalMeta(e, lang)}
<a class="link-arrow" href="${url(lang, e.route)}">${tx(lang, 'Read', 'Читать')} →</a></article>`).join('');
  return {
    eyebrow: tx(lang, 'The Vabes journal', 'Блог Vabes'), heading: tx(lang, 'Learn to build with AI agents', 'Как создавать проекты с ИИ'),
    lead: tx(lang, 'Hands-on guides to AI coding, models, token use and project documentation.', 'Практика AI-разработки: выбор моделей, экономия токенов, документация и проверка кода.'),
    body: `<div class="filters" role="group" aria-label="${tx(lang, 'Article categories', 'Категории статей')}">${cats.map(([id, en, ru]) => `<button type="button" data-journal-filter="${id}" aria-pressed="${id === 'all'}">${tx(lang, en, ru)}</button>`).join('')}</div><div class="journal-grid">${cards}</div>`
  };
}

/* 5. Pages. */
const routes = ['', ...contentRoutes, ...assistantRoutes, 'journal/', ...journalEntries.map(e => e.route)];
for (const route of routes) for (const lang of ['en', 'ru']) {
  let meta, main, article = null, kind = 'inner';
  if (route === '') {
    kind = 'home';
    meta = { title: tx(lang, 'Nine characters. One team. You decide.', 'Девять персонажей. Одна команда. Решаете вы.'), description: tx(lang, 'A local mission control for AI development: Claude Code, Codex and Cursor loops, owner decisions, limits and morning reports in one calm view.', 'Локальный пульт AI-разработки: циклы Claude Code, Codex и Cursor, решения владельца, лимиты и утренние отчёты в одном спокойном окне.') };
    main = homeMain(lang);
  } else {
    const p = pageFor(route);
    let content;
    if (route === 'journal/') content = journalIndex(lang);
    else if (route.startsWith('journal/')) {
      article = journalEntries.find(e => e.route === route);
      const r = renderLesson(route, lang) || renderJournalArticle(route, lang);
      content = r ? { ...r, body: `<div class="prose">${journalMeta(article, lang)}${r.body}</div>` } : await legacyArticle(lang);
      if (!r) content.body = `<div class="prose">${journalMeta(article, lang)}</div>` + content.body;
      meta = { title: article.title[lang], description: article.description[lang] };
    } else content = renderAssistantPage(route, lang) || renderContentPage(route, lang);
    if (!content) throw Error('Missing content for ' + route);
    meta = meta || { title: content.title || route, description: content.description || '' };
    if (route === 'journal/') meta = { title: tx(lang, 'Journal', 'Блог'), description: content.lead };
    if (route === 'assistant/') {
      const heading = tx(lang, 'Meet the nine heroes of Vabes', 'Познакомьтесь с девятью героями Vabes');
      const lead = tx(lang, 'Six core roles and three APP reserves. Explore each hero’s specialty, character and example reactions.', 'Шесть основных героев и трое в резерве APP. Посмотрите, за что отвечает каждый герой, какой у него характер и как он реагирует на события.');
      meta = { title: heading, description: lead };
      content = { ...content, eyebrow: tx(lang, 'The team', 'Команда'), heading, lead, body: '</div>' + atelier(lang) + '<div class="page-body wrap">' + content.body };
    }
    if (route === 'pricing/' || route === 'method/' || route === 'features/') {
      const title = tx(lang, 'The curated Vabes library', 'Отборная библиотека Vabes');
      const copy = tx(lang, 'Exclusive methods, prompts, and code patterns give your agent a focused starting point. Reusing a tested brief and sending only relevant context can reduce repeated requests and token use.', 'Эксклюзивные методики, промпты и паттерны кода помогают быстрее дать агенту точное задание. Используйте проверенные заготовки и передавайте только нужный контекст, чтобы сократить повторные запросы и расход токенов.');
      content = { ...content, body: content.body + `<section class="content-card content-card--wide"><h2>${esc(title)}</h2><p>${esc(copy)}</p><a href="${url(lang)}#product">${tx(lang, 'Explore the library', 'Что есть в библиотеке')}</a></section>` };
    }
    main = pageMain({ ...content, visual: p.visual(lang), owl: p.owl, owlLine: p.line, wide: route === 'journal/' }, lang);
  }
  let html = page({ route, lang, ...meta, main, article, page: kind, engine: route === '' || route === 'assistant/' });
  for (const [a, h] of Object.entries(hash)) html = html.replaceAll('"/' + a + '"', '"/' + a + '?v=' + h + '"');
  const dir = path.join(out, lang === 'ru' ? 'ru' : '', route);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'index.html'), html);
}

const all = routes.flatMap(r => ['en', 'ru'].map(l => 'https://vabes.app' + url(l, r)));
await fs.writeFile(path.join(out, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + all.map(u => '<url><loc>' + u + '</loc></url>').join('') + '</urlset>\n');
await fs.writeFile(path.join(out, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: https://vabes.app/sitemap.xml\n');
await fs.writeFile(path.join(out, 'release-manifest.json'), JSON.stringify({ version: 'site-v2', mascotInput:mascotSnapshot?'published-snapshot':'current-shared-source', routes, locales: ['en', 'ru'], htmlPages: all.length, assets: hash, teamRegistry:{id:teamExport.registry.registryId,version:teamExport.registry.version,sha256:teamExport.sourceHash}, builtAt: new Date().toISOString() }, null, 2) + '\n');
console.log(`site-v2: built ${all.length} pages across ${routes.length} routes → ${path.relative(process.cwd(), out)}`);
