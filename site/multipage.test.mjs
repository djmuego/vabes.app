import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { contentRoutes } from './content/multipage.mjs';
import { assistantRoutes } from './content/assistant-pages.mjs';
import { journalEntries, renderJournalArticle } from './content/journal.mjs';

const site = path.dirname(fileURLToPath(import.meta.url)), output = path.join(site, 'dist');
const origin = 'https://vabes.app';
const routes = ['', ...contentRoutes, ...assistantRoutes, 'journal/', ...journalEntries.map(entry => entry.route)];
const expectedPaths = routes.flatMap(route => ['/' + route, '/ru/' + route]).sort();
const decode = text => String(text).replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16))).replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replaceAll('&nbsp;', ' ').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
const text = html => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
function attributes(source = '') {
  const result = {};
  for (const match of source.matchAll(/([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>`=]+)))?/g)) result[match[1].toLowerCase()] = decode(match[2] ?? match[3] ?? match[4] ?? '');
  return result;
}
function tags(html) {
  const markup = html.replace(/<!--[\s\S]*?-->/g, value => ' '.repeat(value.length)).replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (_, open, body, close) => open + ' '.repeat(body.length) + close);
  return [...markup.matchAll(/<([a-z][\w:-]*)(\s[^<>]*?)?\s*\/?>/gi)].map(match => ({ name: match[1].toLowerCase(), attributes: attributes(match[2]), index: match.index }));
}
function element(html, name, predicate) {
  const start = tags(html).find(tag => tag.name === name && predicate(tag.attributes));
  assert.ok(start, 'Missing ' + name + ' element');
  let depth = 0;
  for (const match of html.slice(start.index).matchAll(new RegExp('<\\/?' + name + '\\b[^>]*>', 'gi'))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return html.slice(start.index, start.index + match.index + match[0].length);
  }
  assert.fail('Unclosed ' + name + ' element');
}
const classHas = (attrs, name) => (attrs.class || '').split(/\s+/).includes(name);
function walk(directory) { return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(directory, entry.name)) : [path.join(directory, entry.name)]); }
const pages = walk(output).filter(file => file.endsWith('.html')).map(file => {
  const pathname = '/' + path.relative(output, path.dirname(file)).split(path.sep).filter(part => part && part !== '.').join('/');
  const urlPath = pathname === '/' ? '/' : pathname + '/';
  const language = urlPath.startsWith('/ru/') ? 'ru' : 'en';
  const route = urlPath.slice(language === 'ru' ? 4 : 1);
  const html = fs.readFileSync(file, 'utf8');
  return { file, urlPath, language, route, html, tags: tags(html) };
});
const pageByPath = new Map(pages.map(page => [page.urlPath, page]));
function one(page, name, predicate) { const matching = page.tags.filter(tag => tag.name === name && predicate(tag.attributes)); assert.equal(matching.length, 1, page.urlPath + ': one ' + name); return matching[0].attributes; }
const meta = (page, key, value) => one(page, 'meta', attrs => attrs[key] === value).content;
const link = (page, relation, language) => one(page, 'link', attrs => attrs.rel === relation && (!language || attrs.hreflang === language)).href;
const localEndpoint = url => /^(?:\/(?:app|api|mascot)(?:\/|$)|https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$))/i.test(url);
function resolveLocal(reference, page) {
  const url = new URL(reference, origin + page.urlPath);
  if (url.origin !== origin) return null;
  const pathname = decodeURIComponent(url.pathname);
  const file = path.resolve(output, '.' + pathname);
  assert.ok(file === output || file.startsWith(output + path.sep), 'reference leaves site output');
  return { url, pathname, file: fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file };
}

test('build contains exactly fifteen canonical routes in two locales', () => {
  assert.equal(routes.length, 15); assert.equal(new Set(routes).size, 15);
  assert.equal(pages.length, 30); assert.deepEqual(pages.map(page => page.urlPath).sort(), expectedPaths);
  const manifest = JSON.parse(fs.readFileSync(path.join(output, 'release-manifest.json'), 'utf8'));
  assert.equal(manifest.htmlPages, 30); assert.deepEqual([...manifest.routes].sort(), [...routes].sort()); assert.deepEqual([...manifest.locales].sort(), ['en', 'ru']);
});

test('each page has a unique title, complete metadata and corresponding canonical and language routes', () => {
  const titles = new Set(), canonicals = new Set();
  for (const page of pages) {
    assert.equal(one(page, 'html', () => true).lang, page.language);
    assert.equal(page.tags.filter(tag => tag.name === 'main').length, 1, page.urlPath);
    assert.equal(page.tags.filter(tag => tag.name === 'h1').length, 1, page.urlPath);
    assert.equal(one(page, 'main', () => true).id, 'main');
    const title = text(page.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
    assert.ok(title.length > 5); assert.equal(titles.has(title), false, 'Duplicate title: ' + title); titles.add(title);
    assert.doesNotMatch(title, /(?:—\s*Vabes\s*){2}/i);
    assert.ok(meta(page, 'name', 'description')?.length > 30); assert.ok(meta(page, 'name', 'viewport'));
    assert.equal(one(page, 'meta', attrs => 'charset' in attrs).charset.toLowerCase(), 'utf-8');
    assert.equal(meta(page, 'property', 'og:title'), title);
    assert.equal(meta(page, 'property', 'og:description'), meta(page, 'name', 'description'));
    assert.equal(meta(page, 'property', 'og:locale'), page.language === 'ru' ? 'ru_RU' : 'en_US');
    assert.ok(meta(page, 'property', 'og:image')); assert.ok(meta(page, 'name', 'twitter:card'));
    const canonical = link(page, 'canonical'); assert.equal(canonical, origin + page.urlPath); assert.equal(canonicals.has(canonical), false); canonicals.add(canonical);
    assert.equal(meta(page, 'property', 'og:url'), canonical);
    assert.equal(link(page, 'alternate', 'en'), origin + '/' + page.route);
    assert.equal(link(page, 'alternate', 'ru'), origin + '/ru/' + page.route);
    assert.equal(link(page, 'alternate', 'x-default'), origin + '/' + page.route);
    assert.equal(page.tags.filter(tag => tag.name === 'link' && tag.attributes.rel === 'alternate').length, 3);
    assert.doesNotMatch(page.html, /\bdata-ru\s*=/);
    const ids = page.tags.map(tag => tag.attributes.id).filter(Boolean); assert.equal(new Set(ids).size, ids.length, 'Duplicate anchor ID: ' + page.urlPath);
  }
});

test('every local href, src, image source set and fragment resolves inside the release', () => {
  const failures = [];
  for (const page of pages) {
    const references = page.tags.flatMap(tag => {
      const refs = ['href', 'src', 'poster'].filter(key => tag.attributes[key]).map(key => ({ reference: tag.attributes[key], name: tag.name + '[' + key + ']' }));
      if (tag.attributes.srcset && !tag.attributes.srcset.startsWith('data:')) refs.push(...tag.attributes.srcset.split(',').map(part => ({ reference: part.trim().split(/\s+/)[0], name: tag.name + '[srcset]' })));
      return refs;
    });
    references.push({ reference: meta(page, 'property', 'og:image'), name: 'og:image' });
    for (const { reference, name } of references) {
      if (/^(?:mailto:|tel:|data:|blob:)/i.test(reference)) continue;
      if (localEndpoint(reference)) { failures.push(page.urlPath + ': forbidden runtime link ' + reference); continue; }
      let target;
      try { target = resolveLocal(reference, page); } catch (error) { failures.push(page.urlPath + ': invalid ' + reference + ': ' + error.message); continue; }
      if (!target) continue;
      if (!fs.existsSync(target.file) || !fs.statSync(target.file).isFile()) { failures.push(page.urlPath + ': ' + name + ' -> missing ' + reference); continue; }
      if (target.url.hash && target.file.endsWith('.html')) {
        const id = decodeURIComponent(target.url.hash.slice(1));
        if (!id) continue;
        const targetPage = pageByPath.get(target.pathname.endsWith('/') ? target.pathname : target.pathname + '/');
        const targetTags = targetPage?.tags || tags(fs.readFileSync(target.file, 'utf8'));
        if (!targetTags.some(tag => tag.attributes.id === id || tag.name === 'a' && tag.attributes.name === id)) failures.push(page.urlPath + ': missing anchor ' + reference);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('shared navigation marks the current area and supplies localized mobile controls on every page', () => {
  const primaryRoutes = ['', 'features/', 'start/', 'method/', 'pricing/', 'journal/', 'help/', 'about/'];
  for (const page of pages) {
    const navigation = element(page.html, 'nav', attrs => attrs.id === 'site-main-nav');
    const navTags = tags(navigation), anchors = navTags.filter(tag => tag.name === 'a');
    const prefix = page.language === 'ru' ? '/ru/' : '/';
    const primary = anchors.filter(tag => primaryRoutes.some(route => tag.attributes.href === prefix + route));
    assert.equal(primary.length, 8, page.urlPath); assert.deepEqual(primary.map(tag => tag.attributes.href), primaryRoutes.map(route => prefix + route));
    const current = primary.filter(tag => tag.attributes['aria-current']);
    const selectedRoute = primaryRoutes.includes(page.route) ? page.route : page.route.startsWith('journal/') ? 'journal/' : null;
    assert.equal(current.length, selectedRoute === null ? 0 : 1, page.urlPath);
    if (selectedRoute !== null) { assert.equal(current[0].attributes.href, prefix + selectedRoute); assert.equal(current[0].attributes['aria-current'], page.route === selectedRoute ? 'page' : 'location'); }
    const menu = one(page, 'button', attrs => attrs.id === 'site-menu-toggle'); assert.equal(menu.type, 'button'); assert.equal(menu['aria-controls'], 'site-main-nav'); assert.equal(menu['aria-expanded'], 'false');
    for (const id of ['site-theme', 'site-motion']) assert.ok(one(page, 'button', attrs => attrs.id === id)['aria-label']);
    const mobile = element(navigation, 'div', attrs => classHas(attrs, 'mobile-account-actions'));
    const mobileLinks = tags(mobile).filter(tag => tag.name === 'a').map(tag => tag.attributes.href);
    assert.ok(mobileLinks.includes(prefix + 'start/#download')); assert.ok(mobileLinks.includes('https://admin.webmoon.pro/')); assert.ok(mobileLinks.includes('https://admin.webmoon.pro/register?lang=' + page.language));
    for (const language of ['en', 'ru']) { const locale = one(page, 'a', attrs => attrs['data-locale'] === language); assert.equal(locale.href, (language === 'ru' ? '/ru/' : '/') + page.route); assert.equal(locale.lang, language); assert.equal(locale.hreflang, language); assert.equal(locale['aria-current'] === 'true', language === page.language); }
  }
});

test('sitemap contains exactly the thirty generated canonical URLs', () => {
  const xml = fs.readFileSync(path.join(output, 'sitemap.xml'), 'utf8');
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => decode(match[1]));
  assert.equal(locations.length, 30); assert.equal(new Set(locations).size, 30); assert.deepEqual(locations.sort(), expectedPaths.map(pathname => origin + pathname).sort());
});

test('all journal bodies and machine-readable publication metadata reach their built pages', () => {
  for (const entry of journalEntries) for (const language of ['en', 'ru']) {
    const page = pageByPath.get((language === 'ru' ? '/ru/' : '/') + entry.route);
    const schemas = [...page.html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(match => JSON.parse(match[1]));
    assert.equal(schemas.length, 1); const schema = schemas[0];
    assert.equal(schema['@type'], 'Article'); assert.equal(schema.headline, entry.title[language]); assert.equal(schema.author.name, entry.author[language]); assert.equal(schema.author['@type'], 'Organization');
    assert.equal(schema.datePublished, entry.published); assert.equal(schema.dateModified, entry.updated); assert.equal(schema.mainEntityOfPage, origin + page.urlPath);
    assert.equal(page.tags.filter(tag => tag.name === 'time' && tag.attributes.datetime === entry.published).length, 2);
    const rendered = renderJournalArticle(entry.route, language);
    if (rendered) assert.equal(text(element(page.html, 'div', attrs => classHas(attrs, 'content-stack'))), text(rendered.body), 'The complete article body must survive the build');
    else {
      const source = fs.readFileSync(path.join(site, entry.route, 'index.html'), 'utf8');
      const original = element(source, 'div', attrs => classHas(attrs, 'article-prose'));
      const preserved = element(page.html, 'div', attrs => classHas(attrs, 'article-prose'));
      if (language === 'en') assert.equal(text(preserved), text(original), 'The existing English guide must remain complete');
      else { const translations = tags(original).map(tag => tag.attributes['data-ru']).filter(Boolean); assert.ok(translations.length > 20); for (const translation of translations) assert.ok(text(preserved).includes(text(translation)), 'A translated guide section was lost'); }
    }
  }
});

test('the downloadable widget preview remains the previously approved real archive', () => {
  const baseline = 'f10b495b88dc418c22cae10addddafad41fbae7d58171735e669064922d9b038';
  for (const relative of ['public/downloads/vabes-owl-companion.zip', 'dist/downloads/vabes-owl-companion.zip']) {
    const bytes = fs.readFileSync(path.join(site, relative));
    assert.equal(bytes.subarray(0, 4).toString('hex'), '504b0304');
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), baseline, 'The existing preview archive must not become a new installer');
  }
  for (const language of ['en', 'ru']) { const page = pageByPath.get((language === 'ru' ? '/ru/' : '/') + 'start/'); assert.ok(page.tags.some(tag => tag.name === 'a' && new URL(tag.attributes.href || '#', origin).pathname === '/downloads/vabes-owl-companion.zip')); }
});

test('built cache versions match assets and the public script has no application control endpoints', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(output, 'release-manifest.json'), 'utf8'));
  for (const [asset, hash] of Object.entries(manifest.assets)) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(output, asset))).digest('hex').slice(0, hash.length), hash);
  for (const page of pages) for (const tag of page.tags) for (const key of ['href', 'src']) {
    const reference = tag.attributes[key]; if (!reference) continue;
    const local = resolveLocal(reference, page); if (!local) continue;
    const hash = manifest.assets[local.pathname.slice(1)]; if (hash) assert.equal(local.url.searchParams.get('v'), hash, page.urlPath + ': cache version ' + reference);
    assert.equal(/^\/(?:app|api|mascot)(?:\/|$)/i.test(local.pathname), false);
  }
  const script = fs.readFileSync(path.join(output, 'site.js'), 'utf8');
  for (const match of script.matchAll(/\b(?:fetch|WebSocket|EventSource)\s*\(\s*(["'`])([^"'`]+)\1/g)) {
    assert.equal(localEndpoint(match[2]), false, 'public client must not call local app/control: ' + match[2]);
    const local = resolveLocal(match[2], { urlPath: '/' }); if (local && !match[2].includes('${')) assert.ok(fs.existsSync(local.file), 'missing public fetch asset: ' + match[2]);
  }
});
