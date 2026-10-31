#!/usr/bin/env node
// rename-brand.mjs — единая замена имени продукта на «Vibis» по всему проекту: содержимое файлов И имена файлов/папок.
// В самом скрипте старые имена не записаны целиком (собираются из частей), поэтому он сам чистый.
//
//   node launch\rename-brand.mjs                 пробный прогон: ничего не меняет, показывает план
//   node launch\rename-brand.mjs --apply         применить
//   node launch\rename-brand.mjs --apply --paths после переименования КОРНЕВОЙ папки проекта: заменить и абсолютные пути в коде
//   флаги: --root=<папка> (по умолчанию — папка выше launch), --force (не проверять «файл только что менялся»), --tmp (включить .tmp)
//
// Безопасность: перед записью оригинал копируется в .tmp\brand-rename-backup-<время>\ ; ничего не удаляется;
// существующие файлы не перезаписываются; .json после замены проверяется на валидность; base64-вставки не трогаются;
// сборочные артефакты (.exe .zip .gz .tar) не переименовываются и не правятся — их нужно пересобрать.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const argv = process.argv.slice(2);
const APPLY = argv.includes('--apply'), PATHS = argv.includes('--paths'), FORCE = argv.includes('--force'), WITH_TMP = argv.includes('--tmp');
const rootArg = argv.find((a) => a.startsWith('--root='));
const ROOT = path.resolve(rootArg ? rootArg.slice(7) : path.join(path.dirname(SELF), '..'));

// ---- правила замены (старые написания собираются из частей) ----
const j = (...p) => p.join('');
const OLD = [j('va', 'bes'), j('vi', 'bes'), j('vi', 'pers')];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const MAP = [[new RegExp(j('VI', 'BE-'), 'g'), 'VIBIS-'], [new RegExp(j('VI', 'BI-'), 'g'), 'VIBIS-']];
for (const w of OLD) MAP.push([new RegExp(w.toUpperCase(), 'g'), 'VIBIS'], [new RegExp(cap(w), 'g'), 'Vibis'], [new RegExp(w, 'g'), 'vibis']);
const LEFT = new RegExp(OLD.join('|'), 'i');
const applyMap = (s) => MAP.reduce((t, [re, to]) => t.replace(re, to), s);
// абсолютный путь корневой папки (её переименовывает владелец сам): <...>project\<старое имя>.app
const PATH_RE = new RegExp('(project[\\\\/]+)' + OLD[1] + '\\.app', 'g');
const B64_RE = /[A-Za-z0-9+/]{120,}={0,2}/g;

const SKIP_DIRS = new Set(['.git', 'node_modules', 'worktrees', 'node', '_to_delete', ...(WITH_TMP ? [] : ['.tmp'])]);
const BINARY_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.wav', '.ogg', '.mp3', '.mp4', '.webm', '.pdf', '.zip', '.gz', '.tgz', '.tar', '.7z', '.exe', '.dll', '.pdb', '.bin']);
const ARTIFACT_EXT = new Set(['.exe', '.zip', '.gz', '.tgz', '.tar', '.dll', '.pdb']); // не переименовываем — пересобирать
const DOC_EXT = new Set(['.md', '.txt']); // в документах заменяем и абсолютные пути; в коде — только с --paths

const ts = new Date().toISOString().replace(/[:.]/g, '-');
const BACKUP = path.join(ROOT, '.tmp', 'brand-rename-backup-' + ts);
const LOG = path.join(ROOT, '.tmp', 'brand-rename-' + ts + '.json');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (SKIP_DIRS.has(e.name)) continue; out.push({ full, dir: true }); walk(full, out); }
    else if (e.isFile()) out.push({ full, dir: false });
  }
  return out;
}

function transform(text, ext) {
  const stash = [];
  const keep = (m) => { stash.push(m); return '\u0001' + (stash.length - 1) + '\u0001'; };
  let t = text.replace(B64_RE, keep);                       // base64 не трогаем
  const protectPaths = !PATHS && !DOC_EXT.has(ext);          // в коде корневой путь пока оставляем рабочим
  if (protectPaths) t = t.replace(PATH_RE, keep);
  t = applyMap(t);
  return t.replace(/\u0001(\d+)\u0001/g, (_, i) => stash[Number(i)]);
}

const report = { root: ROOT, apply: APPLY, changed: [], skipped: [], renamed: [], artifacts: [], conflicts: [], errors: [], leftover: [] };
const entries = walk(ROOT, []);
const now = Date.now();

// ---- 1. содержимое ----
const plan = [];
for (const { full, dir } of entries) {
  if (dir || path.resolve(full) === SELF) continue;
  const ext = path.extname(full).toLowerCase();
  if (BINARY_EXT.has(ext)) continue;
  let buf, st;
  try { st = fs.statSync(full); buf = fs.readFileSync(full); } catch (e) { report.errors.push(rel(full) + ': ' + e.message); continue; }
  if (buf.subarray(0, 8000).includes(0)) continue;          // бинарный
  const bom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bom ? buf.subarray(3) : buf); }
  catch { report.skipped.push(rel(full) + ': не UTF-8, пропущен'); continue; }
  if (text.includes('\u0001')) { report.skipped.push(rel(full) + ': служебный символ, пропущен'); continue; }
  const next = transform(text, ext);
  if (next === text) continue;
  if (ext === '.json') { try { JSON.parse(text); try { JSON.parse(next); } catch { report.skipped.push(rel(full) + ': после замены невалидный JSON, пропущен'); continue; } } catch { /* исходный не JSON — не проверяем */ } }
  plan.push({ full, ext, bom, text, next, mtimeMs: st.mtimeMs, size: st.size, hits: (text.match(new RegExp(LEFT.source, 'gi')) || []).length });
}

const fresh = plan.filter((p) => now - p.mtimeMs < 90000);
if (APPLY && fresh.length && !FORCE) {
  console.error('СТОП: эти файлы менялись менее 90 секунд назад — кто-то сейчас пишет в проект (Codex, сервер, агент):');
  for (const p of fresh) console.error('  ' + rel(p.full));
  console.error('Поставьте агентов на паузу и запустите снова (или добавьте --force).');
  process.exit(2);
}

if (APPLY) {
  for (const p of plan) {
    try {
      const st = fs.statSync(p.full);
      if (st.mtimeMs !== p.mtimeMs || st.size !== p.size) { report.skipped.push(rel(p.full) + ': изменился во время работы, пропущен — запустите ещё раз'); continue; }
      const dest = path.join(BACKUP, rel(p.full));
      fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(p.full, dest);
      const out = Buffer.concat([p.bom ? Buffer.from([0xef, 0xbb, 0xbf]) : Buffer.alloc(0), Buffer.from(p.next, 'utf8')]);
      const tmp = p.full + '.~brand'; fs.writeFileSync(tmp, out); fs.renameSync(tmp, p.full);
      report.changed.push(rel(p.full));
    } catch (e) { report.errors.push(rel(p.full) + ': ' + e.message); }
  }
} else for (const p of plan) report.changed.push(rel(p.full) + '  (' + p.hits + ')');

// ---- 2. имена файлов и папок (глубокие — первыми) ----
const names = entries.filter(({ full }) => LEFT.test(path.basename(full))).sort((a, b) => b.full.length - a.full.length);
for (const { full } of names) {
  if (path.resolve(full) === SELF) continue;
  const ext = path.extname(full).toLowerCase();
  if (ARTIFACT_EXT.has(ext)) { report.artifacts.push(rel(full)); continue; }
  const to = path.join(path.dirname(full), applyMap(path.basename(full)));
  if (fs.existsSync(to)) { report.conflicts.push(rel(full) + ' -> ' + rel(to) + ' (цель уже существует)'); continue; }
  if (APPLY) { try { fs.renameSync(full, to); report.renamed.push(rel(full) + ' -> ' + rel(to)); } catch (e) { report.errors.push(rel(full) + ': не переименован — ' + e.message); } }
  else report.renamed.push(rel(full) + ' -> ' + rel(to));
}

// ---- 3. контроль: что осталось ----
if (APPLY) {
  for (const { full, dir } of walk(ROOT, [])) {
    if (dir || path.resolve(full) === SELF || BINARY_EXT.has(path.extname(full).toLowerCase())) continue;
    let t; try { t = fs.readFileSync(full, 'utf8'); } catch { continue; }
    t = t.replace(B64_RE, '').replace(PATH_RE, '');
    const m = t.match(new RegExp(LEFT.source, 'gi')); if (m) report.leftover.push(rel(full) + ': ' + m.length);
  }
  fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.writeFileSync(LOG, JSON.stringify(report, null, 2));
}

const L = (title, arr) => { console.log('\n' + title + ' (' + arr.length + ')'); arr.slice(0, 400).forEach((x) => console.log('  ' + x)); };
console.log((APPLY ? 'ПРИМЕНЕНО' : 'ПРОБНЫЙ ПРОГОН (ничего не изменено)') + ' · корень: ' + ROOT + (PATHS ? ' · с абсолютными путями' : ''));
L('Файлы с заменой содержимого', report.changed);
L('Переименования', report.renamed);
L('Артефакты сборки — не тронуты, ПЕРЕСОБРАТЬ', report.artifacts);
if (report.conflicts.length) L('Конфликты имён', report.conflicts);
if (report.skipped.length) L('Пропущено', report.skipped);
if (report.errors.length) L('Ошибки', report.errors);
if (APPLY) { L('Осталось старое имя (должно быть пусто)', report.leftover); console.log('\nКопии оригиналов: ' + BACKUP + '\nЖурнал: ' + LOG); }
else console.log('\nДля применения: node launch\\rename-brand.mjs --apply');
