/* Writes LICENSES.md from package-lock.json and node_modules/<pkg>/package.json "license".
 *   node scripts/licenses.cjs            (run after `npm ci` and `npm run build`)
 * "В сборке" = packages whose code is inside dist/index.html (read from the build's licence comment).
 */
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const distHtml = path.join(root, 'dist', 'index.html');
const bundled = new Set();
if (fs.existsSync(distHtml)) {
  const html = fs.readFileSync(distHtml, 'utf8');
  const notice = html.slice(html.lastIndexOf('Third-party software bundled in this file'));
  for (const m of notice.matchAll(/^((?:@[^\s/]+\/)?[^\s@/]+)@[0-9][^\s]* \(/gm)) bundled.add(m[1]);
}

const PERMISSIVE = /^(MIT|ISC|BSD-2-Clause|BSD-3-Clause|Apache-2\.0|0BSD)$/;
const rows = [];
for (const [key, info] of Object.entries(lock.packages)) {
  if (!key) continue;
  const name = key.replace(/^.*node_modules\//, '');
  const file = path.join(root, key, 'package.json');
  if (!fs.existsSync(file)) continue; // optional platform binaries not installed here
  const meta = JSON.parse(fs.readFileSync(file, 'utf8'));
  const license = typeof meta.license === 'string' ? meta.license : meta.license?.type ?? 'не указана';
  rows.push({ name, version: info.version, dev: !!info.dev, license, direct: name in (pkg.dependencies ?? {}) || name in (pkg.devDependencies ?? {}) });
}
rows.sort((a, b) => a.name.localeCompare(b.name));

const table = (list) =>
  ['| Пакет | Версия | Лицензия |', '|---|---|---|', ...list.map((r) => `| ${r.direct ? `**${r.name}**` : r.name} | ${r.version} | ${r.license}${PERMISSIVE.test(r.license) ? '' : ' (!)'} |`)].join('\n');

const runtime = rows.filter((r) => !r.dev && bundled.has(r.name));
const notShipped = rows.filter((r) => !r.dev && !bundled.has(r.name));
const dev = rows.filter((r) => r.dev);
const devOther = dev.filter((r) => !PERMISSIVE.test(r.license));

const md = `# Лицензии

Сгенерировано \`node scripts/licenses.cjs\` из package-lock.json и поля \`license\` в node_modules/<пакет>/package.json. Версии закреплены точно (без ^/~). **Жирным** — прямые зависимости проекта.

## В сборке (код внутри index.html) — ${runtime.length}

Только разрешительные лицензии (MIT, ISC, BSD-3-Clause). Тексты лицензий этих пакетов приложены в конце index.html в HTML-комментарии.

${table(runtime)}

## Зависимости рантайма, которые не попадают в сборку — ${notShipped.length}

Типы TypeScript и вспомогательные пакеты React для browserify; в index.html их нет.

${table(notShipped)}

## Инструменты сборки (не поставляются) — ${dev.length}

${table(dev)}

${devOther.length ? `Не из списка MIT/ISC/BSD/Apache: ${devOther.map((r) => `${r.name} (${r.license})`).join(', ')} — это данные о поддержке браузеров для Babel/browserslist, используются только при сборке и в index.html не попадают.` : 'Все инструменты сборки — под разрешительными лицензиями.'}
`;
fs.writeFileSync(path.join(root, 'LICENSES.md'), md);
console.log(`LICENSES.md: ${runtime.length} in bundle, ${notShipped.length} not shipped, ${dev.length} build tools`);
